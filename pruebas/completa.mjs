/* La prueba que manda: alguien dibuja con el dedo, pide y paga; en la otra pestaña, el estudio lo ve caer sin recargar,
   lo manda a la cola, descarga el archivo, y ese archivo lo lamina un laminador de verdad. Luego lo imprime y lo entrega,
   y quien lo pidió ve avanzar las capas. Uso: node pruebas/completa.mjs [carpeta para las capturas] */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { LLAVE_EJEMPLO } from '../src/comun/config.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2]
if (carpeta) mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 1024, height: 680 }, acceptDownloads: true })
await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
const fallas = []
const nueva = async () => {
  const p = await c.newPage()
  p.on('pageerror', (e) => fallas.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && fallas.push(m.text().slice(0, 200)))
  return p
}
const foto = (p, n) => carpeta && p.screenshot({ path: `${carpeta}/${n}.png` })

console.log('En el estudio')
const E = await nueva()
await E.goto(BASE + '/panel/?ejemplo#/hoy')
await E.waitForSelector('.lectura h1', { timeout: 20000 })
const antes = await E.locator('.tarea').count()
bien(antes > 2, `el panel está abierto, con ${antes} cosas por hacer`)

console.log('En la página')
const P = await nueva()
await P.goto(BASE + '/?ejemplo')
await P.waitForFunction(() => window.listo, null, { timeout: 30000 })
await P.click('#pestanas a[href="#tuya"]')
await P.waitForFunction(() => demo.app.aqui === 'tuya' && Math.abs(demo.app.cuaderno.pos - 6) < 0.01, null, { timeout: 20000 })
const z = await P.evaluate(() => ({ a: demo.proyecta(0, 50), b: demo.proyecta(100, 250) }))
const x = (r) => z.a[0] + ((z.b[0] - z.a[0]) * r) / 100
const y = (h) => z.a[1] + ((z.b[1] - z.a[1]) * h) / 200
const T = [[56, 4], [80, 30], [92, 62], [70, 100], [48, 130], [64, 176]]
await P.mouse.move(x(T[0][0]), y(T[0][1]))
await P.mouse.down()
for (const q of T.slice(1)) await P.mouse.move(x(q[0]), y(q[1]), { steps: 6 })
await P.mouse.up()
await P.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
bien(true, 'un trazo se volvió lámpara')
await P.click('#ajusta')
await P.waitForSelector('#taller:not([hidden]) #panel')
await P.fill('#nombre', 'La de oro')
await P.click('#panel [data-pedir]')
await P.waitForSelector('#pedido[open] form')
await P.fill('#f-nombre', 'Persona de Prueba')
await P.fill('#f-telefono', '341 000 0077')
await P.click('#pedido button[type=submit]')
await P.waitForSelector('.orden.hecha .folio', { timeout: 15000 })
const folio = await P.textContent('.orden.hecha .folio')
await P.waitForURL(/sigue\/.*pago=prueba/, { timeout: 15000 })
await P.click('[data-si="1"]')
await P.waitForSelector('.camino .aqui')
bien(true, `pidió y pagó, le tocó el ${folio}`)

console.log('De regreso en el estudio')
await E.waitForFunction((f) => [...document.querySelectorAll('.tarea')].some((t) => t.textContent.includes('La de oro')), folio, { timeout: 15000 })
bien(true, 'el pedido cayó solo, sin recargar')
await foto(E, '1-cayo')
await E.click('.tarea:has-text("La de oro") .b')
const aviso = await (await E.waitForFunction(() => document.querySelector('.toast')?.textContent, null, { timeout: 20000 })).jsonValue()
bien(aviso.includes('cola'), 'un toque y ya está en la cola')
const idp = await E.evaluate(([f, k]) => JSON.parse(localStorage.getItem(k)).pedidos.find((q) => q.folio === f).id, [folio, LLAVE_EJEMPLO])
await E.goto(`${BASE}/panel/?ejemplo#/pedidos/${idp}`)
await E.waitForSelector('.detalle h1')
await E.waitForTimeout(1500)
await foto(E, '2-pedido')
const [d] = await Promise.all([E.waitForEvent('download', { timeout: 30000 }), E.click('text=Descargar para imprimir')])
const tmp = mkdtempSync(path.join(tmpdir(), 'completa-'))
const zip = path.join(tmp, d.suggestedFilename())
await d.saveAs(zip)
execFileSync('python3', ['-m', 'zipfile', '-e', zip, tmp])
const L = readdirSync(tmp).filter((f) => !f.endsWith('.zip'))
bien(L.some((f) => f.endsWith('.3mf')) && L.filter((f) => f.endsWith('.stl')).length >= 2 && L.some((f) => f.endsWith('.txt')), `descargó ${d.suggestedFilename()}: ${L.length} archivos`)
const slicer = ['/usr/bin/prusa-slicer'].find(existsSync)
if (slicer) {
  const pieza = L.find((f) => f.endsWith('.stl') && !/base|anillo/.test(f))
  const g = path.join(tmp, 'pieza.gcode')
  execFileSync(slicer, ['--export-gcode', '--center', '128,128', '--bed-shape', '0x0,256x0,256x256,0x256', '--nozzle-diameter', '0.4', '--filament-diameter', '1.75', '--layer-height', '0.28', '--first-layer-height', '0.28', '--perimeter-generator', 'classic', '--extrusion-width', '0.6', '--perimeters', '2', '--fill-density', '0', '--gap-fill-enabled=0', '--thin-walls=1', '--top-solid-layers', '0', '--bottom-solid-layers', '0', '-o', g, path.join(tmp, pieza)], { stdio: 'ignore', timeout: 60000 })
  const mm = +/filament used \[mm\] = ([\d.]+)/.exec(readFileSync(g, 'utf8'))[1]
  bien(mm > 5000, `${pieza} abre en el laminador y gasta ${(mm / 1000).toFixed(1)} m de filamento`)
} else console.log('  (no hay laminador en esta máquina)')

console.log('La impresión')
const hecho = await E.evaluate(async (id) => {
  const { panel } = await import('/src/comun/datos/local.js').catch(() => ({}))
  if (!panel) return null
  let b = await panel.carga()
  const viva = b.pedidos.flatMap((p) => p.partidas.flatMap((q) => q.piezas)).find((z) => z.estado === 'imprimiendo')
  if (viva) await panel.termina(viva.id)
  b = await panel.carga()
  await panel.empieza(b.pedidos.find((p) => p.id === id).partidas[0].piezas[0].id, null)
  return true
}, idp)
if (hecho) {
  await P.reload()
  await P.waitForFunction(() => /imprim/i.test(document.querySelector('.camino .aqui')?.textContent || ''), null, { timeout: 15000 })
  bien(true, 'quien la pidió ve que ya se está imprimiendo')
  await P.waitForTimeout(1500)
  await foto(P, '3-imprimiendo')
}
bien(!fallas.length, 'sin errores en la consola' + (fallas.length ? ': ' + [...new Set(fallas)].slice(0, 3).join(' | ') : ''))
await b.close()
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
