/* El archivo que se le manda a la impresora: que no se salga, que no tire de más, que deje libre el hoyo y que arranque como dice Elegoo.
   node pruebas/gcode.mjs      Contra su laminador se compara en pruebas/centauri.mjs */
import { inflateSync } from 'node:zlib'
import * as L from '../motor/index.js'
import { A_MANO, extravagantes } from './trazos.mjs'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const t0 = Date.now()

const lee = (t) => {
  const q = { caja: [1e9, -1e9, 1e9, -1e9], z: 0, primera: null, grueso: 0, jala: 0, suelta: 0, centro: 1e9, rollos: [], esquina: false, orden: true, lento: 1e9, raya: 0 }
  let [x, y, z, f, zr, va] = [NaN, NaN, NaN, NaN, 0, false]
  const lineas = t.split('\n')
  for (const l of lineas) {
    if (/^;LAYER:1$/.test(l)) va = true
    if (/^T\d/.test(l)) q.rollos.push([+l[1], z])
    if (/^M140 S0/.test(l)) break
    if (!l.startsWith('G1 ')) continue
    const v = {}
    for (const p of l.split(' ')) v[p[0]] = +p.slice(1)
    const [a, b] = [x, y]
    x = v.X ?? x; y = v.Y ?? y; z = v.Z ?? z; f = v.F ?? f
    if (!va) continue
    q.z = Math.max(q.z, z)
    const l_ = Math.hypot(x - a, y - b)
    if (!('E' in v)) continue
    if (!('X' in v) && !('Y' in v)) { v.E < 0 ? (q.jala -= v.E) : (q.suelta += v.E); continue }
    q.primera ??= z
    if (z < zr - 0.25) q.orden = false // nunca imprime más abajo de lo que ya imprimió
    zr = Math.max(zr, z)
    q.caja = [Math.min(q.caja[0], x), Math.max(q.caja[1], x), Math.min(q.caja[2], y), Math.max(q.caja[3], y)]
    if (x > 246 && y < 20) q.esquina = true
    if (l_ > 0.05) q.grueso = Math.max(q.grueso, v.E / l_)
    q.lento = Math.min(q.lento, f)
    q.raya += l_
    // qué tan cerca del centro pasa la raya
    const [dx, dy] = [x - a, y - b]
    const k = Math.max(0, Math.min(1, ((128 - a) * dx + (128 - b) * dy) / (dx * dx + dy * dy || 1)))
    if (z < 1.25) q.centro = Math.min(q.centro, Math.hypot(a + k * dx - 128, b + k * dy - 128))
  }
  return q
}

console.log('El archivo de la impresora')
const todas = [...extravagantes(330), ...A_MANO].map((x) => L.resuelve(L.desdeLinea(x.puntos, { lados: x.lados, giro: x.lados ? x.giro : 0, marca: x.marca, colores: ['rosa'] })))
const solas = todas.filter((d) => L.directo(d)).length
bien(solas / todas.length > 0.94, `${solas} de ${todas.length} lámparas raras se escriben sin laminador`)
bien(L.MODELOS.every((m) => L.directo(m.diseno)) && A_MANO.every((x) => L.directo(L.resuelve(L.desdeLinea(x.puntos)))), 'las cinco del estudio y las que dibuja un dedo, todas')

