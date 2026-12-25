/* Lo que cada quien le pone: grabado, texturas por zonas, giro que va y viene y lámparas que bailan. Que siempre salga impreso, que se lea
   al derecho y que el código lo guarde completo. Uso: node pruebas/personaliza.mjs */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as L from '../motor/index.js'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const PALABRAS = ['RENA', 'BUENAS NOCHES', 'ÑANDÚ', 'Nº 7 ♥ 2026', '🐱', '♥', 'LA DE MI BURÓ', 'W&M', '¿YA?', 'L']
const GARABATO = [[[4, 40], [20, 60], [40, 44], [30, 20], [10, 4]], [[60, 10], [64, 60]], [[90, 30], [110, 50], [126, 20], [100, 2], [90, 30]]]
/** Una lámpara cualquiera con cosas puestas. La misma semilla da la misma. */
function rara(s) {
  const r = L.azar(s * 7919)
  const de = (l) => l[Math.floor(r() * l.length)]
  const g = { alto: 12 + Math.floor(r() * 50), donde: r(), veces: de([1, 1, 2, 3, 6, 12]), filas: de([1, 1, 2, 4]) }
  const textura = de(['escama', 'bolita', 'espiga', ...L.TEXTURAS])
  return L.resuelve({
    ...L.inventa(s), textura, densidad: 30 + Math.floor(r() * 90), relieve: 0.6 + r() * 2.4, zona: de(L.ZONAS), vuelta: de(L.VUELTAS), giro: Math.round((r() - 0.5) * 120) * 3,
    baila: Math.round((r() - 0.5) * 56), seLadea: r() < 0.4, grabado: r() < 0.7 ? (r() < 0.75 ? { dice: de(PALABRAS), ...g } : { trazos: GARABATO, ...g }) : null,
  })
}
const D = Array.from({ length: 72 }, (_, i) => rara(i + 1))

console.log('El código')
bien(D.every((d) => JSON.stringify(L.descifra(L.codifica(d))) === JSON.stringify(d)), `${D.length} lámparas con de todo van y vienen completas en su código`)
bien(D.every((d) => L.codifica(d).length <= 900), `el más largo mide ${Math.max(...D.map((d) => L.codifica(d).length))} letras, y la base acepta 900`)
const huella = createHash('sha256').update(Array.from({ length: 40 }, (_, i) => L.codifica(L.sanea(L.inventa(i)))).join()).digest('hex').slice(0, 16)
const yaAndan = [...new Set(readFileSync(new URL('../supabase/migrations/20261223000003_siembra.sql', import.meta.url), 'utf8').match(/SK2-[0-9A-Z-]+/g))]
bien(yaAndan.length > 15 && yaAndan.every((c) => L.codifica(L.descifra(c)) === c), `los ${yaAndan.length} códigos que ya andan por ahí se leen igual`)
bien(huella === '94aea6a426e7a269', `las de siempre conservan su mismo código (${huella})`)
const c = L.codifica(D.find((d) => d.grabado?.dice === 'BUENAS NOCHES'))
let [caza, n] = [0, 0]
for (let i = 4; i < c.length; i++) if (c[i] !== '-') (n++, L.descifra(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1)) || caza++)
bien(caza === n, `una letra mal escrita se nota: ${caza} de ${n}`)
bien(L.paraGrabar('  Señorita   Ñandú😀 № 5 <b>') === ' SEÑORITA ÑANDÚ  5 B' && L.sanea({ grabado: { dice: ' ' } }).grabado === null && L.sanea({ grabado: { trazos: 'x' } }).grabado === null, 'lo que no se puede grabar se quita, y si no queda nada no lleva grabado')
bien([...L.SIGNOS].every((s) => s === ' ' || L.palabra(s).trazos.length), `los ${L.SIGNOS.length - 1} signos tienen su dibujo`)

