/* Qué tan fluida va la página en un celular malo. Uso: BASE=http://localhost:4173 node herramientas/fluidez.mjs [cuántas veces más lento, 4 de fábrica]
   Para ir a 60 cuadros por segundo, cada cuadro tiene 16.6 ms. Con el procesador frenado se mide cuánto de eso gasta la página en cada
   uno mientras se voltean todas las hojas, y cada vez que se queda trabajando más de 50 ms sin atender al dedo.
   Lo que tarda la tarjeta de video no se puede medir aquí, porque esta computadora no tiene: con `sin-tarjeta` de segundo argumento las
   órdenes de pintar se tiran, y queda nomás lo que gasta nuestro código. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const freno = +(process.argv[2] || 4)
const sinTarjeta = process.argv[3] === 'sin-tarjeta'
const BASE = process.env.BASE || 'http://localhost:5173'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
await c.addInitScript(() => {
  localStorage.setItem('sk-cuaderno', '1')
  window.__t = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__t.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
  window.__f = 0
  const f = () => (window.__f++, requestAnimationFrame(f))
  requestAnimationFrame(f)
})
const p = await c.newPage()
const cdp = await c.newCDPSession(p)
await cdp.send('Performance.enable')
await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno })
await p.goto(BASE + '/?ejemplo')
await p.waitForFunction(() => window.listo && demo.app.cuaderno.lista, null, { timeout: 60000 })
const lee = async () => {
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
  return { ...(await p.evaluate(() => ({ t: performance.now(), f: window.__f }))), js: m.ScriptDuration, estilo: m.RecalcStyleDuration + m.LayoutDuration, todo: m.TaskDuration }
}
const R = {}
async function mide(nombre, hace) {
  const a = await lee()
  await hace()
  const z = await lee()
  const n = Math.max(1, z.f - a.f)
  const largas = await p.evaluate(([a, z]) => window.__t.filter(([s]) => s >= a && s < z).map((x) => Math.round(x[1])), [a.t, z.t])
  R[nombre] = { 'cuadros': n, 'js por cuadro (ms)': +((1000 * (z.js - a.js)) / n).toFixed(2), 'estilos por cuadro (ms)': +((1000 * (z.estilo - a.estilo)) / n).toFixed(2), 'todo por cuadro (ms)': +((1000 * (z.todo - a.todo)) / n).toFixed(2), 'trabas de más de 50 ms': largas.length, 'la peor (ms)': Math.max(0, ...largas) }
}
// que acaben de llegar las cintas: lo que se mide es voltear hojas, no la descarga
await p.waitForFunction(() => demo.app.cuaderno.cuentas.rollos.some((r) => /^portada-faro (\d+)\/\1$/.test(r)), null, { timeout: 60000 }).catch(() => {})
await p.waitForTimeout(3000)
if (sinTarjeta) await p.evaluate(() => { for (const n of ['drawArrays', 'drawElements', 'texImage2D', 'texSubImage2D', 'clear']) WebGL2RenderingContext.prototype[n] = () => {} })
await mide('la portada, quieta', () => p.waitForTimeout(3000))
await mide('voltear todas las hojas', () => p.evaluate(() => new Promise((ya) => {
  // como un dedo que no se detiene: una hoja por segundo
  dispatchEvent(new Event('touchstart'))
  const alto = document.querySelector('.paso').getBoundingClientRect().height * 7
  const t0 = performance.now()
  const f = (t) => { const k = Math.min(1, (t - t0) / 9000); scrollTo({ top: alto * k, behavior: 'instant' }); k < 1 ? requestAnimationFrame(f) : ya() }
  requestAnimationFrame(f)
})))
await p.evaluate(() => { dispatchEvent(Object.assign(new Event('touchend'), { touches: [] })); demo.irA('mod-02', { ya: true }) })
await p.waitForTimeout(2500)
await mide('cambiar de color tres veces', async () => { for (const x of ['gris', 'azul', 'purpura']) { await p.evaluate((x) => document.querySelector(`#mod-02 [data-color=${x}]`).click(), x); await p.waitForTimeout(900) } })
await p.waitForFunction(() => demo.app.cuaderno.cuentas.rollos.some((r) => /\.dia (\d+)\/\1$/.test(r)), null, { timeout: 30000 }).catch(() => console.log('el día no llegó'))
await mide('apagarla y que amanezca', async () => { await p.evaluate(() => document.querySelector('#foco').click()); await p.waitForTimeout(2600) })
await mide('prenderla otra vez', async () => { await p.evaluate(() => document.querySelector('#foco').click()); await p.waitForTimeout(900) })
await b.close()
console.log(`Procesador ${freno} veces más lento${sinTarjeta ? ', sin contar la tarjeta de video' : ''}. Presupuesto: 16.6 ms por cuadro`)
console.table(R)
