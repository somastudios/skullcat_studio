/* Qué tan fluida va la página en un aparato malo. Uso: BASE=http://localhost:4173 node herramientas/fluidez.mjs [cuántas veces más lento, 6 de fábrica]
   Corre sin tarjeta de video (el peor caso que hay) y con el procesador frenado. Mide dos cosas distintas:
   · trabas: cada vez que la página se queda trabajando más de 50 ms y no atiende al dedo
   · cuadros por segundo mientras una lámpara se vuelve otra */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const freno = +(process.argv[2] || 6)
const BASE = process.env.BASE || 'http://localhost:5173'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
await c.addInitScript(() => {
  localStorage.setItem('sk-intro', '1')
  window.__t = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__t.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
  window.__f = []
  const f = (t) => (window.__f.push(t), requestAnimationFrame(f))
  requestAnimationFrame(f)
})
const p = await c.newPage()
const cdp = await c.newCDPSession(p)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno })
await p.goto(BASE + '/?ejemplo')
await p.waitForFunction(() => window.listo, null, { timeout: 45000 })
await p.waitForTimeout(5000)
const ahora = () => p.evaluate(() => performance.now())
const entre = (a, z) => p.evaluate(([a, z]) => {
  const t = window.__t.filter(([s]) => s >= a && s < z).map((x) => x[1])
  const f = window.__f.filter((x) => x >= a && x < z)
  const d = f.slice(1).map((x, i) => x - f[i]).sort((x, y) => x - y)
  return { trabas: t.length, peor: Math.round(Math.max(0, ...t)), total: Math.round(t.reduce((x, y) => x + y, 0)), cps: +((1000 * (f.length - 1)) / (f[f.length - 1] - f[0] || 1)).toFixed(1), lento: Math.round(d[Math.floor(d.length * 0.95)] || 0) }
}, [a, z])
const R = { carga: await entre(0, await ahora()) }
const ids = await p.evaluate(() => [...document.querySelectorAll('[data-escena^=mod]')].map((e) => e.id))
const lugares = await p.evaluate((ids) => {
  const paso = document.querySelector('.paso')?.offsetHeight
  return ids.map((id, i) => (paso ? paso * (i + 1) : document.getElementById(id).getBoundingClientRect().top + scrollY + innerHeight * 0.1))
}, ids)
let a = await ahora()
for (const y of lugares) {
  // como un dedo: el recorrido se parte en pedacitos
  const de = await p.evaluate(() => scrollY)
  for (let k = 1; k <= 8; k++) { await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), de + ((y - de) * k) / 8); await p.waitForTimeout(30) }
  await p.waitForTimeout(1100)
}
R.lamparas = await entre(a, await ahora())
a = await ahora()
const colores = await p.$$(`#${ids[ids.length - 1]} .tintas button`)
for (const q of colores) { await q.evaluate((e) => e.click()); await p.waitForTimeout(1000) }
R.color = await entre(a, await ahora())
R.calidad = await p.evaluate(() => window.demo.app.escena.calidad || null)
await b.close()
console.log(`${BASE}  (procesador ${freno} veces más lento, sin tarjeta de video)`)
for (const k of ['carga', 'lamparas', 'color']) console.log(`  ${k.padEnd(9)} trabas ${String(R[k].trabas).padStart(3)}  la peor ${String(R[k].peor).padStart(4)} ms  en total ${String(R[k].total).padStart(5)} ms   ${String(R[k].cps).padStart(5)} cuadros/s, el 5 % más lento tarda ${R[k].lento} ms`)
if (R.calidad) console.log('  terminó pintando al', Math.round(R.calidad.escala * 100) + ' % de la resolución')
