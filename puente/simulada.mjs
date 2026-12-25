/* Una Centauri 2 de mentiras: el mismo MQTT, la misma subida por pedazos y una impresión que avanza sola.
   Sola:  node puente/simulada.mjs            (escucha en 1883 y 8089, código 123456) */
import { createHash } from 'node:crypto'
import dgram from 'node:dgram'
import http from 'node:http'
import net from 'node:net'
import { pathToFileURL } from 'node:url'
import { lector, lee, paquete } from './mqtt.mjs'

export async function simula({ codigo = '123456', serie = 'SIM0001', puerto = 0, web = 0, aviso = 0, capasPorSegundo = 200, pideCodigo = 1, soloLan = 1 } = {}) {
  const S = { muchos: false, pideCodigo, soloLan, archivos: new Map(), ordenes: [], fallas: [], tira: 0, como: 1, sub: 0, capa: 0, capas: 0, archivo: '', registrados: new Map() }
  const texto = (t) => (Buffer.from(t).length > 65535 ? Buffer.alloc(0) : Buffer.concat([Buffer.from([Buffer.from(t).length >> 8, Buffer.from(t).length & 255]), Buffer.from(t)]))
  const clientes = new Set()
  const manda = (tema, x) => {
    for (const c of clientes) if (c.temas.some((t) => t === tema || (t.endsWith('/#') && tema.startsWith(t.slice(0, -1))))) c.s.write(paquete(0x30, texto(tema), Buffer.from(JSON.stringify(x))))
  }
  const estado = () => ({
    error_code: 0, machine_status: { status: S.como, sub_status: S.sub, progress: S.capas ? Math.round((S.capa / S.capas) * 100) : 0, exception_status: S.fallas },
    print_status: { filename: S.archivo, current_layer: S.capa, print_duration: 0, remaining_time_sec: Math.round((S.capas - S.capa) / capasPorSegundo), uuid: 'x' },
    extruder: { temperature: S.como === 2 ? 239.6 : 24.1, target: S.como === 2 ? 240 : 0 }, heater_bed: { temperature: S.como === 2 ? 69.7 : 23.8, target: 0 },
  })
  const H = {
    1001: () => ({ error_code: 0, sn: serie, hostname: 'Centauri 2 de prueba', machine_model: 'Centauri 2' }),
    1002: estado,
    2005: () => ({ error_code: 0, canvas_info: { active_canvas_id: 0, canvas_list: [{ canvas_id: 0, connected: 1, tray_list: [0, 1, 2, 3].map((t) => ({ tray_id: t, filament_type: 'PETG', filament_color: '#E8652A', status: 1 })) }] } }),
    1020(p) {
      S.ordenes.push({ que: 'imprime', ...p })
      if (S.como !== 1 && S.sub !== 2077 && S.sub !== 2504) return { error_code: 1009 }
      if (!S.archivos.has(p.filename)) return { error_code: 1003 }
      const g = S.archivos.get(p.filename).toString('latin1')
      S.capas = (g.match(/^;LAYER_CHANGE|^; ?CHANGE_LAYER|^;LAYER:/gm) || []).length || 100
      Object.assign(S, { como: 2, sub: 2075, capa: 0, archivo: p.filename })
      return { error_code: 0 }
    },
    1021: () => (S.ordenes.push({ que: 'pausa' }), (S.sub = 2502), { error_code: 0 }),
    1022: () => (S.ordenes.push({ que: 'detiene' }), Object.assign(S, { como: 1, sub: 2504 }), { error_code: 0 }),
  }
  const reloj = setInterval(() => {
    if (S.como !== 2 || S.sub !== 2075) return
    S.capa = Math.min(S.capas, S.capa + (S.lenta ? 1 : Math.ceil(capasPorSegundo / 10)))
    if (S.fallaEn && S.capa >= S.fallaEn) S.fallas = [1201]
    else if (S.capa >= S.capas) Object.assign(S, { sub: 2077 })
    // la de verdad avisa por pedazos, no manda todo cada vez
    manda(`elegoo/${serie}/api_status`, { method: 6000, id: 0, result: { machine_status: { status: S.como, sub_status: S.sub, progress: Math.round((S.capa / S.capas) * 100) }, print_status: { current_layer: S.capa } } })
  }, 100)
  const mqtt = net.createServer((s) => {
    const c = { s, temas: [] }
    s.on('error', () => {})
    s.on('close', () => clientes.delete(c))
    s.on('data', lector((tipo, b) => {
      const t = tipo >> 4
      if (t === 1) {
        let i = 10
        ;[, i] = lee(b, i)
        let usuario, clave
        ;[usuario, i] = lee(b, i)
        ;[clave] = lee(b, i)
        const bien = usuario === 'elegoo' && clave === codigo
        s.write(Buffer.from([0x20, 2, 0, bien ? 0 : 5]))
        bien ? clientes.add(c) : s.end()
      } else if (t === 8) {
        for (let i = 2; i < b.length; i++) {
          let tema
          ;[tema, i] = lee(b, i)
          c.temas.push(tema)
        }
        s.write(paquete(0x90, b.subarray(0, 2), Buffer.from(c.temas.map(() => 0))))
      } else if (t === 12) s.write(Buffer.from([0xd0, 0]))
      else if (t === 3) {
        const [tema, i] = lee(b)
        const x = JSON.parse(b.toString('utf8', i))
        const p = tema.split('/')
        if (p[2] === 'api_register') return S.muchos ? manda(`elegoo/${serie}/${x.request_id}/register_response`, { client_id: x.client_id, error: 'too many clients' }) : (S.registrados.set(x.client_id, Date.now()), manda(`elegoo/${serie}/${x.request_id}/register_response`, { client_id: x.client_id, error: 'ok' }))
        if (p[3] !== 'api_request' || !S.registrados.has(p[2])) return // a quien no se registró, ni le contesta
        if (x.type === 'PING') return S.registrados.set(p[2], Date.now()), manda(`elegoo/${serie}/${p[2]}/api_response`, { type: 'PONG' })
        manda(`elegoo/${serie}/${p[2]}/api_response`, { id: x.id, method: x.method, result: H[x.method] ? H[x.method](x.params || {}) : { error_code: 1001 } })
      }
    }))
  })
  const subiendo = new Map()
  const sitio = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x')
    const di = (n, x) => (r.writeHead(n, { 'Content-Type': 'application/json' }), r.end(JSON.stringify(x)))
    if ((q.headers['x-token'] || u.searchParams.get('X-Token')) !== codigo) return q.resume(), di(401, { error_code: 401 })
    if (u.pathname === '/system/info') return di(200, { error_code: 0, system_info: { sn: serie } })
    if (u.pathname !== '/upload' || q.method !== 'PUT') return q.resume(), di(404, {})
    const l = []
    q.on('data', (d) => l.push(d))
    q.on('end', () => {
      if (S.tira-- > 0) return S.tira % 2 ? di(200, { error_code: 1 }) : di(500, {}) // para probar que reintenta, también cuando contesta «200» y no lo quiso
      const [, a, b, total] = /bytes (\d+)-(\d+)\/(\d+)/.exec(q.headers['content-range']).map(Number)
      const nombre = q.headers['x-file-name']
      const x = subiendo.get(nombre) || Buffer.alloc(total)
      Buffer.concat(l).copy(x, a)
      subiendo.set(nombre, x)
      if (b + 1 < total) return di(200, { error_code: 0 })
      if (createHash('md5').update(x).digest('hex') !== q.headers['x-file-md5']) return di(422, { error_code: 1 })
      S.archivos.set(nombre, x)
      di(200, { error_code: 0 })
    })
  })
  const voz = dgram.createSocket('udp4')
  voz.on('message', (b, de) => /"method":7000/.test(b) && voz.send(JSON.stringify({ id: 0, result: { host_name: 'Centauri del taller', machine_model: 'Elegoo Centauri 2', sn: serie, token_status: S.pideCodigo, lan_status: S.soloLan } }), de.port, de.address))
  await new Promise((r) => voz.bind(aviso, '127.0.0.1', r))
  await Promise.all([new Promise((r) => mqtt.listen(puerto, '127.0.0.1', r)), new Promise((r) => sitio.listen(web, '127.0.0.1', r))])
  return { S, puerto: mqtt.address().port, web: sitio.address().port, aviso: voz.address().port, codigo, serie, vacia: () => Object.assign(S, { como: 1, sub: 0, capa: 0, fallas: [], fallaEn: 0 }), cierra: () => (clearInterval(reloj), voz.close(), mqtt.close(), sitio.close(), clientes.forEach((c) => c.s.destroy())) }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const s = await simula({ puerto: 1883, web: 8089, capasPorSegundo: 12 })
  console.log(`Impresora de mentiras en 127.0.0.1, MQTT ${s.puerto}, archivos ${s.web}, código ${s.codigo}.`)
}