console.log('Que se lea')
// la L, vista desde afuera: su palo a la izquierda y su pie abajo a la derecha
const lisa = { linea: [[62, 0], [62, 60], [62, 150]], textura: 'costilla', densidad: 60, relieve: 1.2, giro: 90, lados: 0 }
const ele = L.resuelve({ ...lisa, grabado: { dice: 'L', alto: 40, donde: 0.5 } })
const nu = 720
const nv = 300
/** Cuánto sale la pared en ese lugar: x a la derecha del centro, visto de frente, y altura. */
const sale = (d, x, y) => {
  const { pos } = L.superficie(d, { nu, nv, relieve: true })
  const j = Math.round((y / L.altoDe(d)) * nv)
  let [mejor, cerca] = [0, Infinity]
  for (let i = 0; i < nu; i++) {
    const k = (j * nu + i) * 3
    if (pos[k + 2] < 0) continue
    const l = Math.abs(pos[k] - 62 * Math.sin(x / 62))
    if (l < cerca) (cerca = l), (mejor = Math.hypot(pos[k], pos[k + 2]) - 62)
  }
  return mejor
}
const G = L.grabadoDe(ele)
const [izq, der, arriba, abajo] = [-10.4, 10.4, 75 + 15, 75 - 20]
bien(sale(ele, izq, arriba) > G.sale * 0.9 && sale(ele, izq, abajo) > G.sale * 0.9 && sale(ele, der - 1, abajo) > G.sale * 0.9 && sale(ele, der - 1, arriba) < 0.3, 'una L se ve como L y no al revés, aunque la lámpara gire')
// y en lo que se imprime: la panza de la P va a la derecha de su palo, vista desde afuera
const pe = L.resuelve({ linea: [[62, 0], [62, 60], [62, 150]], textura: 'lisa', lados: 0, giro: 0, grabado: { dice: 'P', alto: 50, donde: 0.5 } })
const derecha = (P) => {
  const rumbos = (a, b) => P.filter(([x, y, z]) => z > a && z < b && Math.hypot(x, y) > 62 + L.grabadoDe(pe).sale * 0.8).map(([x, y]) => Math.atan2(y, x))
  const palo = rumbos(55, 60).reduce((s, a, _, l) => s + a / l.length, 0)
  return rumbos(88, 92).map((a) => Math.atan2(Math.sin(a - palo), Math.cos(a - palo))).reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0) > 0.3
}
const puntos3 = []
{
  let [x, y, z] = [0, 0, 0]
  for (const l of L.gcode(pe).texto.split('\n')) {
    if (!l.startsWith('G1')) continue
    const f = (k) => l.match(new RegExp(` ${k}(-?[\\d.]+)`))?.[1]
    if (f('X')) x = +f('X') - 128
    if (f('Y')) y = +f('Y') - 128
    if (f('Z')) z = +f('Z')
    if (+f('E') > 0) puntos3.push([x * (1 + 0.4 / Math.hypot(x, y)), y * (1 + 0.4 / Math.hypot(x, y)), z])
  }
}
const stl = L.piezas(pe)[0].partes[0].malla.puntos
bien(derecha(puntos3) && derecha(Array.from({ length: stl.length / 3 }, (_, i) => [stl[i * 3], stl[i * 3 + 1], stl[i * 3 + 2]])), 'en el archivo de la impresora y en el STL también, nunca en espejo')
bien(sale(ele, 0, 75) < 0.25, 'alrededor de las letras la textura se alisa')
// en una con lados o con planta dibujada, las letras miden lo mismo en el lomo que en el hundido y quedan de frente
const conLados = [{ lados: 5, marca: 0.9 }, { lados: 8, marca: 0.5, giro: 60 }, { planta: L.PLANTAS.corazon(), marca: 1 }, { planta: L.PLANTAS.estrella(), marca: 1 }].map((x) => L.resuelve({ ...L.PRIMERA, ...x, grabado: { dice: 'IIIIII', alto: 26, donde: 0.5 } }))
const palos = (d) => {
  // cada palo de la I, en el espacio: qué tan separados van y hacia dónde queda el de en medio
  const c = L.silueta(d, 160)
  const g = L.grabadoDe(d)
  const { pos } = L.superficie(d, { nu: 720, nv: 160 })
  const j = Math.round((g.centro / c.largo) * 160)
  const P = L.trazosPuestos(d).map((t) => { const i = Math.round((t[0][0] * 720)) % 720; const k = (j * 720 + i) * 3; return [pos[k], pos[k + 2]] })
  return { P, u: L.trazosPuestos(d).map((t) => g.va(t[0][0])) }
}
bien(conLados.every((d) => { const { u } = palos(d); const s = u.slice(1).map((x, i) => Math.abs(((x - u[i] + 1.5) % 1) - 0.5)); return Math.max(...s) - Math.min(...s) < 0.002 }), 'en una con lados las letras van igual de separadas, midan lo que midan los picos')
bien(conLados.every((d) => { const { P } = palos(d); const [x, z] = P.reduce((m, q) => [m[0] + q[0] / P.length, m[1] + q[1] / P.length], [0, 0]); return z > 30 && Math.abs(x) < 16 }), 'y la palabra queda al centro, viendo hacia ti')
const LG = D.filter((d) => d.grabado).map((d) => [d, L.grabadoDe(d)])
bien(LG.filter(([, g]) => g).length > LG.length * 0.8 && LG.every(([, g]) => !g || (g.alto >= 10 && (g.ancho + 4) * g.veces <= g.vuelta && g.medio >= 1.05)), `si no cabe se encoge, y ningún trazo queda más delgado que dos milímetros (${LG.filter(([, g]) => g).length} de ${LG.length} cupieron)`)

