/* El escenario: lo que se lee no se mueve al bajar, no tapa la lámpara y no se encima con nada. En ocho pantallas: celulares con y sin la
   barra del navegador, uno acostado, tableta y compu. También que bajar de golpe termine en una hoja completa, y que las pestañas, el
   teclado y un toque a la lámpara hagan lo suyo.
   Uso: node pruebas/escenario.mjs [carpeta para las capturas]     Necesita el servidor de desarrollo corriendo. */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2]
if (carpeta) mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const dice = []
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
async function abre(ruta, [width, height]) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 })
  await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
  const p = await c.newPage()
  p.fallas = []
  p.on('pageerror', (e) => p.fallas.push(e.message))
  await p.goto(BASE + ruta)
  await p.waitForFunction(() => window.listo && demo.app.cuaderno?.lista && !document.querySelector('#nota-demo').hidden, null, { timeout: 40000 }) // ya llegó la primera hoja y los datos de la tienda
  await p.evaluate(() => document.fonts.ready)
  return p
}

async function pantalla(tam) {
  const bien = (si, que) => (dice.push([tam.join('×'), si, que]), si || mal++)
  const p = await abre('/?quieto&ejemplo', tam)
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' })
  const r = await p.evaluate(async () => {
    const { app, irA, proyecta, L } = demo
    const espera = (ms) => new Promise((q) => setTimeout(q, ms))
    const paso = document.querySelector('.paso').offsetHeight
    const caja = (e) => { const c = e.getBoundingClientRect(); return [c.left, c.top, c.right, c.bottom].map(Math.round) }
    const seVe = (e) => { const s = getComputedStyle(e); const c = e.getBoundingClientRect(); return c.width > 0 && s.visibility !== 'hidden' && +s.opacity > 0.05 }
    const choca = (a, c, aire = 2) => Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > aire && Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > aire
    const tapan = []
    const mueven = []
    const salen = []
    const enciman = []
    const chicos = []
    const cortadas = []
    // los renglones de un texto, uno por uno: su caja completa puede ir más ancha que sus letras
    const renglones = (e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].filter((c) => c.width > 1).map((c) => [c.left, c.top, c.right, c.bottom].map(Math.round)) }
    const de = (id) => {
      if (id === 'portada') return L.medidas(L.MODELOS[4].diseno)
      if (id === 'tuya') return app.dibujada ? L.medidas(app.mio) : { ancho: 90, alto: 130 }
      return L.medidas(app.modelos.find((m) => m.id === id)?.diseno)
    }
    const pared = (id) => {
      if (id === 'caja') { const [x0, y1] = proyecta(-118, 0, 82); const [x1, y0] = proyecta(118, 250, 0); return [x0, y0, x1, y1] }
      const q = de(id)
      const [x0] = proyecta(-q.ancho / 2, q.alto / 2)
      const [x1, y0] = proyecta(q.ancho / 2, q.alto)
      return [x0, y0, x1, proyecta(0, 0, 45)[1]] // la orilla de enfrente de la base
    }
    async function revisa(id, nombre = id) {
      irA(id, { ya: true })
      await espera(70)
      demo.repon({ ya: true })
      demo.ya()
      const f = document.getElementById(id)
      const letras = [...f.querySelectorAll('h1, h2, .dice, .cual')].filter(seVe).flatMap((e) => renglones(e).map((c) => [e.className || e.tagName, c]))
      const cosas = [...f.querySelectorAll('.precio, .tintas button, .sello, .raya, .liga, .polaroid'), ...document.querySelectorAll('#pestanas a')].filter(seVe).map((e) => [(e.textContent.trim() || e.getAttribute('aria-label') || e.className).slice(0, 22), caja(e), e])
      const l = pared(id)
      { // completa, de una orilla a la otra: la MOD 05 es la más ancha y en un celular largo la foto se sale por los lados
        const q = de(id === 'caja' ? 'mod-05' : id)
        const [x0, x1] = [-1, 1].map((k) => Math.round(proyecta((k * q.ancho) / 2, q.alto * 0.6)[0]))
        if (x0 < 0 || x1 > innerWidth) cortadas.push(`${nombre} (${x0} a ${x1} de ${innerWidth})`)
      }
      for (const [n, c] of [...letras, ...cosas]) {
        if (choca(c, l)) tapan.push(`${nombre}: ${n} (${Math.min(c[3], l[3]) - Math.max(c[1], l[1])} px)`)
        if (c[0] < 0 || c[1] < 0 || c[2] > innerWidth || c[3] > innerHeight) salen.push(`${nombre}: ${n}`)
      }
      for (const [i, [n, c]] of [...letras, ...cosas].entries()) for (const [m, k, e] of cosas.slice(Math.max(0, i - letras.length + 1))) if (choca(c, k, 3) && !(e?.matches('.tintas button') && n.length > 22)) enciman.push(`${nombre}: ${n} con ${m}`)
      // hasta dónde responde de verdad, que puede ser más de lo que se ve
      for (const [n, c, e] of cosas) {
        if (e.matches('.precio')) continue
        const mio = (x, y) => e.contains(document.elementFromPoint(x, y)?.closest('a, button'))
        const [cx, cy] = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]
        let [alto, ancho] = [1, 1]
        for (const s of [-1, 1]) for (let k = 1; k < 30 && mio(cx, cy + s * k); k++) alto++
        for (const s of [-1, 1]) for (let k = 1; k < 30 && mio(cx + s * k, cy); k++) ancho++
        if (alto < 40 || ancho < 28) chicos.push(`${nombre}: ${n} responde en ${ancho}×${alto}`)
      }
      // en su mismo lugar mientras la luz no se vaya a otra hoja
      const antes = JSON.stringify([letras.map((x) => x[1]), cosas.map((x) => x[1])])
      const y = scrollY
      const poco = matchMedia('(pointer: fine)').matches ? 0.06 : 0.12
      for (const k of id === 'caja' ? [-poco] : [-poco, poco]) { // la caja es la última: de ahí ya se baja como en cualquier página
        scrollTo({ top: y + paso * k, behavior: 'instant' })
        await espera(45)
        if (y + paso * k < 0) continue
        const ahora = JSON.stringify([[...f.querySelectorAll('h1, h2, .dice, .cual')].filter(seVe).flatMap(renglones), cosas.map((x) => caja(x[2]))])
        if (app.aqui !== id) mueven.push(`${nombre} se cambió antes de tiempo (${app.aqui})`)
        else if (ahora !== antes) { const [A, B] = [JSON.parse(antes).flat(), JSON.parse(ahora).flat()]; const i = A.findIndex((x, n) => !B[n] || x.some((v, q) => Math.abs(v - B[n][q]) > 1)); if (i >= 0) mueven.push(`${nombre} al ${k} (${A[i]} → ${B[i]})`) }
      }
      scrollTo({ top: y, behavior: 'instant' })
    }
    for (const id of ['portada', ...app.modelos.map((m) => m.id), 'tuya', 'caja']) await revisa(id)
    // la tuya, ya dibujada, del alto más grande que se puede
    app.mio = L.sanea({ ...L.MODELOS[4].diseno, alto: 245 })
    app.dibujada = true
    document.querySelector('#pie-antes').hidden = true
    document.querySelector('#pie-despues').hidden = false
    document.querySelector('#zona').classList.add('hecha')
    document.querySelector('#t-tuya').textContent = 'Hace un minuto no existía'
    document.querySelector('#tuya-dice').textContent = 'Mide 28 cm y tarda 6 h 48 min en imprimirse.'
    document.querySelector('#tuya-precio').textContent = '$1,250'
    await revisa('tuya', 'la tuya, muy alta')
    return { tapan, mueven, salen, enciman, chicos, cortadas, n: app.modelos.length, ancho: document.documentElement.scrollWidth - innerWidth }
  })
  const lista = (x) => (x.length ? ': ' + [...new Set(x)].slice(0, 6).join(', ') : '')
  bien(!r.tapan.length, `ningún texto tapa una lámpara, ni en la portada ni en las ${r.n}${lista(r.tapan)}`)
  bien(!r.cortadas.length, `y todas salen completas${lista(r.cortadas)}`)
  bien(!r.enciman.length, `nada se encima${lista(r.enciman)}`)
  bien(!r.mueven.length, `lo que se lee no se mueve al bajar${lista(r.mueven)}`)
  bien(!r.salen.length, `todo cabe en la pantalla${lista(r.salen)}`)
  bien(!r.chicos.length, `todo lo que se toca mide lo de un dedo${lista(r.chicos)}`)
  bien(r.ancho <= 0, 'nada empuja la página de lado')
  if (carpeta) for (const id of ['portada', 'mod-02', 'mod-05', 'caja']) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await p.waitForFunction(() => demo.app.cuaderno.lista, null, { timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(160)
    await p.evaluate(() => { demo.repon({ ya: true }); demo.ya() })
    await p.screenshot({ path: `${carpeta}/${tam.join('x')}-${id}.png` })
  }
  bien(!p.fallas.length, 'sin errores' + (p.fallas.length ? ': ' + p.fallas[0] : ''))
  await p.context().close()
}

