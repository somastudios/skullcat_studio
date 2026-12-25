/* Hacerla más tuya, en el navegador: grabarle una palabra o un dibujo, por dónde va la textura, cómo gira y que baile.
   Uso: node pruebas/grabado.mjs [carpeta]     Con el sitio abierto en BASE, o en http://localhost:5173 */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = process.env.BASE || 'http://localhost:5173'
const fotos = process.argv[2]
if (fotos) mkdirSync(fotos, { recursive: true })
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errores = []
/** Con una lámpara ya dibujada y los controles abiertos en Grabado. `sin`: sin tarjeta de video. */
async function abre([width, height], { sin = false } = {}) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
  await c.addInitScript((sin) => {
    localStorage.setItem('sk-sin-apertura', '1')
    if (sin) HTMLCanvasElement.prototype.getContext = ((o) => function (t, ...a) { return /webgl/.test(t) ? null : o.call(this, t, ...a) })(HTMLCanvasElement.prototype.getContext)
  }, sin)
  const p = await c.newPage()
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_|WebGL/.test(m.text()) && errores.push(m.text().slice(0, 200)))
  await p.goto(BASE + '/?ejemplo')
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  await p.click('#pestanas a[href="#tuya"]')
  await p.waitForFunction(() => demo.app.aqui === 'tuya', null, { timeout: 15000 })
  // la de hoy, para no gastar tiempo dibujando: eso lo prueba pagina.mjs
  await p.evaluate(async () => {
    const [L, { cambiaMia }] = await Promise.all([import('/motor/index.js'), import('/src/pagina/app.js')]).catch(() => [])
    demo.app.dibujada = true
    cambiaMia(L.resuelve(L.PRIMERA))
    demo.app.escena?.pon(demo.app.mio, { ms: 0 })
    demo.app.escena?.imprime(1, { ya: true })
    demo.app.abreTaller()
  })
  await p.waitForSelector('#taller:not([hidden])')
  await p.click('#l-grabado')
  return p
}
const mio = (p) => p.evaluate(() => demo.app.mio)
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 12000 })

