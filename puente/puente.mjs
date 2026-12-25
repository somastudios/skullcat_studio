/* El puente entre el panel y la impresora. Corre en la computadora del estudio:  node puente/puente.mjs
   Pregunta qué sigue, escribe el archivo, lo manda y va contando las capas. Nunca empieza solo: cada orden trae el «sí, la cama está limpia»
   de quien apretó el botón, y si la impresora está ocupada o esa orden ya se hizo vieja, no la toca.
   El código de la impresora vive en puente/config.json, en esta computadora, y no se manda a ningún lado. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as L from '../motor/index.js'
import { busca } from './busca.mjs'
import { Elegoo } from './elegoo.mjs'
import { encuentra, forma, lamina } from './laminador.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export class Puente {
  constructor(c, di = console.log) {
    this.c = c
    this.di = di
    this.carpeta = c.carpeta || path.join(AQUI, 'trabajos')
    this.apunte = path.join(this.carpeta, 'ahora.json') // si se apaga la computadora a media pieza, de aquí se retoma
  }
  async nube(accion, x = {}) {
    const r = await fetch(this.c.nube + '/functions/v1/puente', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-puente': this.c.clave }, body: JSON.stringify({ accion, ...x }), signal: AbortSignal.timeout(15000) })
    const d = await r.json().catch(() => null)
    if (!r.ok) throw Object.assign(new Error(d?.error || 'El servidor no contestó.'), { fuera: r.status === 401 })
    return d
  }
  /** Le cuenta al panel. Lo importante insiste hasta que llega; una capa que no llegó no importa, ya viene la otra. */
  async cuenta(orden, x, insiste = false) {
    for (let k = 1; ; k++) {
      try {
        return await this.nube('cuenta', { orden, ...x })
      } catch (e) {
        if (!insiste || e.fuera || k > (this.c.insiste || 200)) return
        await espera(Math.min(30000, (this.c.cada || 5000) * k))
      }
    }
  }
  /** El último sí. Si justo ahí se fue el internet se le pregunta un minuto más, y si no contesta no se arranca. */
  async confirma(orden, capas) {
    for (let k = 1; ; k++) {
      try {
        return await this.nube('cuenta', { orden, estado: 'imprimiendo', capa: 0, capas })
      } catch (e) {
        if (e.fuera || k > 12) throw e
        await espera(this.c.cada || 5000)
      }
    }
  }
  async impresora() {
    if (this.i?.viva) return this.i
    try {
      this.i = await new Elegoo(this.c.impresora).conecta()
    } catch (e) {
      // el módem le pudo dar otra dirección: se busca por su número de serie, y si es ella se apunta la nueva
      if (/código de acceso/.test(e.message) || !this.c.impresora.serie || Date.now() - (this.busque || 0) < 60000) throw e
      this.busque = Date.now()
      const ella = (await (this.busca || busca)()).find((x) => x.serie === this.c.impresora.serie && x.ip !== this.c.impresora.ip)
      if (!ella) throw e
      this.i = await new Elegoo({ ...this.c.impresora, ip: ella.ip }).conecta()
      this.c.impresora.ip = ella.ip
      this.alMudarse?.()
    }
    this.di('Conectados con la impresora.')
    return this.i
  }
  /** Una vuelta: late, y si hay algo que hacer, lo hace. Regresa lo que hizo. */
  async vuelta() {
    let e = null
    try {
      e = await (await this.impresora()).estado()
      if (!(this.vueltas = ((this.vueltas ?? -1) + 1) % 20)) this.rollos = await this.i.rollos()
    } catch (x) {
      e = { como: 'sin conexión', dice: x.message }
      this.i = null
    }
    const o = await this.nube('late', { estado: { como: e.como, boquilla: e.boquilla, cama: e.cama, dice: e.dice, rollos: this.rollos } })
    if (!o) return null
    if (o.tipo === 'detener' || o.tipo === 'pausar') {
      await (await this.impresora())[o.tipo === 'detener' ? 'detiene' : 'pausa']()
      this.di(o.tipo === 'detener' ? 'Se detuvo la impresión.' : 'Se pausó la impresión.')
      return o
    }
    try {
      await this.imprime(o, e)
    } catch (x) {
      await this.nopudo(o, x)
    }
    return o
  }
  async nopudo(o, x) {
    this.di(`No se pudo con ${o.nombre} de ${o.folio}: ${x.message}`)
    rmSync(this.apunte, { force: true })
    await this.cuenta(o.orden, { estado: 'error', dice: x.message }, true)
  }
  /** Se cerró el puente o se fue la luz: si la impresora sigue con lo suyo, la acompaña otra vez. */
  async retoma() {
    if (!existsSync(this.apunte)) return null
    let x
    try {
      x = JSON.parse(readFileSync(this.apunte, 'utf8'))
    } catch { // se fue la luz justo cuando se escribía
      rmSync(this.apunte, { force: true })
      this.di('Se cerró el puente a media pieza y su nota no se pudo leer. Ve a ver la impresora.')
      return null
    }
    const { o, archivo, capas } = x
    try {
      const e = await (await this.impresora()).estado()
      if (e.archivo !== archivo) throw new Error('Se cerró el puente a media pieza y no supimos cómo acabó. Ve a verla.')
      this.di(`Seguimos con ${o.nombre} de ${o.folio}.`)
      await this.sigue(o, archivo, capas, true)
    } catch (x) {
      await this.nopudo(o, x)
    }
    return o
  }
  async imprime(o, e) {
    if (!['libre', 'termino', 'detenida'].includes(e.como)) throw new Error(e.dice || `La impresora no está libre, está ${e.como}.`)
    const i = await this.impresora()
    this.di(`Sigue ${o.nombre} de ${o.folio}.`)
    if (o.catalogo) L.agregaColores(o.catalogo) // los que el estudio dio de alta: sin ellos el código no se entiende
    const oido = this.oye()
    try {
      await this.prepara(o, i, oido)
    } finally {
      oido.calla()
    }
  }
  /** Entre la orden y el arranque pasa un rato. Mientras se escribe y se sube, sigue preguntando: alguien se puede arrepentir. */
  oye() {
    const q = { parada: false }
    const pregunta = async () => {
      const x = await this.nube('late', { estado: { como: 'preparando', rollos: this.rollos } }).catch(() => null)
      if (x?.tipo === 'detener') q.parada = true
      return q.parada
    }
    let vivo = true
    ;(async () => {
      while (vivo) {
        await espera(this.c.cada || 5000)
        if (vivo) await pregunta()
      }
    })()
    return { pregunta, calla: () => (vivo = false) }
  }
  /** El archivo de la impresora. Casi todas las escribimos aquí mismo en un segundo. La que sale en varias piezas pasa por ElegooSlicer. */
  async escribe(o, nombre) {
    const d = L.descifra(o.codigo)
    if (!d) throw new Error('El código de esta lámpara no se pudo leer.')
    const suyo = L.gcode(d, o.nombre, { material: o.material, titulo: o.titulo })
    if (suyo) return { datos: Buffer.from(suyo.texto), capas: suyo.capas, colores: suyo.colores }
    const l = encuentra(this.c.laminador)
    if (!l) throw new Error('Esta lámpara sale en varias piezas, y para esas hace falta ElegooSlicer. Instálalo en la computadora del estudio y mándala otra vez.')
    this.di('Sale en varias piezas, la prepara ElegooSlicer…')
    const f = forma(o.codigo, o.nombre)
    const datos = await lamina(f, { carpeta: this.carpeta, nombre, laminador: l, perfiles: this.c.perfiles, filamento: this.c.filamento })
    return { datos, capas: (datos.toString('latin1').match(/^;LAYER_CHANGE|^; ?CHANGE_LAYER|^;LAYER:/gm) || []).length, colores: f.colores }
  }
  async prepara(o, i, oido) {
    const nombre = `${o.folio}-${o.nombre.normalize('NFD').replace(/[^\w]+/g, '-')}-${o.orden}`
    const { datos: g, capas, colores } = await this.escribe(o, nombre)
    // cada color del archivo, en el lugar donde está puesto. Sin CANVAS o de un color, va vacío y usa el que esté
    const ranuras = colores.map((c) => o.ranuras?.[c])
    if (colores.length > 1 && ranuras.some((r) => !r)) throw new Error('Falta decir en qué ranura está cada color. Ponlo en Filamento.')
    this.di(`Son ${capas} capas. Mandándolo…`)
    await i.sube(nombre + '.gcode', g)
    // La última palabra la tiene el panel. Si alguien la detuvo o la orden ya no está viva, no se arranca
    oido.calla()
    if (await oido.pregunta()) throw new Error('Se detuvo antes de empezar.')
    if ((await this.confirma(o.orden, capas)) !== true) {
      this.di(`${o.nombre} de ${o.folio} se canceló antes de empezar. No se mandó.`)
      return
    }
    mkdirSync(this.carpeta, { recursive: true })
    writeFileSync(this.apunte, JSON.stringify({ o, archivo: nombre + '.gcode', capas })) // antes de empezar, no después
    await i.imprime(nombre + '.gcode', ranuras.every(Boolean) ? ranuras : [])
    this.di('Ya empezó.')
    await this.sigue(o, nombre + '.gcode', capas)
  }
  /** Acompaña la impresión hasta que acaba, y avisa cada vez que cambia algo. */
  async sigue(o, archivo, capas, empezo = false) {
    let antes = -1
    let mudas = 0
    let llego = 0
    for (;;) {
      await espera(this.c.cada || 5000)
      let e
      try {
        e = await (await this.impresora()).estado()
        mudas = 0
      } catch (x) {
        this.i = null
        if (++mudas > (this.c.aguanta || 60)) throw new Error('Perdimos a la impresora a media pieza. Ve a verla: puede que siga imprimiendo.')
        continue
      }
      if (e.como === 'imprimiendo') empezo = true
      if (e.como === 'mal') throw new Error(`La impresora marcó una falla (${e.fallas.join(', ')}). Ve a verla.`)
      if (e.como === 'detenida') throw new Error('Alguien detuvo la impresión.')
      if (e.como === 'imprimiendo') llego = Math.max(llego, e.capa / capas, e.avance / 100)
      // quedó libre sin decir cómo: si iba en las últimas capas terminó, si no, la pararon en su pantalla
      if (empezo && e.como === 'libre' && llego < 0.97) throw new Error(`La impresión se paró en la capa ${antes} de ${capas}.`)
      if (e.como === 'termino' || (empezo && e.como === 'libre')) {
        rmSync(this.apunte, { force: true })
        await this.cuenta(o.orden, { estado: 'terminada', capa: capas, capas }, true)
        this.di(`Terminó ${o.nombre} de ${o.folio}. Ya se puede sacar.`)
        return
      }
      if (e.capa !== antes) {
        antes = e.capa
        await this.cuenta(o.orden, { estado: 'imprimiendo', capa: e.capa, capas })
      }
      // mientras imprime también late, para que el panel sepa que seguimos aquí y pueda mandar a detener
      const q = await this.nube('late', { estado: { como: e.como, boquilla: e.boquilla, cama: e.cama, falta: e.falta, rollos: this.rollos } }).catch(() => null)
      if (q?.tipo === 'detener') await (await this.impresora()).detiene()
      if (q?.tipo === 'pausar') await (await this.impresora()).pausa()
    }
  }
  async corre() {
    await this.retoma()
    for (;;) {
      try {
        await this.vuelta()
        this.quejo = ''
      } catch (e) {
        if (e.message !== this.quejo) this.di(e.message)
        this.quejo = e.message
        if (e.fuera) return
      }
      await espera(8000)
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const f = path.join(AQUI, 'config.json')
  if (!existsSync(f)) {
    console.log('Falta puente/config.json. Copia config.ejemplo.json, ponle tu clave y vuelve a abrirme.')
    process.exit(1)
  }
  const p = new Puente(JSON.parse(readFileSync(f, 'utf8')))
  if (process.argv.includes('--revisa')) {
    const l = encuentra(p.c.laminador)
    console.log(l ? `Laminador: ${l.ruta}` : 'No encontré laminador.')
    const i = await p.impresora().catch((e) => (console.log(e.message), null))
    if (i) console.log('Impresora:', JSON.stringify(await i.estado()), '\nRollos:', JSON.stringify(await i.rollos()))
    await p.nube('late', { estado: {} }).then(() => console.log('Panel: contesta.'), (e) => console.log('Panel:', e.message))
    process.exit(0)
  }
  console.log('El puente está abierto. Deja esta ventana así.')
  await p.corre()
}
