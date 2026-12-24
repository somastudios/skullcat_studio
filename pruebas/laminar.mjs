/* Pasa las lámparas por un laminador de verdad (PrusaSlicer por línea de comandos).
   Uso: node pruebas/laminar.mjs [cuántas] [desde] [columnas]     Necesita prusa-slicer: apt install prusa-slicer
   Revisa que cada pieza sea un cuerpo cerrado, que el laminador termine sin errores, que deposite plástico
   y que nada se salga de la cama. */
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { cpus, tmpdir } from 'node:os'
import path from 'node:path'
import * as L from '../motor/index.js'
import { A_MANO, extravagantes } from './trazos.mjs'

const cuantas = +(process.argv[2] || 300)
const desde = +(process.argv[3] || 0)
const fina = +(process.argv[4] || 0) || false // con pocas columnas va rápido; sin ellas, con textura
const lista = [...extravagantes(300).map((x) => ({ ...x })), ...A_MANO].slice(desde, desde + cuantas)
const carpeta = mkdtempSync(path.join(tmpdir(), 'laminar-'))

/** Cada orilla debe tener exactamente dos caras, una de cada lado. */
export function cerrada({ caras }) {
  const n = new Map()
  for (let t = 0; t < caras.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = caras[t + k]
      const b = caras[t + ((k + 1) % 3)]
      const id = a * 4194304 + b
      if (n.has(id)) return false
      n.set(id, 1)
    }
  for (const id of n.keys()) {
    const a = Math.floor(id / 4194304)
    const b = id % 4194304
    if (!n.has(b * 4194304 + a)) return false
  }
  return true
}

const trabajos = []
const malas = []
for (const [i, x] of lista.entries()) {
  const planta = i % 9 === 4 ? Object.values(L.PLANTAS)[Math.floor(i / 9) % 5]() : null
  const d = L.resuelve(L.desdeLinea(x.puntos, { lados: x.lados, giro: x.lados || planta ? x.giro : 0, marca: planta ? 1 : x.marca, planta, colores: i % 11 === 5 ? ['naranja', 'blanco'] : ['rosa'] }))
  const plan = L.planea(d)
  L.piezas(d, { fina }).forEach((p, k) => {
    p.partes.forEach((q) => {
      if (!cerrada(q.malla)) malas.push(`${i} ${x.tipo} pieza ${k}: no quedó cerrada`)
    })
    const f = path.join(carpeta, `${i}-${k}.stl`)
    writeFileSync(f, L.stl(p.partes.map((q) => q.malla)))
    trabajos.push({ f, i, k, tipo: x.tipo, soporte: p.plan.soporte, florero: plan.modo === 'florero', plan: p.plan })
  })
}

const corre = (t) => new Promise((listo) => {
  const g = t.f.replace('.stl', '.gcode')
  const a = ['--export-gcode', '--center', '128,128', '--bed-shape', '0x0,256x0,256x256,0x256', '--max-print-height', '256', '--nozzle-diameter', '0.4', '--filament-diameter', '1.75', '--layer-height', '0.28', '--first-layer-height', '0.28', '--perimeter-generator', 'classic', '--gcode-resolution', '0.05', '--perimeters', t.florero ? '1' : '2', '--extrusion-width', '0.6', '--fill-density', '0', '--gap-fill-enabled=0', '--thin-walls=1', '--top-solid-layers', '0', '--bottom-solid-layers', '0', '--skirts', '0', '--threads', '1', ...(t.florero ? ['--spiral-vase'] : []), ...(t.soporte ? ['--support-material', '--support-material-threshold', '18', '--support-material-style', 'snug'] : []), '-o', g, t.f]
  execFile('prusa-slicer', a, { timeout: 300000, maxBuffer: 1 << 24 }, (e, so, se) => {
    let mal = ''
    if (e?.killed) mal = 'el laminador tardó más de cinco minutos'
    else if (e) mal = (se + so).split('\n').filter((l) => l && !/=>|Object name|Consider/.test(l)).slice(-1)[0] || e.message
    else {
      const texto = readFileSync(g, 'utf8')
      const mm = /; filament used \[mm\] = ([\d.]+)/.exec(texto)
      if (!mm || +mm[1] < 100) mal = 'no depositó plástico'
      let m = 0
      const re = /G1 X([\d.-]+) Y([\d.-]+)/g
      for (let q; (q = re.exec(texto)); ) m = Math.max(m, Math.abs(+q[1] - 128), Math.abs(+q[2] - 128))
      if (m > 128) mal = `se sale de la cama: ${m.toFixed(1)}`
      t.mm = mm && +mm[1]
      t.bytes = statSync(g).size
      // el aviso de Voronoi es del laminador buscando dónde poner relleno fino: lo resuelve solo
      const queja = (so + se).split('\n').find((l) => /empty layer|error/i.test(l) && !/Voronoi/.test(l))
      if (queja) mal ||= queja
      rmSync(g)
    }
    if (mal) malas.push(`${t.i} ${t.tipo} pieza ${t.k}: ${mal}`)
    rmSync(t.f)
    listo()
  })
})
const t0 = Date.now()
const cola = [...trabajos]
await Promise.all(Array.from({ length: Math.max(1, cpus().length) }, async () => {
  while (cola.length) await corre(cola.shift())
}))
rmSync(carpeta, { recursive: true })
console.log(`${lista.length} lámparas, ${trabajos.length} piezas, ${malas.length} con problema, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
if (malas.length) console.log(malas.join('\n'))
process.exit(malas.length ? 1 : 0)
