/* Todas las pantallas del panel en una hoja. Uso: node herramientas/recorre-panel.mjs <carpeta> <ancho>x<alto> [pantallas separadas por coma] */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [carpeta, medida = '1440x900', solo = ''] = process.argv.slice(2)
const [width, height] = medida.split('x').map(Number)
mkdirSync(carpeta, { recursive: true })
const RUTAS = solo ? solo.split(',') : ['hoy', 'pedidos', 'cola', 'filamento', 'lamparas', 'clientes', 'dinero', 'gato', 'contenido', 'cobros', 'ajustes', 'ajustes/envio', 'ajustes/negocio', 'ajustes/textos', 'ajustes/mensajes', 'ajustes/costos', 'ajustes/impresora', 'ajustes/equipo', 'ajustes/avisos', 'venta']
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
const quejas = new Set()
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|React DevTools/.test(m.text()) && quejas.add(m.text().slice(0, 300)))
p.on('pageerror', (e) => quejas.add('ERROR ' + e.message.slice(0, 300)))
const base = (process.env.BASE || 'http://localhost:5173') + '/panel/?ejemplo'
await p.goto(base + '#/hoy')
await p.waitForSelector('main h1', { timeout: 15000 }).catch(() => (console.log('No abrió.', [...quejas].join('\n')), process.exit(1)))
for (const r of RUTAS) {
  await p.evaluate((h) => (location.hash = '/' + h), r)
  await p.waitForTimeout(r === 'hoy' || r === 'contenido' || r.includes('/') ? 2600 : 900)
  const ancho = await p.evaluate(() => document.documentElement.scrollWidth)
  if (ancho > width) quejas.add(`${r}: se sale a ${ancho} px`)
  const chicos = await p.evaluate(() => [...document.querySelectorAll('main button, main a, main select, dialog[open] button')].filter((e) => { const c = e.getBoundingClientRect(); return c.width && (c.height < 43 || c.width < 40) && !e.closest('p, li, small') }).map((e) => `${(e.textContent || e.getAttribute('aria-label') || e.className).slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`).slice(0, 5))
  if (chicos.length) quejas.add(`${r}: chicos para el dedo: ${chicos.join(', ')}`)
  await p.screenshot({ path: `${carpeta}/${r.replace(/\W/g, '-')}.png` })
}
await b.close()
console.log(quejas.size ? [...quejas].join('\n') : 'Sin quejas.')
