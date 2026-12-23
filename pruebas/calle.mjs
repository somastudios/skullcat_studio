/* Lo que pasa en la calle: el celular sin tarjeta de video, el que no puede leer las cintas, el que gira la pantalla, el que contesta un
   mensaje y regresa, el que detiene la página con el dedo, el que se quiere saltar la apertura cuando no llega, y el que no usa ratón.
   Uso: node pruebas/calle.mjs [un caso]     Necesita el servidor de desarrollo corriendo. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const fallas = []
async function abre(ruta, [width, height] = [390, 844], { conApertura = false, antes, listo = true } = {}) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 })
  if (!conApertura) await c.addInitScript(() => localStorage.setItem('sk-cuaderno', '1'))
  const p = await c.newPage()
  p.on('pageerror', (e) => fallas.push(`${ruta}: ${e.message}`))
  await antes?.(c, p)
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  if (listo) await p.waitForFunction(() => !document.querySelector('#nota-demo').hidden && (!demo.app.cuaderno || demo.app.cuaderno.lista), null, { timeout: 30000 })
  return p
}
const cierra = (p) => p.context().close()
const aqui = (p) => p.evaluate(() => demo.app.aqui)
const pos = (p) => p.evaluate(() => demo.app.cuaderno.pos)
const quieta = (p, n) => p.waitForFunction((n) => Math.abs(demo.app.cuaderno.pos - n) < 0.004, n, { timeout: 15000 }).then(() => true, () => false)

// ── La primera visita ──
async function sinTarjeta() {
  const p = await abre('/?sin3d&ejemplo', undefined, { conApertura: true })
  await espera(700)
  bien(await p.evaluate(() => !document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#intro') && document.querySelectorAll('.fija img').length >= 7), 'sin tarjeta de video no hay apertura y cada hoja es su foto')
  await cierra(p)
}
async function saltarColgada() {
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura\..*mp4/, () => {}) }) // la película nunca llega
  await espera(500)
  await p.locator('#saltar').click({ timeout: 3000 }).catch(() => {})
  await espera(900)
  bien(await p.evaluate(() => document.querySelector('#intro').hidden && getComputedStyle(document.body).overflowY !== 'hidden'), '«Saltar» responde aunque la película no llegue nunca')
  await cierra(p)
  const q = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura\..*mp4/, () => {}) })
  bien(await q.waitForFunction(() => document.querySelector('#intro').hidden && document.documentElement.classList.contains('hay-cuaderno'), null, { timeout: 9000 }).then(() => true, () => false), 'y si nadie toca nada, a los pocos segundos se entra solo')
  await cierra(q)
}
async function sinLector() {
  // Safari de antes de iOS 16.4: no puede leer las cintas cuadro por cuadro
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.addInitScript(() => { delete window.VideoDecoder }) })
  await p.evaluate(() => demo.irA('mod-01'))
  bien(await quieta(p, 1), 'quien no puede leer las cintas también voltea las hojas')
  await p.waitForFunction(() => /1/.test(demo.app.cuaderno.cuentas.tiras), null, { timeout: 15000 }).catch(() => {})
  const c = await p.evaluate(() => demo.app.cuaderno.cuentas)
  bien(/1/.test(c.tiras) && !c.rollos.some((r) => / [1-9]\d*\//.test(r)), `con las tiras chiquitas en lugar de las cintas (${c.tiras})`)
  await cierra(p)
}

// ── Con el dedo ──
async function dedo() {
  const p = await abre('/?ejemplo')
  await p.evaluate(() => demo.irA('mod-02', { ya: true }))
  await quieta(p, 2)
  const q = await p.evaluate(() => { const m = demo.L.medidas(demo.app.modelos[1].diseno); const [x, y] = demo.proyecta(0, 140); return { x, y, orilla: demo.proyecta(-m.ancho / 2, 140)[0] } })
  const apagada = () => p.evaluate(() => !demo.app.cuaderno.prendida(2))
  await p.touchscreen.tap(Math.max(4, q.orilla / 2 - 12), q.y)
  bien(!(await apagada()), 'un toque en la pared no apaga la lámpara')
  await p.touchscreen.tap(q.x, 110)
  bien(!(await apagada()), 'ni uno arriba de ella')
  await p.touchscreen.tap(q.x, q.y)
  bien(await apagada(), 'uno en la lámpara sí')
  await espera(120)
  await p.touchscreen.tap(q.x, q.y)
  bien(!(await apagada()), 'y otro la prende')
  // el dedo puesto no deja que la hoja se acabe de voltear sola; al soltarlo, sí
  const P = await p.evaluate(() => document.querySelector('.paso').getBoundingClientRect().height)
  await p.evaluate((P) => (dispatchEvent(new Event('touchstart')), scrollBy({ top: P * 0.42, behavior: 'instant' })), P)
  await espera(900)
  const media = await pos(p)
  bien(media > 2.3 && media < 2.5, `con el dedo puesto la hoja se queda donde la traes (${media.toFixed(2)})`)
  await p.evaluate(() => dispatchEvent(Object.assign(new Event('touchend'), { touches: [] })))
  bien(await quieta(p, 3), `y al soltarla se acaba de voltear (${(await pos(p)).toFixed(2)})`)
  bien((await aqui(p)) === 'mod-03', 'con el nombre de la que quedó')
  await cierra(p)
}

// ── Girar el celular y volver de otra cosa ──
async function gira() {
  const p = await abre('/?quieto&ejemplo')
  for (const id of ['mod-01', 'mod-03', 'tuya']) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await espera(250)
    await p.setViewportSize({ width: 844, height: 390 })
    await espera(400)
    const acostado = [await aqui(p), await p.evaluate(() => demo.app.cuaderno.lado)]
    await p.setViewportSize({ width: 390, height: 844 })
    await espera(400)
    const parado = [await aqui(p), await p.evaluate(() => demo.app.cuaderno.lado)]
    bien(acostado.join() === id + ',ancha' && parado.join() === id + ',alta', `al girar el celular te quedas en ${id} y cambia de foto (${acostado.join(' ')}, ${parado.join(' ')})`)
  }
  const dif = await p.evaluate(() => { const [x, y] = demo.proyecta(0, 0); const c = document.querySelector('#zona').getBoundingClientRect(); return [Math.abs(c.left + c.width / 2 - x), y, c.top, c.bottom].map(Math.round) })
  bien(dif[0] < 2 && dif[2] < dif[1] - 200 && dif[3] > dif[1] - 40, `y el papel para dibujar queda sobre su foco (corrido ${dif[0]} px, de ${dif[2]} a ${dif[3]}, el foco en ${dif[1]})`)
  await cierra(p)
}
async function regresa() {
  const p = await abre('/?quieto&ejemplo', [1280, 800])
  const r = await p.evaluate(async () => {
    const pausa = (ms) => new Promise((q) => setTimeout(q, ms))
    demo.irA('mod-01', { ya: true })
    await pausa(200)
    const x = document.querySelector('#mod-01 [data-compra]')
    x.focus({ preventScroll: true })
    demo.irA('mod-04', { ya: true })
    await pausa(200)
    // lo que manda el navegador al irse a otra ventana y volver
    dispatchEvent(new Event('blur'))
    await pausa(50)
    dispatchEvent(new Event('focus'))
    x.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await pausa(200)
    const vuelta = demo.app.aqui
    x.blur()
    x.focus({ preventScroll: true })
    await pausa(200)
    return { vuelta, despues: demo.app.aqui }
  })
  bien(r.vuelta === 'mod-04', `al volver a la pestaña sigues donde estabas (${r.vuelta})`)
  bien(r.despues === 'mod-01', 'y llegar con el teclado a un botón de otra hoja sí la trae')
  await cierra(p)
}

// ── Sin ratón ──
async function teclado() {
  const p = await abre('/?quieto&ejemplo', [1440, 900])
  const todas = await p.evaluate(() => [...demo.app.modelos.map((m) => m.id), 'tuya', 'caja'])
  const van = []
  for (let i = 0; i < todas.length; i++) {
    await p.keyboard.press(['PageDown', 'Space', 'ArrowRight'][i % 3])
    await espera(180)
    van.push(await aqui(p))
  }
  bien(van.join() === todas.join(), `con AvPág, la barra y las flechas se ven todas (${van.join(', ')})`)
  for (let i = 0; i < todas.length; i++) {
    await p.keyboard.press(['PageUp', 'Shift+Space', 'ArrowLeft'][i % 3])
    await espera(150)
  }
  bien((await aqui(p)) === 'portada', 'y se regresa hasta la portada')
  await p.focus('#portada .raya')
  await p.keyboard.press('Tab')
  await espera(900)
  const f = await p.evaluate(() => ({ en: document.activeElement.closest('.ficha')?.id, aqui: demo.app.aqui, se: +getComputedStyle(document.querySelector('.ficha.va') || document.body).opacity }))
  bien(f.en === 'mod-01' && f.aqui === 'mod-01' && f.se === 1, `con el tabulador, de la portada sigue la primera lámpara y su hoja se abre (${f.en}, ${f.aqui})`)
  await p.focus('#foco')
  await p.keyboard.press('Space')
  bien(await p.evaluate(() => demo.app.apagado), 'la barra sobre un botón lo aprieta, no voltea la hoja')
  await cierra(p)
}

// ── Lo que no puede faltar cuando se cae algo ──
async function sinFotos() {
  // las cintas y las tiras no llegan: una foto se vuelve la otra y se compra igual
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.route(/(\.mp4|\.tira\.webp)$/, (r) => r.abort()) })
  await p.evaluate(() => demo.irA('mod-01'))
  bien(await quieta(p, 1), 'si las cintas no llegan, las hojas se funden una en la otra')
  let pedidas = 0
  p.on('request', (r) => /\.mp4$/.test(r.url()) && pedidas++)
  await espera(5000)
  bien(pedidas < 21, `y se vuelven a pedir con calma (${pedidas} en 5 segundos, son diez)`)
  await p.click('#mod-01 [data-compra]')
  bien(await p.waitForSelector('#pedido[open] form', { timeout: 8000 }).then(() => true, () => false), 'y la hoja de pedido abre')
  await cierra(p)
}
async function pierdeTarjeta() {
  const p = await abre('/?ejemplo')
  const r = await p.evaluate(async () => {
    const e = document.querySelector('#cuaderno').getContext('webgl2').getExtension('WEBGL_lose_context')
    e.loseContext()
    await new Promise((q) => setTimeout(q, 300))
    e.restoreContext()
    await new Promise((q) => setTimeout(q, 2500))
    return demo.app.cuaderno.lista
  })
  bien(r, 'si el celular le quita la tarjeta de video a la página, el cuaderno se vuelve a armar solo')
  await cierra(p)
}

const solo = process.argv[2]
const casos = { sinTarjeta, saltarColgada, sinLector, dedo, gira, regresa, teclado, sinFotos, pierdeTarjeta }
for (const [n, f] of Object.entries(casos)) if (!solo || solo === n) await f().catch((e) => bien(false, `${n}: ${e.message.split('\n')[0]}`))
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
