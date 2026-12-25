/* La Centauri 2 por la red del taller: MQTT en 1883 y archivos por HTTP. Es el mismo protocolo que la Centauri Carbon 2, y así las trata
   Elegoo en su propio programa (elegoo-link 1.3.6, Apache 2.0): las dos son ELEGOO_FDM_CC2. De ahí salen los nombres, los errores y el orden. */
import { createHash } from 'node:crypto'
import { Mqtt } from './mqtt.mjs'

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const junta = (a, b) => {
  for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? junta({ ...a[k] }, b[k]) : b[k]
  return a
}
const PEDAZO = 1 << 20

export class Elegoo {
  /** Si la impresora no tiene código puesto, usa el de fábrica. */
  constructor({ ip, codigo, serie, puerto = 1883, web = 80 }) {
    Object.assign(this, { ip, codigo: codigo || '123456', serie, puerto, web, visto: {}, pendientes: new Map(), n: 0 })
  }
  async conecta() {
    if (!this.serie) {
      const r = await fetch(`http://${this.ip}:${this.web}/system/info?X-Token=${encodeURIComponent(this.codigo)}`, { signal: AbortSignal.timeout(6000) }).catch(() => null)
      if (!r) throw new Error('La impresora no abre su puerta local. En su pantalla: Ajustes, Red, prende «Solo LAN».')
      if (r.status === 401) throw new Error('El código de acceso no es. Está en la pantalla de la impresora, en Red.')
      this.serie = (await r.json().catch(() => null))?.system_info?.sn
      if (!this.serie) throw new Error('La impresora contestó algo que no conocemos. No es el modelo que esperábamos.')
    }
    this.yo = `1_PC_${1000 + Math.floor(Math.random() * 9000)}`
    const m = (this.m = await Mqtt.conecta({ host: this.ip, port: this.puerto, usuario: 'elegoo', clave: this.codigo, cliente: this.yo }))
    const base = `elegoo/${this.serie}`
    const pido = `${this.yo}_req`
    this.viva = true
    m.on('cierra', () => {
      this.viva = false
      for (const f of this.pendientes.values()) f.mal(new Error('Se cortó la conexión con la impresora.'))
      this.pendientes.clear()
    })
    const registrada = new Promise((bien, mal) => {
      const t = setTimeout(() => mal(new Error('La impresora no nos registró. Cierra otros programas que estén conectados a ella.')), 8000)
      m.on('mensaje', (tema, crudo) => {
        let x
        try {
          x = JSON.parse(crudo)
        } catch {
          return
        }
        if (tema === `${base}/${pido}/register_response`) {
          clearTimeout(t)
          if (!x.error || x.error === 'ok') return bien()
          return mal(new Error(/too many/.test(x.error) ? 'La impresora ya tiene muchos programas conectados. Cierra ElegooSlicer o la app y vuelve a intentar.' : `La impresora no nos registró: ${x.error}.`))
        }
        if (x.method === 6000 || x.method === 6008) return void (x.result && junta(this.visto, x.result))
        const f = tema === `${base}/${this.yo}/api_response` && this.pendientes.get(x.id)
        if (!f) return
        this.pendientes.delete(x.id)
        const c = x.result?.error_code || 0
        c ? f.mal(new Error(`La impresora no quiso (error ${c}).`)) : f.bien(x.result || {})
      })
    })
    m.escucha(`${base}/${pido}/register_response`, `${base}/${this.yo}/api_response`, `${base}/api_status`)
    m.di(`${base}/api_register`, { client_id: this.yo, request_id: pido })
    await registrada
    // si no late cada rato, la impresora olvida quiénes somos aunque la conexión siga abierta
    this.latido = setInterval(() => m.di(`${base}/${this.yo}/api_request`, { type: 'PING' }), 10000)
    this.visto = await this.pide(1002)
    return this
  }
  pide(method, params = {}, ms = 15000) {
    const id = ++this.n
    return new Promise((bien, mal) => {
      const t = setTimeout(() => (this.pendientes.delete(id), mal(new Error('La impresora tardó mucho en contestar.'))), ms)
      this.pendientes.set(id, { bien: (r) => (clearTimeout(t), bien(r)), mal: (e) => (clearTimeout(t), mal(e)) })
      this.m.di(`elegoo/${this.serie}/${this.yo}/api_request`, { id, method, params })
    })
  }
  /** Cómo está, en nuestras palabras: libre, imprimiendo, pausada, termino, detenida, ocupada o mal. */
  async estado() {
    this.visto = junta(this.visto, await this.pide(1002))
    const { machine_status: q = {}, print_status: p = {}, extruder: e = {}, heater_bed: c = {} } = this.visto
    const s = q.sub_status
    const como = q.exception_status?.length ? 'mal' : s === 2077 ? 'termino' : s === 2503 || s === 2504 ? 'detenida' : q.status === 1 ? 'libre' : q.status !== 2 ? 'ocupada' : [2501, 2502, 2505].includes(s) ? 'pausada' : 'imprimiendo'
    return { como, archivo: p.filename || '', capa: p.current_layer || 0, avance: q.progress || 0, falta: p.remaining_time_sec ?? null, boquilla: Math.round(e.temperature || 0), cama: Math.round(c.temperature || 0), fallas: q.exception_status || [] }
  }
  /** Lo que trae puesto cada lugar del CANVAS. No dice cuánto queda. */
  async rollos() {
    const r = await this.pide(2005).catch(() => null)
    return (r?.canvas_info?.canvas_list || []).filter((k) => k.connected).flatMap((k) => (k.tray_list || []).map((t) => ({ ranura: t.tray_id + 1, canvas: k.canvas_id, material: t.filament_type, color: t.filament_color, hay: !!t.status })))
  }
  async sube(nombre, datos, avance = () => {}) {
    const md5 = createHash('md5').update(datos).digest('hex')
    for (let a = 0; a < datos.length; a += PEDAZO) {
      const p = datos.subarray(a, a + PEDAZO)
      for (let i = 1; ; i++) {
        const r = await fetch(`http://${this.ip}:${this.web}/upload`, {
          method: 'PUT', body: p, signal: AbortSignal.timeout(180000),
          headers: { 'X-Token': this.codigo, 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${a}-${a + p.length - 1}/${datos.length}`, 'X-File-MD5': md5, 'X-File-Name': nombre },
        }).catch(() => null)
        // contesta «200» aunque no lo haya querido: lo que vale es su código de error
        const dijo = r?.ok ? ((await r.json().catch(() => null))?.error_code ?? -1) : r?.status || 'sin respuesta'
        if (dijo === 0) break
        if (dijo === 1000 || dijo === 401) throw new Error('El código de acceso cambió. Escríbelo otra vez en la página del puente.')
        if (i === 3) throw new Error(`El archivo no llegó completo a la impresora (${dijo}).`)
        await espera(800 * i)
      }
      avance(Math.min(1, (a + p.length) / datos.length))
    }
  }
  /** Empieza. `ranuras`: en qué lugar del CANVAS está cada color, en el orden en que los usa el archivo. */
  imprime(nombre, ranuras = []) {
    return this.pide(1020, { filename: nombre, storage_media: 'local', config: { printer_check: true, print_layout: 'A', bedlevel_force: false, delay_video: false, slot_map: ranuras.map((r, t) => ({ t, canvas_id: 0, tray_id: r - 1 })) } }, 90000)
  }
  pausa() {
    return this.pide(1021, {}, 90000)
  }
  detiene() {
    return this.pide(1022, {}, 90000)
  }
  cierra() {
    clearInterval(this.latido)
    this.m?.cierra()
  }
}
