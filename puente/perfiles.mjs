/* Los perfiles de la impresora, sin que nadie los exporte
   ElegooSlicer ya trae los oficiales de la Centauri 2, pero cada uno dice nomás en qué se distingue del anterior («hereda de…») y por
   línea de comandos no los sabe juntar. Aquí se juntan y se guardan completos en la carpeta de trabajos. */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

export const MAQUINA = 'Elegoo Centauri 2 0.4 nozzle'
export const PROCESO = '0.20mm Standard @Elegoo C2 0.4 nozzle'
/** Para una lámpara: deja pasar la luz y aguanta el calor del foco. */
export const FILAMENTO = 'Elegoo PETG Translucent @EC2'

/** Dónde guarda sus perfiles el laminador, según dónde esté instalado. */
export function carpetas(ruta = '') {
  const d = ruta ? path.dirname(ruta) : ''
  const casa = homedir()
  return [
    d && path.join(d, 'resources', 'profiles'), d && path.join(d, '..', 'Resources', 'profiles'), d && path.join(d, '..', 'resources', 'profiles'), d && path.join(d, '..', 'share', 'ElegooSlicer', 'profiles'), d && path.join(d, '..', 'share', 'OrcaSlicer', 'profiles'),
    process.env.APPDATA && path.join(process.env.APPDATA, 'ElegooSlicer', 'system'), path.join(casa, 'Library', 'Application Support', 'ElegooSlicer', 'system'), path.join(casa, '.config', 'ElegooSlicer', 'system'),
  ].filter(Boolean)
}
const lee = (f) => JSON.parse(readFileSync(f, 'utf8'))

/** Abre el catálogo de Elegoo. Regresa null si ese laminador no conoce la Centauri 2. */
export function catalogo(dir) {
  const f = path.join(dir, 'Elegoo.json')
  if (!existsSync(f)) return null
  const i = lee(f)
  const L = Object.fromEntries(['machine_list', 'process_list', 'filament_list'].map((k) => [k, new Map((i[k] || []).map((x) => [x.name, x.sub_path]))]))
  if (!L.machine_list.has(MAQUINA)) return null
  const junta = (lista, nombre, vueltas = 0) => {
    const sub = L[lista].get(nombre)
    if (!sub || vueltas > 12) throw new Error(`Al catálogo de Elegoo le falta «${nombre}».`)
    const x = lee(path.join(dir, 'Elegoo', sub))
    return { ...(x.inherits ? junta(lista, x.inherits, vueltas + 1) : {}), ...x }
  }
  return {
    version: i.version,
    maquina: () => junta('machine_list', MAQUINA),
    proceso: () => junta('process_list', PROCESO),
    filamento: (n = FILAMENTO) => junta('filament_list', n),
    /** Los que sirven en esta impresora, sin los que no van en una abierta. */
    filamentos: () => [...L.filament_list.keys()].filter((n) => /@EC2$/.test(n) && !/ABS|ASA|PA|PC|PPS|PET-CF|TPU|Support/i.test(n)).sort((a, b) => /PETG/.test(b) - /PETG/.test(a) || a.localeCompare(b)),
  }
}
export function busca(ruta) {
  for (const d of carpetas(ruta)) {
    try {
      const c = existsSync(d) && catalogo(d)
      if (c) return c
    } catch {}
  }
  return null
}

const de = (x, nombre, tipo) => {
  const { inherits, ...r } = x
  void inherits
  return { ...r, type: tipo, name: nombre, from: 'system', instantiation: 'true' }
}
/** Lo que cambia para una lámpara. Abajo van seis capas macizas: son el piso, de donde la agarra el socket.
    En florero es una sola línea que sube sin cortarse; si no, una por afuera y otra por adentro. */
const LAMPARA = { brim_type: 'outer_only', brim_width: '5', skirt_loops: '1', seam_position: 'aligned', enable_prime_tower: '0', detect_thin_wall: '0', wall_generator: 'classic', bottom_shell_layers: '6', bottom_shell_thickness: '0', top_shell_layers: '0', sparse_infill_density: '0%', wall_loops: '1', outer_wall_line_width: '0.63' }
const FLORERO = { spiral_mode: '1', wall_loops: '1', enable_support: '0', timelapse_type: '0', outer_wall_speed: '55', initial_layer_speed: '25', outer_wall_line_width: '0.8' }

/** Escribe los tres archivos que pide el laminador para esta pieza. Regresa dónde quedaron. */
export function arma(c, carpeta, { florero = false, soporte = false, relleno = 0, capas = 0, colores = ['#EA6A2C'], filamento = FILAMENTO } = {}) {
  mkdirSync(carpeta, { recursive: true })
  const pon = (n, x) => {
    const f = path.join(carpeta, n)
    writeFileSync(f, JSON.stringify(x, null, 1))
    return f
  }
  const proceso = {
    ...de(c.proceso(), PROCESO, 'process'), ...LAMPARA, ...(florero ? FLORERO : {}),
    ...(soporte ? { enable_support: '1', support_type: 'tree(auto)' } : {}), ...(relleno ? { sparse_infill_density: relleno + '%', wall_loops: '2', outer_wall_line_width: '0', detect_thin_wall: '1' } : {}), ...(capas ? { bottom_shell_layers: String(capas), top_shell_layers: String(capas) } : {}), ...(colores.length > 1 ? { enable_prime_tower: '1' } : {}),
  }
  // cada rollo va en su archivo y con su color. Si dos se llaman igual, el laminador los hace uno y la pieza sale a la mitad
  const f = c.filamento(filamento)
  const rollos = colores.map((x, i) => pon(`filamento-${i + 1}.json`, { ...de(f, filamento, 'filament'), filament_colour: [x], default_filament_colour: [x] }))
  return { maquina: pon('maquina.json', de(c.maquina(), MAQUINA, 'machine')), proceso: pon('proceso.json', proceso), filamento: rollos.join(';'), colores: colores.join(';') }
}
export const hayPerfiles = (dir) => existsSync(dir) && readdirSync(dir).length > 0
