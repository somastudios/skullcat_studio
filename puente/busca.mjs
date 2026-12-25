/* Encuentra la impresora en la red del taller, para que nadie tenga que buscar una IP
   Primero pregunta en voz alta, como ElegooSlicer: la impresora contesta con su nombre, su modelo y si pide código. Hay redes que no dejan
   pasar ese aviso: entonces toca puerta por puerta. */
import dgram from 'node:dgram'
import net from 'node:net'
import { networkInterfaces } from 'node:os'

/** Las direcciones de la red de esta computadora, sin contar la suya. */
export function vecinas(redes = networkInterfaces()) {
  const L = new Set()
  for (const x of Object.values(redes).flat()) {
    if (!x || x.internal || x.family !== 'IPv4' || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address)) continue
    const base = x.address.split('.').slice(0, 3).join('.')
    for (let i = 1; i < 255; i++) if (`${base}.${i}` !== x.address) L.add(`${base}.${i}`)
  }
  return [...L]
}
/** Pregunta a todos a la vez. Regresa lo que cada una contó de sí misma. */
export function llama({ puerto = 52700, ms = 2500, a = null } = {}) {
  return new Promise((listo) => {
    const halladas = new Map()
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    const fin = () => {
      clearInterval(otra)
      try {
        s.close()
      } catch {}
      listo([...halladas.values()])
    }
    let otra = null
    const dice = () => {
      const m = Buffer.from('{"id":0,"method":7000}')
      const redes = Object.values(networkInterfaces()).flat().filter((x) => x && !x.internal && x.family === 'IPv4')
      const donde = a || ['255.255.255.255', ...redes.map((x) => x.address.split('.').map((q, i) => +q | (~+x.netmask.split('.')[i] & 255)).join('.'))]
      for (const ip of new Set(donde)) s.send(m, puerto, ip, () => {})
    }
    s.on('error', fin)
    s.on('message', (b, de) => {
      let x = null
      try {
        x = JSON.parse(b.toString('utf8')).result
      } catch {}
      if (!x?.sn && !x?.machine_model) return
      halladas.set(de.address, { ip: de.address, nombre: x.host_name || '', modelo: x.machine_model || '', serie: x.sn || '', pideCodigo: Boolean(+x.token_status), soloLan: Boolean(+x.lan_status) })
    })
    s.bind(0, () => {
      try {
        s.setBroadcast(true)
      } catch {}
      dice()
      otra = setInterval(dice, 700)
    })
    setTimeout(fin, ms)
  })
}
const abre = (host, port, ms) => new Promise((r) => {
  const s = net.connect({ host, port })
  const fin = (si) => (s.destroy(), r(si))
  s.setTimeout(ms, () => fin(false)).once('connect', () => fin(true)).once('error', () => fin(false))
})
/** Las impresoras de esta red: [{ ip, nombre, modelo, serie, pideCodigo, soloLan }]. */
export async function busca({ lista = null, puerto = 1883, web = 80, ms = 700, juntas = 64, aviso = {} } = {}) {
  const dijeron = aviso && (await llama(aviso))
  if (dijeron?.length) return dijeron
  return toca({ lista: lista || vecinas(), puerto, web, ms, juntas })
}
/** Pregunta en cada una si habla como la Centauri: su puerta de mensajes abierta y su página que pide código. */
async function toca({ lista, puerto, web, ms, juntas }) {
  const halladas = []
  let i = 0
  await Promise.all(Array.from({ length: Math.min(juntas, lista.length) }, async () => {
    while (i < lista.length) {
      const ip = lista[i++]
      if (!(await abre(ip, puerto, ms))) continue
      const r = await fetch(`http://${ip}:${web}/system/info`, { signal: AbortSignal.timeout(2500) }).catch(() => null)
      const suya = r && r.status !== 401 && r.status !== 403 ? (await r.json().catch(() => null))?.system_info : null
      if (!r || (r.status !== 401 && r.status !== 403 && !suya)) continue
      halladas.push({ ip, nombre: '', modelo: '', serie: suya?.sn || '', pideCodigo: !suya, soloLan: true })
    }
  }))
  return halladas
}