console.log('Que se imprima')
let [cuelga, puntos] = [0, 0]
const A = 480
/** A qué distancia del centro va la pared en cada rumbo, en ese renglón. Así una vuelta se compara con la de abajo en el mismo lugar, aunque la lámpara gire. */
function rumbos(m, j, nu, corre) {
  const P = Array.from({ length: nu }, (_, i) => {
    const k = (j * nu + i) * 3
    const x = m.pos[k] - corre
    return [Math.atan2(m.pos[k + 2], x), Math.hypot(x, m.pos[k + 2])]
  }).sort((a, b) => a[0] - b[0])
  P.push([P[0][0] + L.TAU, P[0][1]])
  P.unshift([P.at(-2)[0] - L.TAU, P.at(-2)[1]])
  let q = 0
  return Float64Array.from({ length: A }, (_, a) => {
    const u = -Math.PI + (a / A) * L.TAU
    while (P[q + 1][0] < u) q++
    return L.mezcla(P[q][1], P[q + 1][1], (u - P[q][0]) / (P[q + 1][0] - P[q][0] || 1))
  })
}
const cuelgan = []
for (const d of D) {
  const P = L.planea(d)
  const [nu, nv] = [d.textura === 'lisa' ? 480 : d.densidad * Math.ceil(480 / d.densidad), 200]
  const m = L.superficie(d, { nu, nv, relieve: true })
  const alto = L.altoDe(d)
  let [c, n] = [0, 0]
  let antes = null
  for (let j = 0; j <= nv; j++) {
    const y = m.pos[j * nu * 3 + 1]
    const R = rumbos(m, j, nu, L.bailaEn(d, y / alto))
    if (antes && y - antes.y > 0.1) for (let a = 0; a < A; a++) {
      const inclina = (R[(a + 1) % A] - R[(a + A - 1) % A]) / 2 / (L.TAU / A) / R[a]
      const capa = Math.min(0.2, P.piezas[0].capa[Math.min(P.piezas[0].capa.length - 1, Math.floor(antes.y))])
      const f = ((Math.abs(R[a] - antes.R[a]) / Math.sqrt(1 + inclina ** 2) / (y - antes.y)) * capa) / 0.8 // qué tanto de la línea queda en el aire
      n++
      if (f > 0.6) c++
    }
    antes = { y, R }
  }
  cuelga += c
  puntos += n
  cuelgan.push([c / n, d])
}
cuelgan.sort((a, b) => b[0] - a[0])
if (process.env.DICE) for (const [c, d] of cuelgan.slice(0, 6)) console.log((c * 100).toFixed(2) + '%', d.textura, d.densidad, d.relieve, 'giro', d.giro, d.vuelta, 'lados', d.lados, 'baila', d.baila, d.grabado?.dice || (d.grabado ? 'garabato' : ''))
bien(cuelga / puntos < 0.002 && cuelgan[0][0] < 0.04, `cada línea descansa en la de abajo: cuelga de más el ${((cuelga / puntos) * 100).toFixed(2)} % de los puntos, y en la peor lámpara el ${(cuelgan[0][0] * 100).toFixed(1)} %`)
const directas = D.filter((d) => L.directo(d))
bien(directas.length > D.length * 0.75, `${directas.length} de ${D.length} van directo a la impresora`)
let [dg, dt, grande] = [0, 0, 0]
const T0 = performance.now()
for (const d of directas.slice(0, 14)) {
  const g = L.gcode(d, 'Pantalla')
  const p = L.planea(d).piezas[0]
  dg = Math.max(dg, Math.abs(p.gramos / g.gramos - 1))
  dt = Math.max(dt, Math.abs(p.segundos / g.segundos - 1))
  grande = Math.max(grande, g.texto.length)
}
bien(dg < 0.11 && dt < 0.13, `el plan calcula bien lo que gastan (a lo más ${(dg * 100).toFixed(0)} % de diferencia) y lo que tardan (${(dt * 100).toFixed(0)} %)`)
bien(grande < 60e6, `el archivo más pesado mide ${(grande / 1e6).toFixed(0)} MB, y cada uno se escribe en ${((performance.now() - T0) / 14000).toFixed(1)} s`)
bien(D.every((d) => L.planea(d).piezas.every((z) => z.ancho <= 252 && z.alto <= 250)), 'ninguna se sale de la cama')
bien(D.every((d) => L.planea(d).foco.id !== 'tira' || L.planea(d).foco.escala <= 1.01), 'a todas les cabe su foco')

console.log('El STL')
const cierra = ({ caras: C }) => {
  const v = new Map()
  for (let i = 0; i < C.length; i += 3) for (const [a, b] of [[C[i], C[i + 1]], [C[i + 1], C[i + 2]], [C[i + 2], C[i]]]) v.set(a * 4194304 + b, (v.get(a * 4194304 + b) || 0) + 1)
  for (const [k, q] of v) if (q !== 1 || v.get((k % 4194304) * 4194304 + Math.floor(k / 4194304)) !== 1) return false
  return true
}
const M = D.slice(0, 6).flatMap((d) => L.piezas(d).flatMap((p) => p.partes.map((q) => q.malla)))
bien(M.every(cierra), `cerrado y sin hoyos en las ${M.length} piezas que se revisaron`)
bien(M.every((m) => m.caras.length / 3 < 900000), `y no pesa de más: hasta ${Math.round(Math.max(...M.map((m) => (m.caras.length / 3) * 50)) / 1e6)} MB`)

console.log(mal ? `\n${mal} fallaron` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