const dos = L.sanea({ ...L.PRIMERA, colores: ['naranja', 'blanco'], cortes: [0.5] })
const angosta = L.resuelve(L.sanea({ linea: [[20, 0, 0], [60, 70, 0], [40, 130, 0]], colores: ['rosa'], base: 'cono' }))
const gota = L.resuelve(L.desdeLinea(A_MANO.find((x) => x.tipo === 'gota').puntos))
const G = [['MOD 04', L.MODELOS[3].diseno, 'Pantalla'], ['de dos colores', dos, 'Pantalla'], ['gota', gota, 'Pantalla'], ['base de pie angosto', angosta, 'Base'], ...L.BASES.map((b) => [`base ${b}`, L.sanea({ ...L.PRIMERA, base: b }), 'Base'])].map(([n, d, q]) => [n, d, q, L.gcode(d, q)])
const R = G.map(([n, d, q, g]) => ({ n, d, q, g, r: lee(g.texto) }))
const cual = (f) => R.filter((x) => !f(x)).map((x) => x.n).join(', ')
const todos = (f, que) => bien(R.every(f), que + (R.every(f) ? '' : `: falla ${cual(f)}`))
todos((x) => !/NaN|undefined|Infinity|null/.test(x.g.texto), `escribe ${R.length} archivos sin un solo número roto`)
todos((x) => x.r.caja[0] > 2 && x.r.caja[1] < 254 && x.r.caja[2] > 2 && x.r.caja[3] < 254 && !x.r.esquina && x.r.z <= 256.5, 'ninguno se sale de la cama ni pisa la esquina apartada')
todos((x) => x.r.primera === 0.2 && x.r.orden, 'empieza pegado a la cama y nunca baja a donde ya imprimió')
todos((x) => x.r.grueso < 0.0615, `nunca tira más plástico del que cabe (lo más grueso, ${Math.max(...R.map((x) => x.r.grueso)).toFixed(4)} por milímetro)`)
todos((x) => Math.abs(x.r.jala - x.r.suelta) < 0.81, 'lo que jala del filamento lo regresa')
todos((x) => x.r.centro > L.hoyoDe(x.d) - 0.05, 'el hoyo del socket queda libre')
todos((x) => x.r.lento >= 600, 'nunca va tan lento que queme el plástico')
const plan = (x) => (x.q === 'Base' ? L.planea(x.d).base : L.planea(x.d))
todos((x) => Math.abs(x.g.gramos / plan(x).gramos - 1) < 0.12, 'pesa lo que dice el panel')
todos((x) => Math.abs(x.g.segundos / plan(x).segundos - 1) < 0.2, 'y tarda lo que dice el panel')
todos((x) => ['M190 S70 A', 'G28', 'M109 S255', 'M6211 A1 L200 T0 Q255 R255 S255', 'G180 S7', 'M83', 'G180 S8'].every((l, i, a) => x.g.texto.indexOf('\n' + l) > (i ? x.g.texto.indexOf('\n' + a[i - 1]) - 1 : 0)) && /BED_MESH_CALIBRATE mesh_min=[\d.]+,[\d.]+ mesh_max=[\d.]+,[\d.]+ ALGORITHM=bicubic PROBE_COUNT=\d+,\d+/.test(x.g.texto) && /G180 S9\nM104 S0\nM84/.test(x.g.texto), 'calienta, mide la cama, purga y apaga en el orden de Elegoo')

const c = R.find((x) => x.n === 'de dos colores')
bien(c.r.rollos.length === 2 && c.r.rollos[1][0] === 1 && Math.abs(c.r.rollos[1][1] - 189) < 0.1 && c.g.colores.join() === 'naranja,blanco', 'la de dos colores va en una sola pared y cambia de rollo una vez')
const linea = c.g.texto.split('\n')
const k = linea.findIndex((l) => /^M6211 T1/.test(l))
const z = +linea.slice(0, k).reverse().find((l) => / Z\d/.test(l) && / E0/.test(l)).match(/ Z([\d.]+)/)[1]
bien(Math.abs(z - 93) < 0.5 && linea.slice(k, k + 12).some((l) => /X[\d.]+ Y[\d.]+ Z189/.test(l)), `el cambio cae a la mitad, a los ${z} mm, y regresa por arriba al mismo punto`)
const p = L.gcode(L.PRIMERA, 'Pantalla', { material: 'PLA' }).texto
bien(/M190 S60 A/.test(p) && /M109 S220/.test(p) && !/S255 A|M109 S255/.test(p), 'con PLA usa las temperaturas del PLA')
const foto = Buffer.from(c.g.texto.match(/thumbnail begin 144x144 \d+\n([\s\S]*?); thumbnail end/)[1].replace(/^; /gm, '').replace(/\n/g, ''), 'base64')
bien(foto.readUInt32BE(16) === 144 && inflateSync(foto.subarray(41, 41 + foto.readUInt32BE(33))).length === 144 * (144 * 3 + 1), 'trae el retrato de la lámpara para la pantalla de la impresora')
bien(L.descifra(c.g.texto.match(/^; (SK2-\S+)/m)[1]) !== null, 'y su código, por si un día aparece el archivo suelto')
console.log(mal ? `\n${mal} fallaron` : `\nTodo pasó en ${((Date.now() - t0) / 1000).toFixed(1)} s.`)
process.exit(mal ? 1 : 0)