// Una lámpara de regalo con el mensaje más largo que se puede escribir
async function regalo(tam) {
  const bien = (si, que) => (dice.push(['regalo ' + tam.join('×'), si, que]), si || mal++)
  const p = await abre('/?ejemplo', tam)
  const d = await p.evaluate(() => demo.L.codifica(demo.L.sanea({ ...demo.L.MODELOS[4].diseno, alto: 245 })))
  await p.goto(`${BASE}/?${new URLSearchParams({ ejemplo: '', d, n: 'Medusa', p: 'Ana', m: 'Feliz cumpleaños. La dibujé pensando en la silueta de la tetera de la abuela, préndela cuando quieras platicar y yo la veo desde acá.' })}`)
  await p.waitForFunction(() => window.listo && demo.app.alJalar, null, { timeout: 40000 })
  await p.waitForTimeout(500)
  await p.click('#foco')
  await p.waitForSelector('#hacer-mia', { timeout: 15000 })
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const q = demo.L.medidas(demo.app.mio)
    const [x0] = demo.proyecta(-q.ancho / 2, q.alto / 2)
    const [x1, y0] = demo.proyecta(q.ancho / 2, q.alto)
    const y1 = demo.proyecta(0, 0, 45)[1]
    const linea = document.createRange()
    linea.selectNodeContents(document.querySelector('#t-tuya'))
    const partes = [...linea.getClientRects(), ...[...document.querySelectorAll('#tuya-dice, #hacer-mia, #quiero-esta')].map((t) => t.getBoundingClientRect())]
    return { tapan: partes.filter((k) => Math.min(k.right, x1) - Math.max(k.left, x0) > 2 && Math.min(k.bottom, y1) - Math.max(k.top, y0) > 3).length, fuera: partes.filter((k) => k.bottom > innerHeight || k.right > innerWidth).length, alto: Math.round(y1 - y0) }
  })
  bien(!r.tapan && !r.fuera, `el mensaje más largo cabe sin tapar la lámpara, que mide ${r.alto} px (${r.tapan} encima, ${r.fuera} afuera)`)
  if (carpeta) await p.screenshot({ path: `${carpeta}/${tam.join('x')}-regalo.png` })
  bien(!p.fallas.length, 'sin errores' + (p.fallas.length ? ': ' + p.fallas[0] : ''))
  await p.context().close()
}

