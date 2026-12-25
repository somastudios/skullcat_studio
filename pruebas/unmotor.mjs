// El panel en un celular: todas sus pantallas comparten un solo motor 3D, y la lámpara nunca se sale de su lugar.
// Antes cada pantalla abría el suyo y tiraba el anterior; en un teléfono eso acababa con la memoria y cerraba la aplicación.
//   BASE=http://localhost:5173 node pruebas/unmotor.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
let fallas = 0
const bien = (si, que, mas = '') => { console.log(si ? '  ✓' : '  ✗', que + (si || !mas ? '' : ': ' + mas)); fallas += !si }
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await c.addInitScript(() => {
  window.motores = 0
  window.perdidos = 0
  const g = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (t, ...r) {
    if (/webgl/.test(t)) motores++
    return g.call(this, t, ...r)
  }
  addEventListener('webglcontextlost', () => perdidos++, true)
})
const p = await c.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(e.message))
console.log('El panel, pantalla por pantalla')
await p.goto(BASE + '/studio/?ejemplo#/hoy')
await p.waitForSelector('.tres-d canvas, canvas.tres-d', { timeout: 20000 })
const fuera = []
const sinTitulo = []
let conLampara = 0
for (const h of ['pedidos', 'cola', 'lamparas', 'hoy', 'cola', 'contenido', 'gato', 'clientes', 'dinero', 'filamento', 'cobros', 'ajustes', 'hoy', 'cola', 'contenido']) {
  await p.evaluate((h) => (location.hash = '#/' + h), h)
  await p.waitForTimeout(450)
  const r = await p.evaluate(() => ({
    titulo: document.querySelector('h1')?.textContent,
    lamparas: [...document.querySelectorAll('.tres-d')].map((t) => [t.getBoundingClientRect(), t.querySelector(':scope > canvas')?.getBoundingClientRect()]).filter((x) => x[1]).map(([a, k]) => k.bottom - a.bottom > 1 || k.right - a.right > 1),
  }))
  conLampara += r.lamparas.length
  if (r.lamparas.some(Boolean)) fuera.push(h)
  if (!r.titulo) sinTitulo.push(h)
}
const [motores, perdidos] = await p.evaluate(() => [window.motores, window.perdidos])
bien(!sinTitulo.length, 'todas abren', sinTitulo.join(', '))
bien(motores === 1 && !perdidos, 'quince cambios de pantalla y un solo motor 3D', `${motores} motores, ${perdidos} perdidos`)
bien(conLampara >= 3 && !fuera.length, 'la lámpara no se sale de su caja ni tapa los botones', fuera.join(', ') || 'no salió ninguna')
bien(!errores.length, 'sin errores', errores.join(' | '))
await b.close()
console.log(fallas ? `\n${fallas} fallas` : '\nTodo pasó.')
process.exit(fallas ? 1 : 0)
