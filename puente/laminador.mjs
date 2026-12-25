/* De la forma al archivo de la impresora, con el laminador que haya instalado */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import * as L from '../motor/index.js'
import { arma, busca as oficiales } from './perfiles.mjs'

const CASAS = {
  elegoo: ['C:/Program Files/ElegooSlicer/elegoo-slicer.exe', 'C:/Program Files/ElegooSlicer/ElegooSlicer.exe', '/Applications/ElegooSlicer.app/Contents/MacOS/ElegooSlicer', '/usr/bin/elegoo-slicer', `${process.env.LOCALAPPDATA || ''}/Programs/ElegooSlicer/elegoo-slicer.exe`],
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

/** Lo más bajo de una malla, ya acomodada para imprimirse. */
function piso(m) {
  let z = Infinity
  for (let i = 2; i < m.puntos.length; i += 3) z = Math.min(z, m.puntos[i])
  return z
}

/** Qué hay que imprimir de esta orden: una pieza de la pantalla o la base. */
export function forma(codigo, nombre) {
  const d = L.descifra(codigo)
  if (!d) throw new Error('El código de esta lámpara no se pudo leer.')
  const plan = L.planea(d)
  if (/^Base/.test(nombre)) return { mallas: [L.base(d)].flat(), colores: ['base'], florero: false, soporte: false, relleno: 12, capas: 3 }
  const k = /^Pieza ([A-H])/.exec(nombre)
  const p = L.piezas(d)[k ? 'ABCDEFGH'.indexOf(k[1]) : 0]
  if (!p) throw new Error(`Esta lámpara no tiene «${nombre}».`)
  // de abajo hacia arriba como se imprime, no como queda parada: una pieza volteada empieza por su franja de arriba
  const partes = [...p.partes].sort((a, b) => piso(a.malla) - piso(b.malla))
  return { mallas: partes.map((q) => q.malla), colores: [...new Set(partes.map((q) => q.color))], partes, florero: plan.modo === 'florero' && partes.length === 1, soporte: p.plan.soporte, relleno: 0, capas: 0 }
}

/** Lamina y regresa el gcode. */
export async function lamina(f, { carpeta, nombre, laminador, perfiles = {}, filamento }) {
  mkdirSync(carpeta, { recursive: true })
  const stl = path.join(carpeta, nombre + '.stl')
  const g = path.join(carpeta, nombre + '.gcode')
  writeFileSync(stl, L.stl(f.mallas))
  if (laminador.tipo === 'prusa') {
    const ini = perfiles.prusa ? ['--load', perfiles.prusa] : ['--nozzle-diameter', '0.4', '--filament-diameter', '1.75', '--temperature', '240', '--first-layer-temperature', '240', '--bed-temperature', '70', '--first-layer-bed-temperature', '70']
    await corre(laminador.ruta, ['--export-gcode', ...ini, '--center', '128,128', '--bed-shape', '0x0,256x0,256x256,0x256', '--max-print-height', '256', '--layer-height', '0.2', '--first-layer-height', '0.24', '--perimeter-generator', 'classic', '--extrusion-width', '0.6', '--perimeters', f.florero ? '1' : '2', '--fill-density', f.relleno + '%', '--gap-fill-enabled=0', '--thin-walls=1', '--top-solid-layers', String(f.capas), '--bottom-solid-layers', String(f.capas || 6), '--skirts', '1', ...(f.florero ? ['--spiral-vase'] : []), ...(f.soporte ? ['--support-material', '--support-material-threshold', '18', '--support-material-style', 'snug'] : []), '-o', g, stl])
  } else {
    // con los perfiles exportados del estudio, o con los oficiales que ya trae el laminador
    const tonos = f.colores.map((c) => L.COLORES.find((x) => x.id === c)?.plastico || '#2A160B')
    const c = perfiles.maquina ? null : oficiales(laminador.ruta)
    if (!perfiles.maquina && !c) throw new Error('Este laminador no trae los perfiles de la Centauri 2. Instala ElegooSlicer, ábrelo una vez y escoge tu impresora.')
    const p = c ? arma(c, carpeta, { florero: f.florero, soporte: f.soporte, relleno: f.relleno, capas: f.capas, colores: tonos, filamento }) : { ...perfiles, filamento: perfiles.varios || f.colores.map(() => perfiles.filamento).join(';'), colores: tonos.join(';') }
    if (!p.proceso || !p.filamento) throw new Error('Falta decir qué perfiles usa el laminador. Está explicado en puente/LEEME.md.')
    const cambia = f.colores.length > 1 ? ['--load-custom-gcodes', cambios(f, path.join(carpeta, nombre + '-cambios.json')), '--filament-colour', p.colores] : []
    const sale = path.join(carpeta, 'plate_1.gcode')
    rmSync(sale, { force: true }) // si el laminador falla callado, que no se mande la pieza de antes
    await corre(laminador.ruta, ['--load-settings', `${p.maquina};${p.proceso}`, '--load-filaments', p.filamento, ...cambia, '--curr-bed-type', 'Textured PEI Plate', '--arrange', '1', '--orient', '0', '--slice', '0', '--outputdir', carpeta, stl])
    if (!existsSync(sale)) throw new Error('El laminador terminó pero no dejó el archivo.')
    return readFileSync(sale)
  }
  return readFileSync(g)
}

/** A qué altura entra cada color. Las franjas van de abajo hacia arriba, y el cambio cae al empezar la primera capa de cada una. */
export function cambios(f, donde, capa = 0.2) {
  const L_ = f.partes.map((p) => ({ z: piso(p.malla), rollo: f.colores.indexOf(p.color) + 1 }))
  const x = { mode: 'MultiAsSingle', gcodes: L_.slice(1).map((p) => ({ type: 'ToolChange', print_z: +((Math.round(p.z / capa) + 1) * capa).toFixed(3), extruder: p.rollo, color: '' })) }
  if (donde) writeFileSync(donde, JSON.stringify(x))
  return donde || x
}
