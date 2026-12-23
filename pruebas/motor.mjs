/* Las reglas de la forma, en segundos. Uso: node pruebas/motor.mjs */
import * as L from '../motor/index.js'
import { A_MANO, extravagantes } from './trazos.mjs'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const T0 = performance.now()
const trazos = [...extravagantes(300), ...A_MANO]
const D = trazos.map((x) => L.resuelve(L.desdeLinea(x.puntos, { lados: x.lados, giro: x.lados ? x.giro : 0, marca: x.marca, colores: ['rosa'] })))

const dv = trazos.map((x, i) => { const v = L.desvio(x.puntos, D[i], L.silueta); return v.peor / v.alto }).sort((a, b) => a - b)
const p95 = dv[Math.floor(dv.length * 0.95)]
bien(p95 < 0.02, `la lámpara se parece a lo que dibujaste: ${dv.filter((v) => v < 0.02).length} de ${dv.length} trazos raros se mueven menos del 2 % (el peor, ${(dv.at(-1) * 100).toFixed(1)} %)`)

const ida = D.filter((d) => L.codifica(L.descifra(L.codifica(d)) || {}) === L.codifica(d)).length
bien(ida === D.length, `el código guarda la forma completa: ${ida} de ${D.length} regresan igual`)
bien(D.every((d) => L.codifica(d).length < 400), `y cabe en una liga: el más largo mide ${Math.max(...D.map((d) => L.codifica(d).length))} letras`)
const c = L.codifica(D[0])
let caza = 0
let n = 0
for (let i = 4; i < c.length; i++) if (c[i] !== '-') (n++, L.descifra(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1)) || caza++)
bien(caza / n > 0.99, `una letra mal escrita se nota: ${caza} de ${n}`)
bien(['', 'hola', 'SK2-', 'SK2-0', null, 'SK9-AAAA'].every((x) => !L.descifra(x)), 'lo que no es un código no se vuelve lámpara')
bien(L.MODELOS.length === 5 && L.MODELOS.every((m) => L.descifra(L.codifica(m.diseno))), 'las cinco del catálogo tienen su código')

const planes = D.map((d) => L.planea(d))
bien(planes.every((p) => p.piezas.every((z) => z.ancho <= 244 && z.alto <= 250)), 'ninguna pieza se sale de la cama de 256 mm')
bien(planes.every((p) => p.gramos > 5 && p.segundos > 300 && p.foco && Number.isFinite(p.gramos + p.segundos)), 'todas tienen peso, tiempo y foco que les cabe')
const k = planes.reduce((m, p) => ((m[p.piezas.length] = (m[p.piezas.length] || 0) + 1), m), {})
bien(!k[0], `se resuelven en ${Object.entries(k).map(([a, b]) => `${a} ${a === '1' ? 'pieza' : 'piezas'}: ${b}`).join(', ')}`)

const cerrada = ({ caras }) => {
  const s = new Set()
  for (let t = 0; t < caras.length; t += 3) for (let q = 0; q < 3; q++) s.add(caras[t + q] * 4194304 + caras[t + ((q + 1) % 3)])
  for (const e of s) if (!s.has((e % 4194304) * 4194304 + Math.floor(e / 4194304))) return false
  return s.size === caras.length
}
const muestra = D.filter((_, i) => i % 11 === 0)
bien(muestra.every((d) => L.piezas(d, { fina: 72 }).every((p) => p.partes.every((q) => cerrada(q.malla)))), `cada pieza es un cuerpo cerrado (${muestra.length} lámparas)`)
bien(Object.keys(L.ALTO_BASE).every((b) => [L.base(L.sanea({ ...D[3], base: b }))].flat().every(cerrada)), `y las bases también: ${Object.keys(L.ALTO_BASE).join(', ')}`)
const z = L.paquete(D[3], { nombre: 'Prueba', folio: 'SK-0001' })
bien(z[0] === 0x50 && z[1] === 0x4b && z.length > 1e5, `el zip del taller se arma, ${(z.length / 1048576).toFixed(1)} MB`)

const pp = L.piezaDePrueba()
bien(cerrada(pp.malla) && pp.ancho < 240 && pp.escalones.length === 8, `la pieza de prueba es un cuerpo cerrado y cabe: ${Math.round(pp.ancho)} mm`)

const tar = L.TARIFAS
bien(D.every((d) => L.precio(d, tar).centavos > 0) && L.precio(L.sanea({ ...D[0], colores: ['rosa', 'azul'] }), tar).centavos > L.precio(D[0], tar).centavos, 'todas tienen precio, y un color más cuesta más')
const raro = L.sanea({ linea: [[1e9, NaN], [-5, 3], ['x', 2]], colores: ['no-hay'], textura: 'constructor', lados: 1e9, giro: Infinity, densidad: -3 })
bien(L.planea(raro).gramos > 0 && raro.colores[0] !== 'no-hay', 'con basura de entrada sale una lámpara que sí se puede hacer')
bien(new Set(Array.from({ length: 40 }, (_, i) => L.codifica(L.resuelve(L.inventa(i))))).size === 40, 'inventar cuarenta da cuarenta distintas')
const dias = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i, 12)).toISOString().slice(0, 10)).filter((_, i) => i % 6 === 0)
const deDia = dias.map((f) => L.laDe(f))
bien(new Set(deDia.map(L.codifica)).size === dias.length && deDia.every((d) => L.planea(d).piezas.length === 1), `la de hoy nunca se repite y siempre sale en una pieza (${dias.length} días de 2027)`)
bien(L.fechaDe(Date.UTC(2026, 11, 24, 5, 59)) === '2026-12-23' && L.fechaDe(Date.UTC(2026, 11, 24, 6, 0)) === '2026-12-24', 'cambia a la medianoche de Ciudad Guzmán, no a la de Londres')
console.log(`${mal ? `${mal} fallaron` : 'Todo pasó'} en ${((performance.now() - T0) / 1000).toFixed(1)} s.`)
process.exit(mal ? 1 : 0)
