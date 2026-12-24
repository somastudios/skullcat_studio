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
async function sinMedida() {
  // un servidor que no dice cuánto mide el archivo: la apertura empieza con lo que va llegando
  const { createServer } = await import('node:http')
  const { readFile } = await import('node:fs/promises')
  const s = createServer(async (q, r) => {
    const de = await readFile(new URL('../public' + new URL(q.url, 'http://x').pathname, import.meta.url))
    r.writeHead(200, { 'content-type': 'video/mp4', 'access-control-allow-origin': '*' })
    for (let i = 0; i < de.length && !r.destroyed; i += 60000) (r.write(de.subarray(i, i + 60000)), await espera(400))
    r.end()
  }).listen(0)
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura\..*mp4/, (r) => r.fulfill({ status: 302, headers: { location: `http://localhost:${s.address().port}${new URL(r.request().url()).pathname}` } })) })
  bien(await p.waitForFunction(() => document.documentElement.classList.contains('intro-corre'), null, { timeout: 3400 }).then(() => true, () => false), 'la apertura empieza aunque nadie diga cuánto pesa')
  await cierra(p)
  s.close()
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

// ── Apagar la lámpara: amanece y se ve de qué color es su plástico ──
/** El color de en medio de un pedazo de la hoja, de 0 a 1. */
const colorEn = (p, x0, y0, x1, y1) => p.evaluate(([x0, y0, x1, y1]) => {
  const c = document.querySelector('#cuaderno')
  const g = c.getContext('webgl2')
  const k = c.width / c.clientWidth
  const s = demo.app.cuaderno.sitio
  demo.app.cuaderno.ya()
  const [w, h] = [Math.round(s.w * k * (x1 - x0)), Math.round(s.h * k * (y1 - y0))]
  const a = new Uint8Array(w * h * 4)
  g.readPixels(Math.round((s.x + s.w * x0) * k), Math.round(c.height - (s.y + s.h * y1) * k), w, h, g.RGBA, g.UNSIGNED_BYTE, a)
  return [0, 1, 2].map((j) => {
    const v = []
    for (let i = j; i < a.length; i += 4) v.push(a[i])
    return v.sort((q, r) => q - r)[v.length >> 1]
  })
}, [x0, y0, x1, y1])
const deHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const muestra = (p, id) => p.evaluate((id) => demo.app.tienda.colores.find((c) => c.id === id).plastico, id).then(deHex)
const lejos = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const yaEsDeDia = (p) => p.waitForFunction(() => demo.app.deDia && demo.app.cuaderno.cuentas.dia?.sol === 1 && !demo.app.cuaderno.cuentas.dia.imprime, null, { timeout: 40000 }).then(() => true, () => false)
async function amanecer() {
  const p = await abre('/?ejemplo')
  await p.evaluate(() => demo.irA('mod-01', { ya: true }))
  await quieta(p, 1)
  await espera(600)
  const noche = await colorEn(p, 0.12, 0.14, 0.4, 0.24)
  bien(await p.waitForFunction(() => demo.app.cuaderno.cuentas.rollos.some((r) => /^faro\.dia (\d+)\/\1$/.test(r)), null, { timeout: 30000 }).then(() => true, () => false), 'el día se baja solo mientras ves la hoja')
  await p.locator('#foco').click()
  bien(await yaEsDeDia(p), 'al tocar la lámpara se apaga y amanece')
  const papel = await colorEn(p, 0.12, 0.14, 0.4, 0.24)
  bien(Math.min(...papel) > 150 && papel[0] > noche[0] + 60, `el sol le pega al papel (${noche} → ${papel})`)
  let q = await colorEn(p, 0.44, 0.46, 0.56, 0.57)
  bien(lejos(q, await muestra(p, 'rosa')) < 34, `y la lámpara queda del color de su plástico (${q} contra ${await muestra(p, 'rosa')})`)
  await p.locator('#mod-01 [data-color="azul"]').click()
  await yaEsDeDia(p)
  q = await colorEn(p, 0.44, 0.46, 0.56, 0.57)
  bien(lejos(q, await muestra(p, 'azul')) < 34, `de día también se le cambia el color (${q} contra ${await muestra(p, 'azul')})`)
  await p.evaluate(() => demo.irA('mod-02'))
  await quieta(p, 2)
  bien(await p.waitForFunction(() => !demo.app.deDia && !demo.app.apagado && !demo.app.cuaderno.cuentas.dia, null, { timeout: 8000 }).then(() => true, () => false), 'al pasar a otra hoja se hace de noche y su lámpara está prendida')
  await p.evaluate(() => demo.irA('mod-01'))
  await quieta(p, 1)
  bien(await p.evaluate(() => demo.app.cuaderno.prendida(1) && document.querySelector('#foco').getAttribute('aria-pressed') === 'true'), 'y al volver, la que dejaste apagada ya está prendida')
  await cierra(p)
}
async function sinAmanecer() {
  // el día no llega: se queda la luna, y la lámpara se puede volver a prender
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.route(/\.dia\./, (r) => r.abort()) })
  await p.evaluate(() => demo.irA('mod-04', { ya: true }))
  await quieta(p, 4)
  await p.locator('#foco').click()
  await espera(1500)
  bien(await p.evaluate(() => !demo.app.deDia && demo.app.apagado && !demo.app.cuaderno.prendida(4)), 'si el día no llega, apagada se queda con la luna')
  await p.locator('#foco').click()
  await espera(900)
  bien(await p.evaluate(() => demo.app.cuaderno.prendida(4) && !demo.app.apagado), 'y se vuelve a prender')
  await cierra(p)
}
async function amanecerQuieto() {
  const p = await abre('/?ejemplo', undefined, { antes: (c, p) => p.emulateMedia({ reducedMotion: 'reduce' }) })
  await p.evaluate(() => demo.irA('mod-05', { ya: true }))
  await quieta(p, 5)
  await p.locator('#foco').click()
  bien(await yaEsDeDia(p), 'con «reducir movimiento» el día aparece sin que nada camine')
  bien(!(await p.evaluate(() => demo.app.cuaderno.cuentas.rollos.some((r) => r.includes('.dia')))), 'y no se baja una animación que nadie va a ver')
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


// ── Lo que encontró una revisión del código con ojos frescos. Cada caso dejaba a alguien trabado ──
const REGALO = async (p) => '/?' + new URLSearchParams({ ejemplo: '', d: await p.evaluate(() => demo.L.codifica(demo.L.inventa(28))), n: 'Trompo', p: 'Ana', m: 'Para que ya no leas a oscuras.' })
async function regaloSinMotor() {
  const p = await abre('/?ejemplo')
  const liga = await REGALO(p)
  await p.route(/src\/escena\/index\.js/, (r) => r.abort())
  await p.goto(BASE + liga)
  const abrio = await p.waitForSelector('#hacer-mia', { timeout: 20000 }).then(() => true, () => false)
  bien(abrio && (await p.evaluate(() => getComputedStyle(document.body).overflowY !== 'hidden' && document.querySelector('#t-tuya').textContent.includes('oscuras'))), 'un regalo abre aunque el motor 3D no llegue: se lee el recado y se puede bajar')
  const tinta = await p.evaluate(() => { const c = document.querySelector('#tinta'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 60) n++; return n })
  bien(tinta > 60, 'y la lámpara sale dibujada a tinta')
  await cierra(p)
  const q = await abre('/?sin3d&ejemplo')
  await q.goto(BASE + (await REGALO(q)) + '&sin3d')
  bien(await q.waitForSelector('#hacer-mia', { timeout: 20000 }).then(() => true, () => false), 'y sin tarjeta de video también')
  await cierra(q)
}
async function girarAMedias() {
  // apagado, un regalo no se prende solo por girar
  const p = await abre('/?ejemplo')
  await p.goto(BASE + (await REGALO(p)))
  await p.waitForFunction(() => window.listo && demo.app.alJalar, null, { timeout: 40000 })
  await p.setViewportSize({ width: 844, height: 390 })
  await espera(900)
  await p.setViewportSize({ width: 390, height: 844 })
  await espera(900)
  bien(await p.evaluate(() => demo.app.apagado && !demo.app.cuaderno.prendida(6) && demo.app.modo === 'regalo'), 'girar el celular no prende el regalo antes de tiempo')
  await cierra(p)
  // el pueblo, después de girar
  const q = await abre('/?ejemplo')
  await q.evaluate(() => demo.irA('tuya', { ya: true }))
  await espera(500)
  await q.click('#tuya [data-dado]')
  await q.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
  await q.click('#ajusta')
  await espera(700)
  await q.setViewportSize({ width: 844, height: 390 })
  await espera(700)
  await q.setViewportSize({ width: 390, height: 844 })
  await espera(700)
  await q.click('#cierra-taller')
  await espera(900)
  const r = await q.evaluate(() => ({ arriba: parseFloat(document.documentElement.style.getPropertyValue('--hoja-arriba')), hoja: demo.app.cuaderno.base.y + demo.app.cuaderno.base.h * 0.105, pueblo: demo.app.cuaderno.cuentas.rollos.some((x) => /^pueblo [1-9]/.test(x)), vivo: document.documentElement.classList.contains('en-vivo') }))
  bien(Math.abs(r.arriba - r.hoja) < 2, `girar con los controles abiertos no mueve las pestañas de su hoja (${r.arriba}, ${r.hoja.toFixed(0)})`)
  bien(r.pueblo && r.vivo, 'y el pueblo y la lámpara siguen ahí')
  // tu celular de lámpara
  await q.click('#ajusta')
  await espera(600)
  await q.evaluate(() => document.querySelector('#de-buro').click())
  await espera(900)
  bien(await q.evaluate(() => getComputedStyle(document.querySelector('#escena')).opacity === '1' && demo.app.cuaderno.oculta), 'con «Usar mi celular de lámpara» se ve la lámpara, no la hoja')
  await q.evaluate(() => document.querySelector('#buro').click())
  await espera(700)
  bien(await q.evaluate(() => !demo.app.cuaderno.oculta && demo.app.modo === 'normal'), 'y al tocar regresa el cuaderno')
  await cierra(q)
}
async function apagadas() {
  const p = await abre('/?ejemplo')
  await p.evaluate(() => demo.irA('mod-01', { ya: true }))
  await espera(400)
  await p.evaluate(() => document.querySelector('#foco').click())
  await espera(500)
  await p.evaluate(() => demo.irA('mod-02', { ya: true }))
  await espera(300)
  await p.evaluate(() => demo.irA('mod-01', { ya: true }))
  await espera(300)
  bien(await p.evaluate(() => demo.app.cuaderno.prendida(1) && document.querySelector('#foco').textContent.includes('Apagar')), 'la que dejaste apagada está prendida cuando regresas, y el botón dice lo mismo')
  // la de la foto es la que te llevas
  await p.evaluate(() => demo.irA('mod-01', { ya: true }))
  await p.click('#mod-01 [data-color=rosa]')
  await p.click('#mod-01 .polaroid')
  await p.waitForSelector('#fotos[open] [data-otra]')
  for (let i = 0; i < 4 && !(await p.textContent('#fotos .pie-foto')).includes('gris'); i++) await p.click('#fotos [data-otra]')
  await p.click('#fotos [data-llevarse]')
  await p.waitForSelector('#pedido[open] form')
  bien((await p.textContent('#pedido')).includes('Gris'), 'desde la foto de una gris, lo que entra al pedido es la gris')
  await cierra(p)
}
async function soloFotos() {
  const p = await abre('/?ejemplo')
  const r = await p.evaluate(async () => {
    const t = structuredClone({ ...demo.app.tienda })
    t.modelos.push({ id: 'mod-06', nombre: 'MOD 06', dice: 'Todavía sin medidas.', codigo: null, centavos: 50000, colores: ['blanco'], existencias: 2, fotos: ['mod05-naranja-completa-1'] })
    demo.ponTienda(t)
    demo.app.mio = demo.L.inventa(3)
    demo.app.dibujada = true
    demo.irA('tuya', { ya: true })
    await new Promise((q) => setTimeout(q, 1500))
    demo.irA('mod-06', { ya: true })
    await new Promise((q) => setTimeout(q, 900))
    const c = document.querySelector('#mod-06 .polaroid').getBoundingClientRect()
    return { vivo: document.documentElement.classList.contains('en-vivo'), aqui: demo.app.aqui, ancho: c.width, arriba: c.top, compra: !!document.querySelector('#mod-06 [data-compra]:not([disabled])') }
  })
  bien(r.aqui === 'mod-06' && !r.vivo && r.ancho > 150 && r.arriba > 60 && r.compra, `una lámpara que solo trae fotos enseña la suya en grande, no la de quien visita (${Math.round(r.ancho)} px)`)
  await cierra(p)
}
async function sinPortada() {
  const p = await abre('/?ejemplo', undefined, { listo: false, antes: (c) => c.route(/portada\.webp/, (r) => r.abort()) })
  await espera(1500)
  bien(await p.evaluate(() => !document.documentElement.classList.contains('hay-cuaderno') && document.querySelector('#primera img').naturalWidth > 0), 'si la primera hoja no llega, se queda la foto: nadie ve una pantalla negra')
  await cierra(p)
}

// Vas solo hacia una hoja lejana y el celular se traba un instante: el cuaderno no se arrepiente a medio camino
async function viajeConTiron() {
  const p = await abre('/?ejemplo')
  await p.evaluate(() => demo.irA('mod-02', { ya: true }))
  await espera(400)
  const L = await p.evaluate(async () => {
    // el navegador avanza tantito, se traba un cuarto de segundo y sigue, a menos que alguien le pida otra cosa
    const va = window.scrollTo.bind(window)
    const pedidos = []
    window.scrollTo = (o) => {
      if (o.behavior !== 'smooth') return va(o)
      const yo = pedidos.push(Math.round(o.top))
      va({ top: scrollY + (o.top - scrollY) * 0.06, behavior: 'instant' })
      setTimeout(() => yo === pedidos.length && va({ top: o.top, behavior: 'instant' }), 260)
    }
    demo.irA('caja')
    await new Promise((r) => setTimeout(r, 1500))
    window.scrollTo = va
    return [demo.app.aqui, new Set(pedidos).size]
  })
  bien(L[0] === 'caja' && L[1] === 1, `un tirón a medio viaje no regresa la hoja (llegó a ${L[0]}, cambió de rumbo ${L[1] - 1} veces)`)
  // y si a medio viaje metes el dedo, mandas tú
  await p.evaluate(() => demo.irA('portada'))
  await espera(200)
  await p.mouse.move(195, 300)
  await p.mouse.wheel(0, 40)
  await espera(1500)
  const r = await p.evaluate(() => [demo.app.aqui, Math.abs(demo.app.cuaderno.pos - Math.round(demo.app.cuaderno.pos)) < 0.01])
  bien(r[1], `y si metes el dedo a la mitad se queda en una hoja entera (${r[0]})`)
  await cierra(p)
}

// Un celular de 2 GB: guarda la mitad de los cuadros de cada vuelta, y se voltea igual
async function pocaMemoria() {
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 })) })
  await p.waitForFunction(() => demo.app.cuaderno.cuentas.rollos.some((r) => /^portada-faro (\d+)\/\1$/.test(r)), null, { timeout: 20000 })
  const n = await p.evaluate(() => +demo.app.cuaderno.cuentas.rollos.find((r) => r.startsWith('portada-faro')).split('/')[1])
  await p.evaluate(() => demo.irA('mod-01'))
  bien(n <= 40 && (await quieta(p, 1)), `con 2 GB de memoria guarda ${n} cuadros por vuelta y la hoja se voltea`)
  await cierra(p)
}

const solo = process.argv[2]
const casos = { sinMedida, amanecer, sinAmanecer, amanecerQuieto, pocaMemoria, viajeConTiron, regaloSinMotor, girarAMedias, apagadas, soloFotos, sinPortada, sinTarjeta, saltarColgada, sinLector, dedo, gira, regresa, teclado, sinFotos, pierdeTarjeta }
for (const [n, f] of Object.entries(casos)) if (!solo || solo === n) await f().catch((e) => bien(false, `${n}: ${e.message.split('\n')[0]}`))
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
