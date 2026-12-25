/* Las reglas de la forma, en segundos. Uso: node pruebas/motor.mjs */
import * as L from '../motor/index.js'
import { A_MANO, DE_DEDO, extravagantes } from './trazos.mjs'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const T0 = performance.now()
const trazos = [...extravagantes(300), ...A_MANO]
const D = trazos.map((x) => L.resuelve(L.desdeLinea(x.puntos, { lados: x.lados, giro: x.lados ? x.giro : 0, marca: x.marca, colores: ['rosa'] })))

// De lado, que es como se dibuja: la orilla de la lámpara contra la del trazo
const dedo = DE_DEDO.map((x) => ({ ...x, d: L.resuelve(L.desdeLinea(x.puntos, { colores: ['rosa'] })) }))
const lejos = (puntos, d) => { const v = L.desvio(puntos, d, L.silueta); return v.medio / v.alto + v.corte * 0.3 }
const dd = dedo.map((x) => [lejos(x.puntos, x.d), x.tipo]).sort((a, b) => a[0] - b[0])
bien(dd.filter(([v]) => v < 0.03).length >= dd.length - 2, `lo que dibuja un dedo es lo que sale: ${dd.filter(([v]) => v < 0.03).length} de ${dd.length} se mueven menos del 3 % (la que más, ${dd.at(-1)[1]}, ${(dd.at(-1)[0] * 100).toFixed(1)} %)`)
const dv = trazos.map((x, i) => lejos(x.puntos, D[i])).sort((a, b) => a - b)
bien(dv[Math.floor(dv.length * 0.9)] < 0.06, `y los trazos raros también se reconocen: nueve de cada diez se mueven menos del ${(dv[Math.floor(dv.length * 0.9)] * 100).toFixed(1)} %`)

// El foco, revisado aparte del plan: con su forma de verdad, contra la pared de cada altura
const PERFIL = { bulbo: [[0, 14], [28, 14], [36, 16], [47, 22], [60, 28], [75, 30], [89, 28], [100, 22], [109, 0]], globo: [[0, 14], [28, 14], [44, 22], [55, 23], [67, 20], [79, 0]], tubo: [[0, 14], [28, 15], [105, 15], [119, 0]], tira: [[0, 8], [64, 8], [70, 0]] }
const anchoFoco = (id, y) => { const P = PERFIL[id]; const k = P.findIndex(([q]) => q >= y); return k <= 0 ? P[0][1] : P[k - 1][1] + ((P[k][1] - P[k - 1][1]) * (y - P[k - 1][0])) / (P[k][0] - P[k - 1][0]) }
function revisaFoco(d) {
  const f = L.planea(d).foco
  const m = L.superficie(d, { nu: 96, nv: 300 })
  const alto = Math.max(...m.silueta.y) - m.silueta.y0
  const libre = new Float64Array(Math.ceil(alto) + 1).fill(Infinity)
  for (let j = 0; j <= 300; j++) for (let i = 0; i < 96; i++) { const k = (j * 96 + i) * 3; const y = Math.min(libre.length - 1, Math.max(0, Math.round(m.silueta.y[j] - m.silueta.y0))); libre[y] = Math.min(libre[y], Math.hypot(m.pos[k], m.pos[k + 2]) - 1.2) }
  for (let y = 1; y < libre.length; y++) if (libre[y] === Infinity) libre[y] = libre[y - 1]
  const grueso = Math.max(...PERFIL[f.id].map(([, r]) => r))
  let toca = 99
  for (let y = 0; y <= f.largo && f.sube + y < libre.length; y++) toca = Math.min(toca, libre[Math.round(f.sube + y)] - anchoFoco(f.id, y))
  const pasa = (a, b) => { for (let y = Math.max(0, Math.round(a)); y <= Math.min(libre.length - 1, Math.round(b)); y++) if (libre[y] < grueso + 0.5) return false; return true }
  const entra = pasa(0, f.sube) || pasa(f.sube + f.largo, alto) || L.planea(d).uniones.some((u) => pasa(Math.min(u.y, f.sube), Math.max(u.y, f.sube)) || pasa(Math.min(u.y, f.sube + f.largo), Math.max(u.y, f.sube + f.largo)))
  return { id: f.id, toca, entra }
}
const F = [...D, ...dedo.map((x) => x.d)].map(revisaFoco)
bien(F.every((f) => f.toca > 3), `el foco nunca se sale ni toca la pared: en ${F.length} lámparas, lo más cerca que queda es ${Math.min(...F.map((f) => f.toca)).toFixed(1)} mm`)
bien(F.every((f) => f.entra), `y siempre se puede meter (${F.filter((f) => !f.entra).length} no)`)
bien(F.every((f) => f.id !== 'tira'), `con un foco de los que venden: ${['bulbo', 'globo', 'tubo'].map((k) => `${F.filter((f) => f.id === k).length} de ${k}`).join(', ')}${F.some((f) => f.id === 'tira') ? `, y ${F.filter((f) => f.id === 'tira').length} con tira` : ''}`)
const enteras = dedo.filter((x) => L.planea(x.d).piezas.length === 1).length
bien(enteras === dedo.length, `lo que dibuja un dedo sale en una sola pieza (${enteras} de ${dedo.length})`)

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
// De ahí se agarra de la base: sin piso, la pantalla se resbala hasta la mesa
const orilla = ({ puntos: p }, z, r) => { for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] - z) < 0.02 && Math.abs(Math.hypot(p[i], p[i + 1]) - r) < 0.05) return true; return false }
const conPiso = [...L.MODELOS.map((m) => m.diseno), ...muestra, ...muestra.map((d) => L.sanea({ ...d, colores: ['naranja', 'blanco'], cortes: [0.5] }))]
bien(conPiso.every((d) => {
  const { piso } = L.planea(d)
  const malla = piso.aparte ? L.pisoAparte(d) : L.piezas(d, { fina: 72 })[0].partes[0].malla
  const agujero = [L.base(d)].flat()[0]
  return cerrada(malla) && [0, piso.alto].every((z) => orilla(malla, z, piso.hoyo)) && orilla(agujero, 0, piso.hoyo)
}), `toda pantalla trae piso, y su hoyo es el mismo que el de la base (${conPiso.length} lámparas)`)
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
