/* Que la historia para Instagram sí salga: la foto y el video, con el panel de verdad. Uso: node pruebas/historia.mjs [carpeta] */
import { createRequire } from 'node:module'
import { mkdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2] || tmpdir()
mkdirSync(carpeta, { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 1100, height: 760 }, acceptDownloads: true })).newPage()
const fallas = []
p.on('pageerror', (e) => fallas.push(e.message))
await p.goto((process.env.BASE || 'http://localhost:5173') + '/panel/?ejemplo#/contenido')
await p.waitForSelector('.mandos .b.pri', { timeout: 20000 })
const baja = async (boton, ms) => {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: ms }), p.click(`.mandos .b:has-text("${boton}")`)])
  const f = `${carpeta}/${d.suggestedFilename()}`
  await d.saveAs(f)
  return [f, statSync(f).size]
}
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const [f, n] = await baja('Foto', 40000)
bien(n > 40000, `la foto sale, ${Math.round(n / 1024)} KB: ${f}`)
// el video, con menos cuadros: aquí no hay tarjeta de video y cada uno tarda
const [v, m] = await (async () => {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), p.evaluate(async () => {
    const { historia } = await import('/src/panel/historia.js')
    const L = await import('/motor/index.js')
    const h = await historia(L.laDe('2026-12-24'), { titulo: 'La de hoy', abajo: 'Mañana ya es otra.', fps: 4 })
    const t = performance.now()
    const r = await h.video()
    console.log('video en', Math.round(performance.now() - t))
    h.cierra()
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(r.blob), download: 'historia.' + r.ext }).click()
  })])
  const f = `${carpeta}/${d.suggestedFilename()}`
  await d.saveAs(f)
  return [f, statSync(f).size]
})()
bien(m > 100000 && v.endsWith('.mp4'), `el video también, en MP4, ${Math.round(m / 1024)} KB: ${v}`)
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
process.exit(mal ? 1 : 0)
