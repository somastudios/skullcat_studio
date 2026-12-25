/* Cada lámpara del estudio, puesta encima de su foto: la orilla de la del motor tiene que caer donde cae la de verdad.
   Las orillas y desde dónde se tomó cada foto salen de herramientas/parecido.py.
   node pruebas/parecido.mjs */
import { readFileSync } from 'node:fs'
import * as L from '../motor/index.js'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const NU = 72
const NV = 40
const Q = 0.5
const [W, H] = [476, 635]
const FOTOS = JSON.parse(readFileSync(new URL('./parecido.json', import.meta.url)))

/** Pinta un polígono en la máscara, renglón por renglón. */
function pinta(m, P) {
  let [y0, y1] = [Infinity, -Infinity]
  for (const [, y] of P) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y))
  for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(H - 1, Math.floor(y1)); y++) {
    const X = []
    for (let i = 0; i < P.length; i++) {
      const [a, b] = [P[i], P[(i + 1) % P.length]]
      if (a[1] <= y !== b[1] <= y) X.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    }
    X.sort((a, b) => a - b)
    for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.max(0, Math.ceil(X[i])); x <= Math.min(W - 1, Math.floor(X[i + 1])); x++) m[y * W + x] = 1
  }
  return m
}
/** Los puntos de la pared como caen en la foto. La misma cuenta que `proyecta` en herramientas/parecido.py. */
function enFoto(pos, [s, az, el, lejos, cx, cy, la]) {
  let medio = 0
  for (let i = 1; i < pos.length; i += 3) medio += pos[i] / (pos.length / 3)
  const P = []
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i] * Math.cos(az) + pos[i + 2] * Math.sin(az)
    const z0 = pos[i + 2] * Math.cos(az) - pos[i] * Math.sin(az)
    const [y, z] = [(pos[i + 1] - medio) * Math.cos(el) - z0 * Math.sin(el), (pos[i + 1] - medio) * Math.sin(el) + z0 * Math.cos(el)]
    const k = (lejos / (lejos - z)) * s
    P.push([(cx + x * k * Math.cos(la) + y * k * Math.sin(la)) * Q, (cy + x * k * Math.sin(la) - y * k * Math.cos(la)) * Q])
  }
  return P
}
export function seParece(diseno, foto) {
  const P = enFoto(L.superficie(diseno, { nu: NU, nv: NV }).pos, foto.camara)
  const motor = new Uint8Array(W * H)
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) pinta(motor, [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(([a, b]) => P[a * NU + (b % NU)]))
  const real = pinta(new Uint8Array(W * H), foto.orilla.map((p) => p.map((v) => v * Q)))
  let [los2, uno] = [0, 0]
  for (let i = 0; i < real.length; i++) (los2 += motor[i] & real[i]), (uno += motor[i] | real[i])
  return los2 / uno
}

for (const f of FOTOS) {
  const m = L.MODELOS.find((x) => x.id === f.modelo)
  const q = seParece(m.diseno, f)
  bien(q > 0.95 && q > f.igual - 0.012, `la ${m.nombre} es la de su foto (${(q * 100).toFixed(1)} %, ${f.foto})`)
}
// de qué lado se tuercen no se nota en la orilla, y a tres se los hicimos al revés: en sus fotos los pliegues bajan hacia la derecha
bien(['mod-01', 'mod-03', 'mod-04'].every((id) => L.MODELOS.find((x) => x.id === id).diseno.giro < 0), 'las que se tuercen, se tuercen para donde se tuercen')
// y las medidas de su tienda, en centímetros de alto
bien([['mod-01', 23], ['mod-02', 22], ['mod-03', 25], ['mod-04', 25], ['mod-05', 27]].every(([id, cm]) => Math.round(L.medidas(L.MODELOS.find((x) => x.id === id).diseno).alto / 10) === cm), 'y miden de alto lo que dice su tienda')
console.log(mal ? `\n${mal} mal.` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
