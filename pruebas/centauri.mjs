/* Lo que de verdad se le manda a la Centauri 2: las lámparas laminadas con los perfiles oficiales de Elegoo.
   Uso: LAMINADOR=<ruta de elegoo-slicer u orca-slicer> PERFILES=<carpeta con Elegoo.json> node pruebas/centauri.mjs
   Si el laminador ya trae los perfiles, PERFILES no hace falta. Tarda un minuto. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as L from '../motor/index.js'
import { cambios, encuentra, forma, lamina } from '../puente/laminador.mjs'
import * as P from '../puente/perfiles.mjs'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const laminador = encuentra(process.env.LAMINADOR || '')
const c = process.env.PERFILES ? P.catalogo(process.env.PERFILES) : laminador && P.busca(laminador.ruta)
if (!laminador || laminador.tipo === 'prusa' || !c) {
  console.log('Falta ElegooSlicer con los perfiles de la Centauri 2. Dilo en LAMINADOR y PERFILES.')
  process.exit(process.env.LAMINADOR ? 1 : 0)
}
console.log('Los perfiles de Elegoo, versión', c.version)
const m = c.maquina()
bien(m.printer_model === 'Elegoo Centauri 2' && String(m.printable_area) === '0x0,256x0,256x256,0x256', 'es la Centauri 2, con su cama de 256')
bien(/C2_START_GCODE/.test(m.machine_start_gcode), 'trae el arranque de esa impresora')
bien(c.filamentos().includes(P.FILAMENTO) && !c.filamentos().some((f) => /ABS|ASA/.test(f)), 'ofrece PETG translúcido y ninguno que pida gabinete')

const lee = (g) => {
  const t = g.toString('latin1')
  let [x0, x1, y0, y1, z, x, y, esquina, suave, mueve, capas] = [1e9, -1e9, 1e9, -1e9, 0, 0, 0, 0, 0, 0, 0]
  const rollos = []
  const capa = new Map()
  let jala = 0
  let tipo = ''
  for (const l of t.slice(t.indexOf(';LAYER_CHANGE') >= 0 ? t.indexOf(';LAYER_CHANGE') : 0, t.indexOf('; EXECUTABLE_BLOCK_END') > 0 ? t.indexOf('; EXECUTABLE_BLOCK_END') : undefined).split('\n')) {
    if (/^;Z:/.test(l)) (z = +l.slice(3)), capas++
    if (/^T\d/.test(l)) rollos.push({ rollo: +l[1], z })
    if (/^;TYPE:/.test(l)) tipo = l.slice(6)
    if (!/^G1 /.test(l)) continue
    if (/ E-/.test(l)) jala++
    const [xa, ya] = [x, y]
    const [X, Y, Z, E] = ['X', 'Y', 'Z', 'E'].map((k) => l.match(new RegExp(` ${k}(-?[\\d.]+)`))?.[1])
    if (X) x = +X
    if (Y) y = +Y
    if (!(+E > 0) || !(X || Y)) continue
    if (z > 0 && z < 3 && !/tower|Brim|Skirt/i.test(tipo)) {
      if (!capa.has(z)) capa.set(z, [])
      const n = Math.ceil(Math.hypot(x - xa, y - ya)) || 1
      for (let k = 1; k <= n; k++) capa.get(z).push([xa + ((x - xa) * k) / n, ya + ((y - ya) * k) / n])
    }
    if (z > 1.5) mueve++, Z && suave++ // de ahí para abajo es el piso, que va normal
    ;[x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)]
    if (x > 246 && y < 20) esquina++
  }
  // el piso: cuántas capas traen plástico a medio camino entre el hoyo y la pared, y si algo cae adentro del hoyo
  const cx = [...capa.values()].at(-1)
  // su centro es el de su área: en una triangular no cae a la mitad entre orilla y orilla
  const cruz = cx.map(([a, b], i) => { const [c, d] = cx[(i + 1) % cx.length]; return a * d - c * b })
  const centro = (k) => cruz.reduce((s, v, i) => s + v * (cx[i][k] + cx[(i + 1) % cx.length][k]), 0) / (3 * cruz.reduce((s, v) => s + v, 0))
  const [mx, my] = [centro(0), centro(1)]
  const lejos = [...capa.values()].map((c) => c.map((p) => Math.hypot(p[0] - mx, p[1] - my)))
  const piso = { capas: lejos.filter((c) => c.filter((r) => r > 24 && r < 34).length > 1000).length, tapado: lejos.some((c) => c.some((r) => r < 19)) }
  return { texto: t, piso, jala, cabe: x0 > 0 && y0 > 0 && x1 < 256 && y1 < 256 && !esquina, capas, sube: suave / mueve, rollos, min: +t.match(/^M73 P0 R(\d+)/m)?.[1], g: +t.match(/total filament used \[g\] = ([\d.]+)/)?.[1], modelo: t.match(/; printer_model = (.+)/)?.[1], grados: +t.match(/; nozzle_temperature = (\d+)/)?.[1] }
}
/** Por dónde pasa la boquilla en cada capa, y cuánto hilo gasta. */
const camino = (t) => {
  const C = []
  let [x, y, tipo] = [0, 0, '']
  for (const l of t.split('\n')) {
    if (l.startsWith(';LAYER_CHANGE')) C.push({ P: [], E: 0, L: 0, z: 0 })
    if (l.startsWith(';Z:') && C.length) C.at(-1).z = +l.slice(3)
    if (l.startsWith(';TYPE:')) tipo = l.slice(6)
    if (!C.length || !l.startsWith('G1 ')) continue
    const [X, Y, E] = ['X', 'Y', 'E'].map((k) => l.match(new RegExp(` ${k}(-?[\\d.]+)`))?.[1])
    const [a, b] = [x, y]
    if (X) x = +X
    if (Y) y = +Y
    if (+E > 0 && (X || Y) && !/tower|Brim|Skirt/i.test(tipo)) C.at(-1).P.push([a, b, x, y]), (C.at(-1).E += +E), (C.at(-1).L += Math.hypot(x - a, y - b))
  }
  return C
}
const lejos = (px, py, [x0, y0, x1, y1]) => { const [dx, dy] = [x1 - x0, y1 - y0]; const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - x0 - t * dx, py - y0 - t * dy) }
const carpeta = mkdtempSync(path.join(tmpdir(), 'centauri-'))
const saca = async (n, codigo, que) => {
  const f = forma(codigo, que)
  const perfiles = process.env.PERFILES ? { ...P.arma(c, path.join(carpeta, n + '-p'), { ...f, colores: f.colores.map((k) => L.COLORES.find((x) => x.id === k)?.plastico || '#2A160B') }) } : {}
  // con PERFILES a mano se pasan los archivos ya armados, uno por rollo, igual que lo hace el puente
  const g = await lamina(f, { carpeta: path.join(carpeta, n), nombre: n, laminador, perfiles: perfiles.maquina ? { ...perfiles, varios: perfiles.filamento } : {} })
  return { f, ...lee(g) }
}
const de = (id) => L.MODELOS.find((x) => x.id === id).diseno
const dos = L.resuelve(L.sanea({ linea: [[52, 0], [66, 40], [46, 80], [54, 110]], textura: 'lisa', colores: ['naranja', 'blanco'] }))
try {
  const tejida = L.sanea({ linea: [[52, 0], [66, 40], [50, 80]], textura: 'tejida', densidad: 90, relieve: 1.3, colores: ['naranja', 'blanco'], cortes: [0.5] })
  const grabada = L.resuelve({ ...L.PRIMERA, textura: 'escama', densidad: 60, relieve: 1.8, zona: 'abajo', grabado: { dice: 'TE QUIERO ♥', alto: 26, donde: 0.62 } })
  const [a, b, d, e, h] = await Promise.all([saca('mod-02', L.codifica(de('mod-02')), 'Pantalla'), saca('dos', L.codifica(dos), 'Pieza A'), saca('base', L.codifica(de('mod-01')), 'Base'), saca('tejida', L.codifica(tejida), 'Pantalla'), saca('grabada', L.codifica(grabada), 'Pantalla')])
  console.log('La MOD 02')
  const plan = L.planea(de('mod-02')).piezas[0]
  bien(a.modelo === 'Elegoo Centauri 2' && a.grados === 255, `sale para la Centauri 2, a ${a.grados} grados`)
  bien(a.f.florero && a.sube > 0.95, `en florero: ${(a.sube * 100).toFixed(0)} % de la línea va subiendo, sin costura`)
  bien(a.cabe, 'cabe en la cama y no pisa la esquina que la impresora aparta')
  bien(a.piso.capas === 6 && !a.piso.tapado, `trae piso de ${a.piso.capas} capas, con el hoyo del socket libre`)
  bien(Math.abs(a.g / plan.gramos - 1) < 0.12, `gasta ${a.g} g y nosotros decimos ${plan.gramos.toFixed(0)}`)
  bien(Math.abs(a.min / (plan.segundos / 60) - 1) < 0.25, `tarda ${a.min} min y nosotros decimos ${(plan.segundos / 60).toFixed(0)}`)
  console.log('El archivo que escribimos nosotros, contra el suyo')
  const [N, S] = [camino(L.gcode(de('mod-02')).texto), camino(a.texto)]
  const hilo = (C) => C.reduce((s, q) => s + q.E, 0)
  bien(Math.abs(hilo(N) / hilo(S) - 1) < 0.03, `el mismo plástico: ${(hilo(N) / 1000).toFixed(2)} metros de hilo y el suyo ${(hilo(S) / 1000).toFixed(2)}`)
  const medio = (P, k) => (Math.min(...P.map((q) => q[2 + k])) + Math.max(...P.map((q) => q[2 + k]))) / 2
  const aLos = (C, z) => C.reduce((m, q) => (Math.abs(q.z - z) < Math.abs(m.z - z) ? q : m)) // donde la pared se acuesta las nuestras son más finas: se compara por altura
  const D = [30, 60, 90, 120, 150].flatMap((z) => {
    const [n, s] = [aLos(N, z), aLos(S, z)]
    const [ox, oy] = [medio(s.P, 0) - medio(n.P, 0), medio(s.P, 1) - medio(n.P, 1)]
    return n.P.filter((_, i) => i % 11 === 0).map(([, , x, y]) => Math.min(...s.P.map((q) => lejos(x + ox, y + oy, q))))
  }).sort((p, q) => p - q)
  bien(D[Math.floor(D.length * 0.95)] < 0.3, `el mismo camino: casi todo a ${D[D.length >> 1].toFixed(2)} mm del suyo, lo peor a ${D.at(-1).toFixed(2)}`)
  bien([200, 600].every((k) => Math.abs(N[k].E / N[k].L - S[k].E / S[k].L) < 0.0004), `la misma línea: ${(N[200].E / N[200].L).toFixed(5)} de hilo por milímetro`)
  const orden = (t) => ['M190', 'BED_MESH_CALIBRATE', 'G28', 'M6211 A1', 'T0', 'G180 S7', 'G1 E6', 'G180 S8', 'G180 S9', 'M84'].map((q) => t.indexOf('\n' + q))
  bien([a.texto, L.gcode(de('mod-02')).texto].every((t) => orden(t).every((v, i, l) => v > (i ? l[i - 1] : 0))), 'y el mismo arranque y el mismo final')
  console.log('Una grabada, con escamas')
  const [G, gn, gs] = [L.grabadoDe(grabada), L.gcode(grabada), camino(h.texto)]
  const y = L.silueta(grabada, 200)
  const centro = y.y[Math.round((G.centro / y.largo) * 200)] - y.y0
  // el laminador la gira al acomodarla en la cama: se busca cuánto, y se compara qué tan lejos del centro va la línea en cada rumbo
  const [Cn, Cs] = [camino(gn.texto), gs]
  const eje = (C) => { const P = aLos(C, 160).P; return [medio(P, 0), medio(P, 1)] } // arriba, donde es lisa
  const rumbos = (C, [ox, oy], z) => {
    const [R, k] = [new Float64Array(720), new Float64Array(720)]
    for (const [x0, y0, x1, y1] of aLos(C, z).P) for (let i = 0, m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.3)); i <= m; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / m - ox, y0 + ((y1 - y0) * i) / m - oy]
      const a = (Math.round((Math.atan2(y, x) / Math.PI) * 360) + 720) % 720
      R[a] += Math.hypot(x, y)
      k[a]++
    }
    return R.map((r, i) => r / k[i])
  }
  const [en, es] = [eje(Cn), eje(Cs)]
  const pares = [-10, -5, 0, 5, 10].map((q) => [rumbos(Cn, en, centro + q), rumbos(Cs, es, centro + q)])
  const lejosCon = (g) => { let [t, n] = [0, 0]; for (const [a, b] of pares) for (let i = 0; i < 720; i += 3) { const v = Math.abs(a[i] - b[(i + g) % 720]); if (v >= 0) (t += v), n++ } return t / n }
  const DG = Math.min(...Array.from({ length: 720 }, (_, g) => lejosCon(g)))
  bien(h.f.florero && h.cabe && h.piso.capas === 6, 'el laminador de Elegoo también la saca en una sola pared, con su piso')
  bien(DG < 0.15, `y a la altura de las letras va por el mismo camino, a ${DG.toFixed(2)} mm del suyo`)
  bien(Math.abs(gn.gramos / h.g - 1) < 0.06, `gasta ${gn.gramos.toFixed(0)} g y el suyo ${h.g}`)
  console.log('Una de dos colores, si se manda por el laminador')
  const k = cambios(b.f).gcodes
  const r = b.rollos.filter((x) => x.rollo === 1)
  bien(k.length === 1 && r.length === 1 && Math.abs(r[0].z - k[0].print_z) < 0.21, `cambia de rollo una vez, a los ${r[0]?.z} mm`)
  bien(b.capas > 500, `sale completa, ${b.capas} capas`)
  console.log('Una tejida de dos colores')
  bien(e.piso.capas === 6, `trae piso de ${e.piso.capas} capas`)
  bien(e.jala / e.capas < 12, `las dos paredes salen de corrido: ${(e.jala / e.capas).toFixed(1)} jalones de filamento por capa`)
  const una = L.gcode(tejida)
  bien(una.segundos / 60 < e.min * 0.8 && una.gramos < e.g * 0.8, `en una sola pared gasta ${una.gramos.toFixed(0)} g y ${(una.segundos / 60).toFixed(0)} min, en vez de ${e.g.toFixed(0)} y ${e.min}`)
  console.log('Las otras cuatro del estudio')
  for (const x of await Promise.all(['mod-01', 'mod-03', 'mod-04', 'mod-05'].map(async (id) => ({ id, ...(await saca(id, L.codifica(de(id)), 'Pantalla')) })))) {
    const p = L.planea(de(x.id)).piezas[0]
    bien(x.f.florero && x.sube > 0.95 && x.cabe && x.piso.capas === 6 && !x.piso.tapado, `la ${x.id.toUpperCase().replace('-', ' ')} sale en una sola pared, con su piso, y cabe en la cama`)
    bien(Math.abs(x.g / p.gramos - 1) < 0.12 && Math.abs(x.min / (p.segundos / 60) - 1) < 0.25, `gasta ${x.g} g y tarda ${x.min} min; nosotros decimos ${p.gramos.toFixed(0)} y ${(p.segundos / 60).toFixed(0)}`)
  }
  console.log('Una base')
  bien(d.cabe && !d.f.florero && d.g > 10, `también sale por el laminador, ${d.g} g`)
} finally {
  rmSync(carpeta, { recursive: true, force: true })
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó')
process.exit(mal ? 1 : 0)
