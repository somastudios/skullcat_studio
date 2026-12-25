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
  const medio = (k) => (Math.min(...cx.map((p) => p[k])) + Math.max(...cx.map((p) => p[k]))) / 2
  const [mx, my] = [medio(0), medio(1)]
  const lejos = [...capa.values()].map((c) => c.map((p) => Math.hypot(p[0] - mx, p[1] - my)))
  const piso = { capas: lejos.filter((c) => c.filter((r) => r > 24 && r < 34).length > 1000).length, tapado: lejos.some((c) => c.some((r) => r < 19)) }
  return { piso, jala, cabe: x0 > 0 && y0 > 0 && x1 < 256 && y1 < 256 && !esquina, capas, sube: suave / mueve, rollos, min: +t.match(/^M73 P0 R(\d+)/m)?.[1], g: +t.match(/total filament used \[g\] = ([\d.]+)/)?.[1], modelo: t.match(/; printer_model = (.+)/)?.[1], grados: +t.match(/; nozzle_temperature = (\d+)/)?.[1] }
}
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
  const [a, b, d, e] = await Promise.all([saca('mod-02', L.codifica(de('mod-02')), 'Pantalla'), saca('dos', L.codifica(dos), 'Pieza A'), saca('base', L.codifica(de('mod-01')), 'Base'), saca('tejida', L.codifica(tejida), 'Pantalla')])
  console.log('La MOD 02')
  const plan = L.planea(de('mod-02')).piezas[0]
  bien(a.modelo === 'Elegoo Centauri 2' && a.grados === 255, `sale para la Centauri 2, a ${a.grados} grados`)
  bien(a.f.florero && a.sube > 0.95, `en florero: ${(a.sube * 100).toFixed(0)} % de la línea va subiendo, sin costura`)
  bien(a.cabe, 'cabe en la cama y no pisa la esquina que la impresora aparta')
  bien(a.piso.capas === 6 && !a.piso.tapado, `trae piso de ${a.piso.capas} capas, con el hoyo del socket libre`)
  bien(Math.abs(a.g / plan.gramos - 1) < 0.12, `gasta ${a.g} g y nosotros decimos ${plan.gramos.toFixed(0)}`)
  bien(Math.abs(a.min / (plan.segundos / 60) - 1) < 0.25, `tarda ${a.min} min y nosotros decimos ${(plan.segundos / 60).toFixed(0)}`)
  console.log('Una de dos colores')
  const k = cambios(b.f).gcodes
  const r = b.rollos.filter((x) => x.rollo === 1)
  bien(k.length === 1 && r.length === 1 && Math.abs(r[0].z - k[0].print_z) < 0.21, `cambia de rollo una vez, a los ${r[0]?.z} mm`)
  bien(b.capas > 500, `sale completa, ${b.capas} capas`)
  console.log('Una tejida de dos colores')
  const pt = L.planea(tejida)
  bien(e.piso.capas === 6, `trae piso de ${e.piso.capas} capas`)
  bien(e.jala / e.capas < 12, `las dos paredes salen de corrido: ${(e.jala / e.capas).toFixed(1)} jalones de filamento por capa`)
  bien(Math.abs(e.g / pt.gramos - 1) < 0.12 && Math.abs(e.min / (pt.segundos / 60) - 1) < 0.25, `gasta ${e.g} g y tarda ${e.min} min; decimos ${pt.gramos.toFixed(0)} y ${(pt.segundos / 60).toFixed(0)}`)
  console.log('Una base')
  const pb = L.planea(de('mod-01')).base
  bien(d.cabe && !d.f.florero && Math.abs(d.g / pb.gramos - 1) < 0.15, `maciza, ${d.g} g y decimos ${pb.gramos.toFixed(0)}`)
  bien(Math.abs(d.min / (pb.segundos / 60) - 1) < 0.25, `tarda ${d.min} min y decimos ${(pb.segundos / 60).toFixed(0)}`)
} finally {
  rmSync(carpeta, { recursive: true, force: true })
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó')
process.exit(mal ? 1 : 0)
