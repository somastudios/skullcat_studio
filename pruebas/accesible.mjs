/* La página para quien no trae 3D, pidió menos movimiento, o navega con el teclado. Uso: node pruebas/accesible.mjs [carpeta] */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2]
if (carpeta) mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const foto = (p, n) => carpeta && p.screenshot({ path: `${carpeta}/${n}.png` })

async function sin3d() {
  const b = await chromium.launch({ args: ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  const fallas = []
  p.on('pageerror', (e) => fallas.push(e.message))
  await p.addInitScript(() => localStorage.setItem('sk-intro', '1'))
  await p.goto(BASE + '/?ejemplo')
  await p.waitForFunction(() => document.body.classList.contains('sin-3d'), null, { timeout: 15000 })
  await foto(p, 'sin3d-portada')
  await p.click('#pie-antes .sello')
  await p.waitForTimeout(700)
  await p.click('#l-textura')
  await p.click('[data-textura="gajo"]').catch(() => {})
  await foto(p, 'sin3d-taller')
  await p.click('#pedir')
  await p.waitForSelector('#pedido[open] form', { timeout: 8000 })
  await p.fill('#f-nombre', 'Sin Tres De')
  await p.fill('#f-telefono', '3410000088')
  await p.click('label:has-text("Efectivo")').catch(() => {})
  await p.click('#pedido button[type=submit]')
  await p.waitForSelector('.orden.hecha .folio', { timeout: 10000 })
  bien(true, 'sin 3D se puede diseñar y pedir: ' + (await p.textContent('.orden.hecha .folio')))
  bien(!fallas.length, 'y nada truena' + (fallas.length ? ': ' + fallas[0] : ''))
  await b.close()
}
async function quieto() {
  const b = await chromium.launch({ args: GL })
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const p = await c.newPage()
  await p.goto(BASE + '/?ejemplo')
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  bien(!(await p.evaluate(() => document.documentElement.classList.contains('intro'))), 'con menos movimiento no sale la película')
  // con el teclado: saltar al contenido, llegar al taller, mover un control y abrir el pedido
  await p.keyboard.press('Tab')
  bien((await p.evaluate(() => document.activeElement.className)) === 'salta', 'lo primero que se alcanza es «Ir al contenido»')
  const visto = await p.evaluate(() => { const c = document.activeElement.getBoundingClientRect(); return c.top >= 0 && c.height > 20 })
  bien(visto, 'y se ve')
  await p.focus('#l-linea')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('ArrowRight')
  bien((await p.evaluate(() => document.activeElement.id)) === 'l-textura' && (await p.evaluate(() => document.querySelector('#l-textura').getAttribute('aria-selected'))) === 'true', 'las lengüetas se mueven con las flechas')
  const antes = await p.evaluate(() => demo.app.mio?.densidad ?? null)
  await p.focus('#densidad')
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight')
  bien((await p.evaluate(() => demo.app.mio?.densidad)) !== antes, 'los controles también')
  await p.focus('#pedir')
  await p.keyboard.press('Enter')
  await p.waitForSelector('#pedido[open] form')
  bien(await p.evaluate(() => document.querySelector('#pedido').contains(document.activeElement)), 'el pedido se abre y se lleva el foco')
  let salio = false
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press('Tab')
    if (!(await p.evaluate(() => document.querySelector('#pedido').contains(document.activeElement) || document.activeElement === document.body))) salio = true
  }
  bien(!salio, 'y no se escapa mientras está abierto')
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => !document.querySelector('#pedido').open)
  bien((await p.evaluate(() => document.activeElement.id)) === 'pedir', 'Escape lo cierra y regresa a donde estabas')
  const sinNombre = await p.evaluate(() => [...document.querySelectorAll('button, a[href], input, select, textarea')].filter((e) => e.checkVisibility() && !(e.textContent.trim() || e.ariaLabel || e.getAttribute('aria-labelledby') || e.labels?.length || e.title || e.querySelector('img[alt]:not([alt=""])'))).map((e) => e.outerHTML.slice(0, 80)))
  bien(!sinNombre.length, 'todo lo que se toca tiene nombre' + (sinNombre.length ? ': ' + sinNombre.slice(0, 3).join(' ') : ''))
  await b.close()
}
await Promise.all([sin3d().catch((e) => bien(false, 'sin 3D: ' + e.message.split('\n')[0])), quieto().catch((e) => bien(false, 'teclado: ' + e.message.split('\n')[0]))])
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
