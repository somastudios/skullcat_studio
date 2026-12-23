/* Encuentra la impresora en la red del taller, para que nadie tenga que buscar una IP */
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
const abre = (host, port, ms) => new Promise((r) => {
  const s = net.connect({ host, port })
  const fin = (si) => (s.destroy(), r(si))
  s.setTimeout(ms, () => fin(false)).once('connect', () => fin(true)).once('error', () => fin(false))
})
/** Pregunta en cada una si habla como la Centauri: su puerta de mensajes abierta y su página que pide código. */
export async function busca({ lista = vecinas(), puerto = 1883, web = 80, ms = 700, juntas = 64, alVer = () => {} } = {}) {
  const halladas = []
  let i = 0
  await Promise.all(Array.from({ length: Math.min(juntas, lista.length) }, async () => {
    while (i < lista.length) {
      const ip = lista[i++]
      if (!(await abre(ip, puerto, ms))) continue
      const r = await fetch(`http://${ip}:${web}/system/info`, { signal: AbortSignal.timeout(2500) }).catch(() => null)
      if (!r || (r.status !== 401 && r.status !== 403 && !(await r.json().catch(() => null))?.system_info)) continue
      halladas.push(ip)
      alVer(ip)
    }
  }))
  return halladas
}