try {
  console.log('Una palabra')
  const p = await abre([390, 844])
  await p.click('[data-graba=palabra]')
  bien(await p.evaluate(() => document.activeElement.id === 'grabado'), 'al tocar «Una palabra» ya se puede escribir')
  await p.locator('#grabado').pressSequentially('Señor 😀Gato', { delay: 15 })
  await p.click('[data-signo="♥"]')
  await espera(p, () => demo.app.mio.grabado?.dice === 'SEÑOR GATO♥')
  bien(true, 'va saliendo mientras escribes, y lo que no se puede grabar ni se escribe')
  bien(/^Sobresale [\d.]+ mm/.test(await p.textContent('#graba-dice')), `dice cuánto sale: «${await p.textContent('#graba-dice')}»`)
  await p.waitForTimeout(900)
  if (fotos) await p.screenshot({ path: `${fotos}/palabra.png` })
  await p.locator('#g-veces').fill('9')
  bien(/caben \d alrededor|Quedó de/.test(await p.textContent('#graba-dice')), `si pides de más, lo dice: «${await p.textContent('#graba-dice')}»`)
  await p.locator('#g-veces').fill('1')
  const codigo = await p.evaluate(async () => (await import('/motor/index.js')).codifica(demo.app.mio))
  const L = await import('../motor/index.js')
  bien(L.descifra(codigo).grabado.dice === 'SEÑOR GATO♥', 'su liga lleva lo que dice')
  await p.reload()
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  bien((await mio(p)).grabado?.dice === 'SEÑOR GATO♥', 'si recargas, sigue ahí')
  await p.context().close()

  console.log('Un dibujo con el dedo')
  const q = await abre([390, 844])
  await q.click('[data-graba=dibujo]')
  const r = await q.locator('#garabato').boundingBox()
  const raya = async (P) => { await q.mouse.move(r.x + P[0][0], r.y + P[0][1]); await q.mouse.down(); for (const [x, y] of P) await q.mouse.move(r.x + x, r.y + y, { steps: 3 }); await q.mouse.up() }
  await raya([[80, 90], [120, 30], [160, 90], [80, 50], [160, 50], [80, 90]])
  await espera(q, () => demo.app.mio.grabado?.trazos?.length === 1)
  await raya([[200, 40], [240, 100]])
  await espera(q, () => demo.app.mio.grabado?.trazos?.length === 2)
  bien(true, 'cada trazo aparece en la lámpara')
  await q.waitForTimeout(700)
  if (fotos) await q.screenshot({ path: `${fotos}/dibujo.png` })
  await q.click('#garabato-quita')
  await espera(q, () => demo.app.mio.grabado?.trazos?.length === 1)
  await q.click('#garabato-limpia')
  await espera(q, () => demo.app.mio.grabado === null)
  bien(true, 'se puede quitar el último o empezar otra vez')
  await raya([[80, 90], [120, 30], [160, 90]])
  await espera(q, () => demo.app.mio.grabado)
  await q.evaluate(() => document.querySelector('[data-dado]').click())
  await espera(q, () => !demo.app.ocupada)
  await q.waitForTimeout(400)
  await q.evaluate(() => document.querySelector('[data-dado]').click())
  await q.waitForTimeout(1500)
  bien((await mio(q)).grabado?.trazos?.length === 1, 'una al azar conserva lo que le grabaste')
  await q.evaluate(() => (demo.app.abreTaller(), document.querySelector('#l-grabado').click(), document.querySelector('[data-graba=nada]').click()))
  await espera(q, () => demo.app.mio.grabado === null)
  bien(true, '«Nada» lo quita')

  console.log('Lo demás')
  await q.evaluate(() => document.querySelector('#l-textura').click())
  await q.click('[data-textura=escama]')
  await q.click('[data-zona=abajo]')
  await espera(q, () => demo.app.mio.textura === 'escama' && demo.app.mio.zona === 'abajo')
  bien(/^\d+$/.test(await q.textContent('#o-densidad')) && (await q.textContent('#que-densidad')) === 'Cuántas alrededor', 'escamas, y nada más abajo')
  await q.click('[data-textura=lisa]')
  bien(await q.locator('[data-si=zona]').isHidden(), 'lisa no pregunta por dónde va')
  await q.evaluate(() => document.querySelector('#l-arriba').click())
  await q.locator('#baila').fill('0') // a la que salió al azar le pudo tocar bailar
  bien(await q.locator('#bailes').isHidden(), 'si no baila, no pregunta cómo')
  await q.locator('#giro').fill('120')
  await q.click('[data-vuelta=vaiven]')
  await q.locator('#baila').fill('16')
  await q.click('[data-baile=lado]')
  await espera(q, () => demo.app.mio.vuelta === 'vaiven' && demo.app.mio.baila === 16 && demo.app.mio.seLadea)
  bien((await q.textContent('#o-baila')) === '1.6 cm a la derecha', 'gira y se regresa, y se ladea')
  await q.waitForTimeout(900)
  if (fotos) await q.screenshot({ path: `${fotos}/baila.png` })
  await q.context().close()

  console.log('Con teclado, sin tarjeta de video y en cualquier pantalla')
  const t = await abre([1440, 900])
  await t.focus('[data-graba=nada]')
  await t.keyboard.press('ArrowRight')
  bien(await t.evaluate(() => document.activeElement.dataset.graba === 'palabra' && document.activeElement.getAttribute('aria-checked') === 'true'), 'las flechas escogen sin llevarse el foco')
  await t.keyboard.press('Tab')
  await t.keyboard.type('Luna')
  await espera(t, () => demo.app.mio.grabado?.dice === 'LUNA')
  bien(true, 'con puro teclado también se graba')
  await t.context().close()
  const s = await abre([390, 844], { sin: true })
  await s.click('[data-graba=palabra]')
  await s.fill('#grabado', 'Sin 3D')
  await espera(s, () => demo.app.mio.grabado?.dice === 'SIN 3D')
  bien(true, 'sin tarjeta de video se graba y se dibuja a tinta')
  await s.context().close()
  for (const w of [320, 768]) {
    const m = await abre([w, 780])
    await m.click('[data-graba=dibujo]')
    await m.waitForTimeout(200)
    bien(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#panel').scrollWidth <= document.querySelector('#panel').clientWidth + 1 && [...document.querySelectorAll('#p-grabado button, #p-grabado input')].every((x) => !x.offsetParent || x.getBoundingClientRect().height >= 40)), `a ${w} px nada se sale y todo se puede tocar`)
    if (fotos) await m.screenshot({ path: `${fotos}/a${w}.png` })
    await m.context().close()
  }
  bien(!errores.length, `sin errores${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`)
} catch (e) {
  bien(false, e.message.split('\n').slice(0, 3).join(' '))
} finally {
  await b.close()
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
