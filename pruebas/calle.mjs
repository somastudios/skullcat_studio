/* Lo que pasa en la calle: el celular sin 3D, el que gira la pantalla, el que contesta un mensaje y regresa, el que detiene la página con el
   dedo, el que se quiere saltar la apertura cuando una imagen no llega, y el que no usa ratón. Cada caso ya se descompuso una vez.
   Uso: node pruebas/calle.mjs     Necesita el servidor de desarrollo corriendo. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const fallas = []
async function abre(ruta, [width, height] = [390, 844], { conApertura = false, antes } = {}) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 })
  if (!conApertura) await c.addInitScript(() => localStorage.setItem('sk-intro', '1'))
  const p = await c.newPage()
  p.on('pageerror', (e) => fallas.push(`${ruta}: ${e.message}`))
  await antes?.(c, p)
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  if (!conApertura) {
    await p.waitForFunction(() => !document.querySelector('#nota-demo').hidden) // ya llegaron los datos de la tienda
    await p.evaluate(async () => (await demo.app.escena?.texturas, await demo.app.escena?.compila(), await document.fonts.ready))
  }
  return p
}
const cierra = (p) => p.context().close()
const aqui = (p) => p.evaluate(() => demo.app.aqui)

// ── La primera visita ──
async function sinTarjeta() {
  const p = await abre('/?sin3d&ejemplo', undefined, { conApertura: true, antes: (c) => c.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })) })
  await espera(1800)
  bien(await p.evaluate(() => !document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#intro')), 'sin 3D, la apertura se quita sola y se ve la página')
  await cierra(p)
}
async function saltarColgada() {
  const p = await abre('/?ejemplo', undefined, { conApertura: true, antes: (c) => c.route(/arrugas\.webp/, () => {}) }) // esa imagen nunca llega
  await espera(500)
  await p.locator('#intro').click({ position: { x: 200, y: 400 }, timeout: 3000 }).catch(() => {})
  await espera(1700)
  bien(await p.evaluate(() => document.querySelector('#intro').hidden && getComputedStyle(document.body).overflowY !== 'hidden'), '«Saltar» responde aunque una imagen no llegue nunca')
  await cierra(p)
}

// ── Con el dedo ──
async function dedo() {
  const p = await abre('/?quieto&ejemplo')
  const r = await p.evaluate(async () => {
    const hoy = demo.app.modelos.at(-1).id
    demo.irA(hoy, { ya: true })
    await new Promise((q) => setTimeout(q, 200))
    const y0 = scrollY
    const tapados = []
    let vistas = 0
    for (let d = -200; d < innerHeight * 0.7; d += 20) {
      scrollTo({ top: y0 + d, behavior: 'instant' })
      await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q)))
      if (demo.app.aqui !== hoy) continue
      vistas++
      for (const x of document.querySelectorAll(`#${hoy} .fila button, .repisa a`)) {
        const c = x.getBoundingClientRect()
        if (document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)?.matches('.hueco')) { tapados.push(d); break }
      }
    }
    return { vistas, tapados }
  })
  bien(r.vistas > 5 && !r.tapados.length, `los botones de «La de hoy» responden mientras se ven (${r.tapados.length} de ${r.vistas} posiciones tapadas)`)

  await p.evaluate(() => demo.irA('mod-02', { ya: true }))
  await espera(300)
  const q = await p.evaluate(() => { const e = demo.app.escena; const m = e.medidas; const [x, y] = e.proyecta(0, m.alto * 50); return { x, y, orilla: e.proyecta(-m.radio * 100, m.alto * 50)[0] } })
  const apagada = () => p.evaluate(() => demo.app.apagado)
  await p.touchscreen.tap(Math.max(4, (q.orilla - 9) / 2), q.y)
  bien(!(await apagada()), 'un toque en la pared no apaga la lámpara')
  await p.touchscreen.tap(q.x, 100)
  bien(!(await apagada()), 'ni uno arriba de ella')
  await p.evaluate(() => new Promise((ya) => (scrollBy(0, 12), requestAnimationFrame(() => requestAnimationFrame(ya)))))
  await p.touchscreen.tap(q.x, q.y)
  bien(!(await apagada()), 'ni el que detiene la página cuando va bajando')
  await espera(300)
  await p.touchscreen.tap(q.x, q.y)
  bien(await apagada(), 'uno en la lámpara sí la apaga')
  await espera(120)
  await p.touchscreen.tap(q.x, q.y)
  bien(!(await apagada()), 'y otro la prende')
  await cierra(p)
}

// ── Girar el celular y volver de otra cosa ──
async function gira() {
  const p = await abre('/?quieto&ejemplo')
  for (const id of ['mod-01', 'mod-03', 'taller']) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await espera(250)
    await p.setViewportSize({ width: 844, height: 390 })
    await espera(350)
    const acostado = await aqui(p)
    await p.setViewportSize({ width: 390, height: 844 })
    await espera(350)
    bien(acostado === id && (await aqui(p)) === id, `al girar el celular te quedas en ${id} (acostado ${acostado}, parado ${await aqui(p)})`)
  }
  // a media animación: se vuelve a medir cuando acaba
  await p.evaluate(() => (demo.irA('portada', { ya: true }), (demo.app.ocupada = true)))
  await espera(150)
  await p.setViewportSize({ width: 844, height: 390 })
  await espera(250)
  const dif = await p.evaluate(async () => { demo.app.ocupada = false; demo.repon({ ya: true }); await new Promise((q) => setTimeout(q, 200)); const c = document.querySelector('#zona').getBoundingClientRect(); return Math.round(Math.abs(c.left + c.width / 2 - demo.app.escena.proyecta(0, 0)[0])) })
  bien(dif <= 3, `si giras a media animación, el papel para dibujar queda en su lugar (corrido ${dif} px)`)
  // con algo encima de toda la página, como «Ponla en tu cuarto»
  await p.evaluate(() => (demo.irA('taller', { ya: true }), new Promise((q) => setTimeout(() => (demo.app.modo = 'cuarto', q()), 200))))
  await p.setViewportSize({ width: 390, height: 844 })
  await espera(300)
  await p.evaluate(() => (demo.app.modo = 'normal', demo.repon({ ya: true })))
  await espera(200)
  bien((await aqui(p)) === 'taller', `si giras viendo la lámpara en tu cuarto, al salir sigues en el taller (${await aqui(p)})`)
  await cierra(p)
}
async function regresa() {
  const p = await abre('/?quieto&ejemplo', [1280, 800])
  const r = await p.evaluate(async () => {
    const pausa = (ms) => new Promise((q) => setTimeout(q, ms))
    demo.irA('mod-01', { ya: true })
    await pausa(200)
    const x = document.querySelector('#mod-01 .fila button')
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
  bien(r.despues === 'mod-01', 'y llegar con el teclado a un botón de otra lámpara sí la trae')
  await cierra(p)
}

// ── Sin ratón ──
async function teclado() {
  const p = await abre('/?quieto&ejemplo', [1440, 900])
  const todas = await p.evaluate(() => [...demo.app.modelos.map((m) => m.id), 'taller'])
  const van = []
  for (let i = 0; i < todas.length; i++) {
    await p.keyboard.press(i % 2 ? 'Space' : 'PageDown')
    await espera(180)
    van.push(await aqui(p))
  }
  bien(van.join() === todas.join(), `con AvPág y la barra se ven todas (${van.join(', ')})`)
  for (let i = 0; i < todas.length; i++) {
    await p.keyboard.press(i % 2 ? 'Shift+Space' : 'PageUp')
    await espera(150)
  }
  bien((await aqui(p)) === 'portada', 'y con RePág se regresa hasta arriba')
  await p.focus('#pie-antes .liga')
  await p.keyboard.press('Tab')
  await espera(900)
  bien(await p.evaluate(() => document.activeElement.matches('.repisa a') && demo.app.aqui === demo.app.modelos[0].id && +getComputedStyle(document.querySelector('#modelos')).opacity === 1), 'con el tabulador, la repisa se ve cuando llegas a ella')
  await p.focus('#apagador')
  await p.keyboard.press('Space')
  bien(await p.evaluate(() => demo.app.apagado), 'la barra sobre un botón lo aprieta, no baja la página')
  await cierra(p)
}

// ── En vivo, a su paso ──
async function enVivo() {
  const p = await abre('/?ejemplo')
  const r = await p.evaluate(async () => {
    const e = demo.app.escena
    const cuadro = () => new Promise((q) => requestAnimationFrame(q))
    const pausa = (ms) => new Promise((q) => setTimeout(q, ms))
    demo.irA('mod-02')
    await pausa(3500)
    const llena = Math.round(e.ancho * e.calidad.dpr)
    const chica = Math.round(e.ancho * e.calidad.dpr * e.calidad.escala)
    let grandes = 0
    for (let i = 0; i < 14; i++) {
      e.gira(0.02)
      await cuadro()
      await cuadro()
      if (e.U.uPantalla.value.x > chica * 1.05) grandes++
    }
    // la onda: el día se va poco a poco también para la foto de «Ponla en tu cuarto»
    e.luz(false)
    const dias = []
    for (let i = 0; i < 40 && e.onda < 1; i++) (dias.push(e.dia), await cuadro())
    await pausa(1500)
    // de regreso a la portada la que estaba se vuelve la primera, no se cambia de golpe
    demo.irA('portada')
    const brinca = e.PU.uPaso.value >= 1
    await pausa(2500)
    // «Dibujar otra» desde el taller: derechito, sin pasar por las demás
    demo.app.dibujada = true
    demo.irA('taller')
    await pausa(2500)
    const paradas = []
    ;(demo.app.avisos.llega ||= []).push((id) => paradas.push(id))
    document.querySelector('#redibuja').click()
    await pausa(2600)
    return { escala: e.calidad.escala, grandes, llena, chica, dias: dias.length, medio: dias.filter((d) => d > 0.03 && d < 0.97).length, brinca, paradas, y: Math.round(scrollY) }
  })
  bien(r.escala < 1 && !r.grandes, `girarla con el dedo se pinta a la resolución del momento (${r.grandes} de 14 cuadros a toda resolución, va al ${Math.round(r.escala * 100)} %)`)
  bien(r.medio > 1, `la foto del cuarto se aclara poco a poco (${r.medio} cuadros a medio camino)`)
  bien(!r.brinca, 'al regresar a la portada la lámpara cambia de forma, no de golpe')
  bien(r.paradas.join() === 'portada' && r.y < 5, `«Dibujar otra» sube derecho (${r.paradas.join(', ')})`)
  await cierra(p)
}

const solo = process.argv[2]
const casos = { sinTarjeta, saltarColgada, dedo, gira, regresa, teclado, enVivo }
for (const [n, f] of Object.entries(casos)) if (!solo || solo === n) await f().catch((e) => bien(false, `${n}: ${e.message.split('\n')[0]}`))
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
