/* Lo que pasa en la calle: el celular sin tarjeta de video, el que gira la pantalla, el que contesta un mensaje y regresa, el que se arrepiente
   a medio jalón, el que se quiere saltar la apertura cuando no llega, y el que no usa ratón.
   Uso: node pruebas/calle.mjs [un caso]     Necesita el servidor de desarrollo corriendo. */
import { readFileSync } from 'node:fs'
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
  if (!conApertura) await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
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
const quieta = (p, n) => p.waitForFunction((n) => demo.app.cuaderno.pos === n && !demo.app.cuaderno.cuentas.cambio, n, { timeout: 15000 }).then(() => true, () => false)

/** Un dedo de verdad: lo que mueve la página es el navegador, con sus topes y su inercia. */
async function conDedo(p) {
  const cdp = await p.context().newCDPSession(p)
  let y = 0
  const manda = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 60, y }] })
  return {
    async pon(de = 640) { (y = de), await manda('touchStart') },
    /** Sube el dedo `px`, que es bajar la página. */
    async jala(px, pasos = 8) { for (let i = 0; i < pasos; i++) ((y -= px / pasos), await manda('touchMove'), await espera(16)) },
    suelta: () => manda('touchEnd'),
  }
}

// ── La primera visita ──
async function sinTarjeta() {
  const p = await abre('/?sin3d&ejemplo', undefined, { conApertura: true })
  await espera(700)
  bien(await p.evaluate(() => !document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#intro') && document.querySelectorAll('.fija img').length >= 7), 'sin tarjeta de video no hay apertura y cada hoja es su foto')
  await cierra(p)
}
/** Qué tan claro está lo que pinta el cuaderno, de 0 a 1. */
const claro = (p) => p.evaluate(() => {
  const g = document.querySelector('#cuaderno').getContext('webgl2')
  const { width: w, height: h } = g.canvas
  demo.app.cuaderno.ya()
  const a = new Uint8Array(w * 4)
  let s = 0
  for (let y = 0.2; y < 0.9; y += 0.1) {
    g.readPixels(0, Math.round(h * y), w, 1, g.RGBA, g.UNSIGNED_BYTE, a)
    for (let i = 0; i < a.length; i += 16) s += a[i]
  }
  return s / ((w / 4) * 8 * 255)
})
const enLaPagina = (p, ms = 9000) => p.waitForFunction(() => document.querySelector('#intro').hidden && !document.documentElement.classList.contains('intro') && demo.app.cuaderno.lista && !demo.app.cuaderno.naciendo, null, { timeout: ms }).then(() => true, () => false)
// el video de mentiras dura lo mismo que el de verdad y está en un formato que este navegador sí lee
const body = readFileSync(new URL('./apertura-de-mentiras.webm', import.meta.url))
const sirve = (r) => { // por pedazos, como cualquier servidor: si no, no se puede adelantar
  const [, de, a] = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || 'bytes=0-')
  const fin = a ? +a : body.length - 1
  return r.fulfill({ status: 206, contentType: 'video/webm', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${de}-${fin}/${body.length}` }, body: body.subarray(+de, fin + 1) })
}
async function apertura() {
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura[-\w]*\.mp4/, sirve) })
  bien(await p.waitForFunction(() => document.querySelector('#intro').classList.contains('corre'), null, { timeout: 8000 }).then(() => true, () => false), 'la apertura corre sola')
  const [negro, encima] = [await claro(p), await p.waitForFunction(() => getComputedStyle(document.querySelector('header')).opacity === '0', null, { timeout: 3000 }).then(() => true, () => false)] // en desarrollo los estilos llegan tarde
  bien(negro < 0.03 && encima, `y mientras corre, atrás todo está negro (${negro.toFixed(2)})`)
  await p.evaluate(() => (document.querySelector('#peli').currentTime = 9.9))
  await espera(700)
  const e = await p.evaluate(() => { const v = document.querySelector('#peli').getBoundingClientRect(); const b = demo.app.cuaderno.base; const foco = (cx, k) => cx + 0.1025 * k; return { video: foco(v.x + v.width / 2, v.width), foto: b.x + b.w / 2 + 0.0577 * b.h, alto: v.height - b.h, y: v.y - b.y } })
  bien(Math.abs(e.video - e.foto) < 1 && Math.abs(e.alto) < 1 && Math.abs(e.y) < 1, `en los cuartos la lámpara del video cae donde va a estar la de la página (${e.video.toFixed(1)} y ${e.foto.toFixed(1)} px)`)
  await p.waitForFunction(() => document.querySelector('#intro').classList.contains('acabo'), null, { timeout: 12000 })
  const L = []
  for (let i = 0; i < 6; i++) (L.push(await claro(p)), await espera(60))
  bien(L[0] < 0.03 && L.every((x, i) => !i || x >= L[i - 1] - 0.05), `al acabar sigue negro y de ahí se prende, sin asomarse antes (${L.map((x) => x.toFixed(2)).join(' ')})`)
  bien((await enLaPagina(p)) && (await claro(p)) > 0.12, 'y queda en la portada, prendida')
  await cierra(p)
}
/** Sale cada vez que alguien abre la página, no solo la primera. */
async function aperturaSiempre() {
  const mira = (c) => c.addInitScript(() => addEventListener('DOMContentLoaded', () => (window.salio = document.documentElement.classList.contains('intro'))))
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await mira(c)
  const p = await c.newPage()
  const ve = async (ruta, mas) => (await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded', ...mas }), p.evaluate(() => window.salio))
  const [una, dos] = [await ve('/?ejemplo'), await ve('/?ejemplo&otra')]
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  await p.reload({ waitUntil: 'domcontentloaded' })
  bien(una && dos && (await p.evaluate(() => window.salio)), 'la apertura sale cada vez que abres la página, y también si la recargas')
  bien(!(await ve('/?ejemplo', { referer: BASE + '/sigue/?t=x' })) && !(await ve('/?ejemplo&de=x#tuya')), 'si regresas de ver tu pedido, o vienes a algo, no te la vuelve a poner')
  bien(await ve('/?ejemplo&de=volante', { referer: 'https://www.instagram.com/' }), 'desde Instagram sí')
  await c.close()
  const con = async (red) => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await mira(c); await c.addInitScript((r) => Object.defineProperty(Navigator.prototype, 'connection', { get: () => r }), red); const p = await c.newPage(); await p.goto(BASE + '/?ejemplo', { waitUntil: 'domcontentloaded' }); const si = await p.evaluate(() => window.salio); await c.close(); return si }
  bien((await con({ effectiveType: '3g' })) && (await con({ effectiveType: '2g', saveData: true })), 'y con cualquier señal')
}
/** La señal no da: desde el principio, o a la mitad. */
async function aperturaLenta() {
  const pide = []
  const entero = (r) => (pide.push(r.request().url().split('/').pop()), r.fulfill({ contentType: 'video/webm', body }))
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => (c.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ effectiveType: '3g', downlink: 0.6 }) })), c.route(/apertura[-\w]*\.mp4/, entero)) })
  const corre = (p, ms = 12000) => p.waitForFunction(() => document.querySelector('#intro').classList.contains('corre'), null, { timeout: ms }).then(() => true, () => false)
  bien((await corre(p)) && pide.length && pide.every((x) => x === 'apertura-ligera.mp4'), 'con 3G corre la versión ligera desde el principio')
  await cierra(p)
  // la grande corre dos segundos y se congela, como cuando se va la señal
  const seCongela = () => { const t = setInterval(() => { const v = document.querySelector('#peli'); if (v && !v.src.includes('ligera') && v.currentTime > 2) (window.iba = v.currentTime), v.pause(), clearInterval(t) }, 30) }
  const q = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => (c.addInitScript(seCongela), c.route(/apertura[-\w]*\.mp4/, sirve)) })
  const desde = await q.waitForFunction(() => { const v = document.querySelector('#peli'); return (v.src.includes('ligera') && !v.paused && v.currentTime) || null }, null, { timeout: 20000 }).then((h) => h.jsonValue(), () => 0)
  const iba = await q.evaluate(() => window.iba || 0)
  bien(iba > 2 && desde >= iba - 0.3 && !(await q.evaluate(() => document.querySelector('#intro').classList.contains('se-va'))), `si la señal se cae a la mitad, sigue con la ligera desde donde iba (${iba.toFixed(1)} → ${desde.toFixed(1)} s)`)
  bien(await q.waitForFunction(() => document.querySelector('#intro').classList.contains('acabo'), null, { timeout: 20000 }).then(() => true, () => false), 'y llega hasta el final')
  await cierra(q)
}
/** El teléfono que no deja correr un video solo, y el que no sabe pedirlo por pedazos. */
async function aperturaTerca() {
  const da = (r) => r.fulfill({ contentType: 'video/webm', body })
  const seNiega = () => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { return navigator.userActivation.isActive ? play.call(this) : Promise.reject(new DOMException('no', 'NotAllowedError')) }
  }
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => (c.addInitScript(seNiega), c.route(/apertura[-\w]*\.mp4/, da)) })
  bien(await p.waitForSelector('#prendela', { state: 'visible', timeout: 15000 }).then(() => true, () => false), 'si el teléfono no deja que corra sola, la chispa pide que la toquen')
  bien((await claro(p)) < 0.05, 'y mientras, todo sigue a oscuras')
  await p.locator('#prendela').click({ timeout: 4000 }).catch(() => {})
  bien(await p.waitForFunction(() => document.querySelector('#intro').classList.contains('corre'), null, { timeout: 8000 }).then(() => true, () => false), 'al tocarla, corre')
  await cierra(p)
  const q = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura[-\w]*\.mp4/, (r) => (r.request().resourceType() === 'media' ? r.fulfill({ status: 500, body: '' }) : da(r))) })
  bien(await q.waitForFunction(() => document.querySelector('#intro').classList.contains('corre') && document.querySelector('#peli').src.startsWith('blob:'), null, { timeout: 15000 }).then(() => true, () => false), 'si el video no se abre directo, se baja completo y corre igual')
  await cierra(q)
}

async function saltarColgada() {
  const p = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura[-\w]*\.mp4/, () => {}) }) // el video nunca llega
  await espera(500)
  await p.locator('#saltar').click({ timeout: 3000 }).catch(() => {})
  bien(await enLaPagina(p, 5000), '«Saltar» responde aunque el video no llegue nunca')
  await cierra(p)
  const q = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura[-\w]*\.mp4/, () => {}) })
  bien(await enLaPagina(q, 20000), 'y si nadie toca nada, entra solo a la página')
  await cierra(q)
  const r = await abre('/?ejemplo&intro', undefined, { conApertura: true, listo: false, antes: (c) => c.route(/apertura[-\w]*\.mp4/, (x) => x.abort()) })
  bien(await enLaPagina(r, 6000), 'un teléfono que no puede con el video entra directo')
  await cierra(r)
}

/** Después de los créditos: el foco se arrastra hasta que la sombra es el gato. */
async function buscaAlGato() {
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.route(/mesa\/vive\.mp4/, (r) => r.fulfill({ contentType: 'video/webm', body })) })
  bien(await p.evaluate(() => document.querySelector('#busca').hidden && !performance.getEntriesByType('resource').some((x) => x.name.includes('/mesa/'))), 'la mesa del final no se baja hasta que alguien va llegando')
  await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await p.waitForFunction(() => demo.app.busca, null, { timeout: 15000 })
  await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await p.waitForFunction(() => demo.app.busca.listos === demo.app.busca.cuantos, null, { timeout: 15000 })
  await espera(300)
  const de = await p.evaluate(() => demo.app.busca.d)
  await p.mouse.move(300, 400)
  await p.mouse.down()
  await p.mouse.move(220, 402, { steps: 5 })
  const a = await p.evaluate(() => demo.app.busca.d)
  await p.mouse.up()
  bien(a < de - 0.25, `el foco sigue al dedo (${de.toFixed(2)} → ${a.toFixed(2)})`)
  bien(!(await p.evaluate(() => demo.app.busca.vive)), 'en cualquier otro lugar no pasa nada')
  await p.evaluate(() => demo.app.busca.pon(0.12))
  bien(await p.waitForFunction(() => demo.app.busca.vive && document.querySelector('#busca').matches('.hallado.vive'), null, { timeout: 12000 }).then(() => true, () => false), 'cerca de su lugar se acomoda solo y la sombra cobra vida')
  await p.evaluate(() => document.querySelector('#mesa-taller video').dispatchEvent(new Event('ended')))
  await espera(700)
  await p.click('#busca-prende')
  await p.waitForFunction(() => demo.app.aqui === 'portada' && !demo.app.cuaderno.naciendo, null, { timeout: 12000 }).catch(() => {})
  bien((await aqui(p)) === 'portada' && (await claro(p)) > 0.12 && (await p.evaluate(() => scrollY < 5)), 'y «Prender la luz» vuelve a empezar desde la portada')
  await cierra(p)
}

/** El gato de cada hoja se deja acariciar, y eso no apaga la lámpara ni cambia de hoja. */
async function gatito() {
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.addInitScript(() => ((window.vibro = []), (navigator.vibrate = (x) => (window.vibro.push(x), true)))) })
  const mal_ = []
  for (const [id, n] of [['portada', 0], ['mod-01', 1], ['mod-02', 2], ['mod-03', 3], ['mod-04', 4], ['mod-05', 5], ['caja', 7]]) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await espera(160)
    const antes = await p.evaluate(() => demo.app.mimos || 0)
    const r = await p.evaluate(() => { const c = document.querySelector('#gatito').getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2, w: c.width, h: c.height } })
    await p.touchscreen.tap(r.x, r.y)
    await espera(2150)
    if ((await p.evaluate(() => demo.app.mimos || 0)) !== antes + 1 || (await pos(p)) !== n || !(await p.evaluate((n) => demo.app.cuaderno.prendida(n), n)) || r.w < 40 || r.h < 40) mal_.push(id)
  }
  bien(!mal_.length, `en todas las hojas el gato se deja acariciar${mal_.length ? ': no en ' + mal_.join(', ') : ''}`)
  bien(await p.evaluate(() => vibro.some((x) => Array.isArray(x) && x.length > 60)), 'y el celular ronronea en la mano')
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
  // jalar tantito baja la luz; si sueltas ahí, se regresa. Pasando de cierto punto ya te fuiste, aunque no hayas soltado
  await espera(1100)
  const d = await conDedo(p)
  const antes = await claro(p)
  await d.pon()
  await d.jala(80)
  await espera(500)
  const media = await claro(p)
  bien((await pos(p)) === 2 && media < antes * 0.75, `jalar tantito baja la luz sin cambiar de hoja (${antes.toFixed(2)} → ${media.toFixed(2)})`)
  await d.suelta()
  await espera(1300)
  bien((await pos(p)) === 2 && (await aqui(p)) === 'mod-02' && Math.abs((await claro(p)) - antes) < 0.03, `y si sueltas ahí, vuelve a subir (${(await claro(p)).toFixed(2)})`)
  await d.pon()
  await d.jala(150)
  bien(await quieta(p, 3), 'jalando más, la luz ya se fue a la que sigue aunque no hayas soltado')
  await d.suelta()
  await espera(1300)
  bien((await aqui(p)) === 'mod-03' && (await p.evaluate(() => Math.abs(scrollY / document.querySelector('.paso').getBoundingClientRect().height - 3) < 0.02)), 'y al soltar, el scroll se acomoda en la que quedó')
  // y uno rápido, como los que se dan con el pulgar
  // (desde adentro de la página: esta computadora sin tarjeta de video tarda medio segundo en lo que un pulgar hace en una décima)
  await p.evaluate(async () => {
    demo.app.cuaderno.oculta = true
    await new Promise((r) => setTimeout(r, 400))
    const en = document.querySelector('.escenario')
    const manda = (tipo, y) => en.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [new Touch({ identifier: 1, target: en, clientX: 60, clientY: y })] }))
    manda('touchstart', 700)
    for (const y of [688, 672, 655]) (await new Promise((r) => setTimeout(r, 16)), manda('touchmove', y))
    manda('touchend')
    demo.app.cuaderno.oculta = false
  })
  bien((await quieta(p, 4)) && (await aqui(p)) === 'mod-04', `un jalón corto y rápido también es una hoja (${await aqui(p)})`)
  // uno larguísimo sigue siendo una
  await d.pon(780)
  await d.jala(700, 14)
  await d.suelta()
  bien((await quieta(p, 5)) && (await espera(900), await aqui(p)) === 'mod-05', `y uno larguísimo, también (${await aqui(p)})`)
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
const yaEsDeDia = (p) => p.waitForFunction(() => demo.app.deDia && demo.app.cuaderno.cuentas.dia?.cielo === 1 && !demo.app.cuaderno.cuentas.dia.imprime, null, { timeout: 40000 }).then(() => true, () => false)
async function amanecer() {
  const p = await abre('/?ejemplo')
  await p.evaluate(() => demo.irA('mod-01', { ya: true }))
  await quieta(p, 1)
  await espera(600)
  const noche = await colorEn(p, 0.12, 0.14, 0.4, 0.24)
  bien(await p.waitForFunction(() => demo.app.cuaderno.cuentas.fotos.includes('faro.dia'), null, { timeout: 30000 }).then(() => true, () => false), 'el día se baja solo mientras ves la lámpara')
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
  // la foto que sigue tarda: la luz se queda a oscuras en la orilla, y entra en cuanto llega
  let suelta
  const llego = new Promise((r) => (suelta = r))
  const p = await abre('/?ejemplo', undefined, { antes: (c) => c.route(/faro\.webp/, async (r) => (await llego, r.continue())) })
  await p.evaluate(() => demo.irA('mod-01'))
  await espera(1200)
  bien((await p.evaluate(() => demo.app.cuaderno.cuentas.cambio?.a === 1)) && (await claro(p)) < 0.2, 'si la hoja que sigue no ha llegado, la luz la espera a oscuras')
  await p.click('#mod-01 [data-compra]')
  bien(await p.waitForSelector('#pedido[open] form', { timeout: 8000 }).then(() => true, () => false), 'y mientras, se puede pedir')
  await p.evaluate(() => document.querySelector('#pedido').close())
  suelta()
  bien(await quieta(p, 1), 'y en cuanto llega se prende')
  await cierra(p)
  // y si de plano no hay red, se vuelve a pedir con calma
  const q = await abre('/?ejemplo', undefined, { antes: (c) => c.route(/(globos|fondo|volcan|azotea|blanca|caja|pueblo)[.\w]*\.webp/, (r) => r.abort()) })
  let pedidas = 0
  q.on('request', (r) => /cuaderno\/.*\.webp$/.test(r.url()) && pedidas++)
  await espera(5000)
  bien(pedidas < 30, `lo que no llega se vuelve a pedir con calma (${pedidas} en 5 segundos)`)
  await cierra(q)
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
  // y si se la sigue quitando, no se pelea: pedirla sin parar es lo que hace que parpadee y que se cierre la aplicación
  await p.evaluate(async () => {
    localStorage.setItem('sk-caja', JSON.stringify([{ tipo: 'modelo', modelo: 'mod-01', color: 'rosa', cantidad: 1 }]))
    const e = document.querySelector('#cuaderno').getContext('webgl2').getExtension('WEBGL_lose_context')
    e.loseContext()
    await new Promise((q) => setTimeout(q, 300))
    e.restoreContext()
    await new Promise((q) => setTimeout(q, 1200))
    e.loseContext()
  })
  const fotos = await p.waitForFunction(() => window.listo && document.body.classList.contains('sin-3d'), null, { timeout: 15000 }).then(() => true, () => false)
  bien(fotos && (await p.evaluate(() => !document.querySelector('#abre-caja').hidden)), 'a la tercera sigue en fotos, con su carrito como estaba')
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
  const r = await q.evaluate(() => ({ arriba: parseFloat(document.documentElement.style.getPropertyValue('--hoja-arriba')), hoja: demo.app.cuaderno.base.y + demo.app.cuaderno.base.h * 0.056, pueblo: demo.app.cuaderno.cuentas.fotos.some((x) => /^pueblo$|^pueblo [1-9]/.test(x)), vivo: document.documentElement.classList.contains('en-vivo') }))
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

// Vas a una hoja lejana y cambias de idea antes de que se prenda: la luz se va a donde dijiste al último
async function cambiaDeIdea() {
  const p = await abre('/?ejemplo')
  await p.waitForFunction(() => demo.HOJAS.every((h) => demo.app.cuaderno.cuentas.fotos.includes(h)), null, { timeout: 30000 })
  await p.evaluate(() => demo.irA('caja'))
  await espera(120)
  await p.evaluate(() => demo.irA('mod-03'))
  bien((await quieta(p, 3)) && (await aqui(p)) === 'mod-03', 'cambiar de idea a medio camino te lleva a la última que dijiste')
  // y metiendo el dedo a la mitad, mandas tú
  await p.evaluate(() => demo.irA('portada'))
  await espera(200)
  await p.mouse.move(195, 300)
  await p.mouse.wheel(0, 40)
  await espera(2200)
  const r = await p.evaluate(() => [demo.app.aqui, demo.app.cuaderno.pos, demo.app.cuaderno.cuentas.cambio])
  bien(Number.isInteger(r[1]) && !r[2], `si metes el dedo a la mitad se queda en una hoja entera (${r[0]})`)
  await cierra(p)
}

const solo = process.argv[2]
const casos = { apertura, aperturaSiempre, aperturaLenta, amanecer, sinAmanecer, amanecerQuieto, cambiaDeIdea, regaloSinMotor, girarAMedias, apagadas, soloFotos, sinPortada, sinTarjeta, saltarColgada, aperturaTerca, buscaAlGato, gatito, dedo, gira, regresa, teclado, sinFotos, pierdeTarjeta }
for (const [n, f] of Object.entries(casos)) if (!solo || solo === n) await f().catch((e) => bien(false, `${n}: ${e.message.split('\n')[0]}`))
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