async function manos() {
  const bien = (si, que) => (dice.push(['de verdad', si, que]), si || mal++)
  const p = await abre('/?ejemplo', [1000, 640])
  const aqui = () => p.evaluate(() => demo.app.aqui)
  const quieta = (n) => p.waitForFunction((n) => Math.abs(demo.app.cuaderno.pos - n) < 0.004, n, { timeout: 15000 }).then(() => true, () => false)
  await p.evaluate(() => scrollTo({ top: document.querySelector('.paso').offsetHeight * 4.6, behavior: 'instant' }))
  bien(await quieta(5), `bajar de golpe termina en una hoja entera (va en ${await p.evaluate(() => demo.app.cuaderno.pos.toFixed(2))})`)
  bien((await aqui()) === 'mod-05', 'y ahí ya está la que toca')
  await p.click('#pestanas a[href="#mod-02"]')
  await p.waitForTimeout(250)
  bien((await aqui()) === 'mod-02', 'una pestaña brinca derecho a su hoja, sin pasar por las de en medio')
  bien((await quieta(2)) && (await aqui()) === 'mod-02', 'y ahí se queda')
  await p.focus('#mod-04 [data-compra]')
  await p.waitForFunction(() => demo.app.aqui === 'mod-04', null, { timeout: 5000 }).catch(() => {})
  bien((await aqui()) === 'mod-04', 'con el teclado, llegar a su botón la trae')
  await quieta(4)
  const prendida = () => p.evaluate(() => demo.app.cuaderno.prendida(4))
  const [x, y] = await p.evaluate(() => demo.proyecta(0, 150))
  const era = await prendida()
  await p.mouse.click(x, y)
  await p.waitForTimeout(150)
  bien(era && !(await prendida()), 'un toque a la lámpara la apaga')
  await p.mouse.click(x, y)
  await p.waitForTimeout(150)
  bien(await prendida(), 'y otro la prende')
  bien(!p.fallas.length, 'sin errores' + (p.fallas.length ? ': ' + p.fallas[0] : ''))
  await p.context().close()
}

// Los celulares van dos veces: con la pantalla completa, y con la barra del navegador puesta, que es como abren de verdad
const TAMANOS = [[320, 568], [390, 844], [390, 664], [375, 553], [360, 560], [844, 390], [768, 1024], [1440, 900]]
await Promise.all((process.env.SOLO ? TAMANOS.filter((t) => t.join("x") === process.env.SOLO) : TAMANOS.slice(0, 4)).map(pantalla))
if (!process.env.SOLO) {
await Promise.all(TAMANOS.slice(4).map(pantalla))
await Promise.all([regalo([390, 664]), regalo([360, 560]), regalo([844, 390])])
await manos()
}
await b.close()
for (const de of [...new Set(dice.map((d) => d[0]))]) {
  console.log(de)
  for (const [, si, que] of dice.filter((d) => d[0] === de)) console.log(si ? '  ✓' : '  ✗', que)
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
