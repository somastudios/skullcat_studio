/* De la forma al archivo de la impresora, con el laminador que haya instalado */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import * as L from '../motor/index.js'

const CASAS = {
  elegoo: ['C:/Program Files/ElegooSlicer/elegoo-slicer.exe', 'C:/Program Files/ElegooSlicer/ElegooSlicer.exe', '/Applications/ElegooSlicer.app/Contents/MacOS/ElegooSlicer', '/usr/bin/elegoo-slicer'],
  orca: ['C:/Program Files/OrcaSlicer/orca-slicer.exe', '/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer', '/usr/bin/orca-slicer'],
  prusa: ['C:/Program Files/Prusa3D/PrusaSlicer/prusa-slicer-console.exe', '/Applications/PrusaSlicer.app/Contents/MacOS/PrusaSlicer', '/usr/bin/prusa-slicer'],
}
export function encuentra(ruta) {
  if (ruta && !existsSync(ruta)) throw new Error(`No encontré el laminador en ${ruta}.`)
  if (ruta) return { tipo: /prusa/i.test(ruta) ? 'prusa' : 'orca', ruta }
  for (const [tipo, l] of Object.entries(CASAS)) for (const r of l) if (existsSync(r)) return { tipo: tipo === 'prusa' ? 'prusa' : 'orca', ruta: r }
  return null
}
const corre = (ruta, a) => new Promise((bien, mal) => execFile(ruta, a, { timeout: 600000, maxBuffer: 1 << 26 }, (e, so, se) => (e ? mal(new Error('El laminador no pudo: ' + ((se + so).split('\n').filter((l) => l.trim() && !/=>/.test(l)).slice(-1)[0] || e.message))) : bien())))

/** Qué hay que imprimir de esta orden: una pieza de la pantalla o la base. */
export function forma(codigo, nombre) {
  const d = L.descifra(codigo)
  if (!d) throw new Error('El código de esta lámpara no se pudo leer.')
  const plan = L.planea(d)
  if (/^Base/.test(nombre)) return { mallas: [L.base(d)].flat(), colores: ['base'], florero: false, soporte: false, relleno: 12, capas: 3 }
  const k = /^Pieza ([A-H])/.exec(nombre)
  const p = L.piezas(d)[k ? 'ABCDEFGH'.indexOf(k[1]) : 0]
  if (!p) throw new Error(`Esta lámpara no tiene «${nombre}».`)
  return { mallas: p.partes.map((q) => q.malla), colores: [...new Set(p.partes.map((q) => q.color))], partes: p.partes, florero: plan.modo === 'florero', soporte: p.plan.soporte, relleno: 0, capas: 0 }
}

/** Lamina y regresa el gcode. Con ElegooSlicer u OrcaSlicer usa los perfiles exportados del estudio. */
export async function lamina(f, { carpeta, nombre, laminador, perfiles = {} }) {
  mkdirSync(carpeta, { recursive: true })
  const stl = path.join(carpeta, nombre + '.stl')
  const g = path.join(carpeta, nombre + '.gcode')
  writeFileSync(stl, L.stl(f.mallas))
  if (laminador.tipo === 'prusa') {
    const ini = perfiles.prusa ? ['--load', perfiles.prusa] : ['--nozzle-diameter', '0.4', '--filament-diameter', '1.75', '--temperature', '240', '--first-layer-temperature', '240', '--bed-temperature', '70', '--first-layer-bed-temperature', '70']
    await corre(laminador.ruta, ['--export-gcode', ...ini, '--center', '128,128', '--bed-shape', '0x0,256x0,256x256,0x256', '--max-print-height', '256', '--layer-height', '0.2', '--first-layer-height', '0.24', '--perimeter-generator', 'classic', '--extrusion-width', '0.6', '--perimeters', f.florero ? '1' : '2', '--fill-density', f.relleno + '%', '--gap-fill-enabled=0', '--thin-walls=1', '--top-solid-layers', String(f.capas), '--bottom-solid-layers', String(f.capas), '--skirts', '1', ...(f.florero ? ['--spiral-vase'] : []), ...(f.soporte ? ['--support-material', '--support-material-threshold', '18', '--support-material-style', 'snug'] : []), '-o', g, stl])
  } else {
    const carga = [perfiles.maquina, perfiles.proceso].filter(Boolean).join(';')
    if (!carga || !perfiles.filamento) throw new Error('Falta decir qué perfiles usa el laminador. Está explicado en puente/LEEME.md.')
    await corre(laminador.ruta, ['--load-settings', carga, '--load-filaments', perfiles.filamento, '--arrange', '1', '--slice', '0', '--outputdir', carpeta, stl])
    const salio = [path.join(carpeta, 'plate_1.gcode'), g].find(existsSync)
    if (!salio) throw new Error('El laminador terminó pero no dejó el archivo.')
    return readFileSync(salio)
  }
  return readFileSync(g)
}
