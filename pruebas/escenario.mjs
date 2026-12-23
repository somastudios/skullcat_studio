/* El escenario: los textos no se mueven al bajar y ninguno tapa una lámpara. En ocho pantallas: celulares con y sin la barra del navegador, uno acostado, tableta y compu.
   También que subir y bajar de golpe termine donde debe, y que la repisa, el teclado y un toque a la lámpara hagan lo suyo.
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
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
  await c.addInitScript(() => localStorage.setItem('sk-intro', '1'))
  const p = await c.newPage()
  p.fallas = []
  p.on('pageerror', (e) => p.fallas.push(e.message))
  await p.goto(BASE + ruta)
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  await p.evaluate(async () => { await demo.app.escena.texturas; await document.fonts.ready })
  await p.waitForFunction(() => !document.querySelector('#nota-demo').hidden) // ya llegaron los datos de la tienda
  return p
}

async function pantalla(tam) {
  const bien = (si, que) => (dice.push([tam.join('×'), si, que]), si || mal++)
  const p = await abre('/?quieto&ejemplo', tam)
  await p.addStyleTag({ content: '*{transition:none!important}' })
  const r = await p.evaluate(async () => {
    const { app, irA } = demo
    const espera = (ms) => new Promise((q) => setTimeout(q, ms))
    const paso = document.querySelector('.paso').offsetHeight
    const caja = (e) => { const c = e.getBoundingClientRect(); return [c.left, c.top, c.right, c.bottom].map(Math.round) }
    const tapan = []
    const mueven = []
    const ilegibles = []
    for (const m of app.modelos) {
      irA(m.id, { ya: true })
      await espera(60)
      demo.repon({ ya: true })
      demo.ya()
      const f = document.getElementById(m.id)
      const partes = [...f.querySelectorAll('h2, .precio, .dice, .eleccion, .fila button, .polaroid'), ...document.querySelectorAll('.repisa a')]
      // la lámpara en pixeles: de su base a su boca
      const e = app.escena
      const q = e.medidas
      const [x0, y1] = e.proyecta(-q.radio * 100, 0, 0)
      const [x1, y0] = e.proyecta(q.radio * 100, q.alto * 100, 0)
      for (const t of partes) {
        const [a, b, c, d] = caja(t)
        const cruza = Math.min(c, x1) - Math.max(a, x0) > 2 && Math.min(d, y1) - Math.max(b, y0) > 2
        if (cruza) tapan.push(`${m.nombre}: ${t.className || t.tagName}`)
        if (a < 0 || c > innerWidth || d > innerHeight || b < 0) ilegibles.push(`${m.nombre}: ${t.className || t.tagName} se sale`)
      }
      // en su mismo lugar aunque sigas bajando
      const antes = JSON.stringify(partes.map(caja))
      const y = scrollY
      for (const k of [-0.4, 0.4]) {
        scrollTo({ top: y + paso * k, behavior: 'instant' })
        await espera(50)
        if (app.aqui !== m.id) mueven.push(`${m.nombre} se cambió antes de tiempo (${app.aqui})`)
        else if (JSON.stringify(partes.map(caja)) !== antes) mueven.push(m.nombre)
      }
    }
    // la portada: con su puro foco, y con la lámpara más alta que se puede dibujar
    const portada = []
    irA('portada', { ya: true })
    await espera(60)
    for (const caso of ['el foco', 'la más alta']) {
      if (caso === 'la más alta') {
        app.mio = demo.L.sanea({ ...demo.L.MODELOS[4].diseno, alto: 245 })
        app.dibujada = true
        document.querySelector('#pie-antes').hidden = true
        document.querySelector('#pie-despues').hidden = false
      }
      demo.repon({ ya: true })
      demo.ya()
      const e = app.escena
      const q = e.medidas
      const r = caso === 'el foco' ? 72 : q.radio * 100
      const [x0] = e.proyecta(-r, 0)
      const [x1, y0] = e.proyecta(r, caso === 'el foco' ? 158 : q.alto * 100)
      const y1 = e.proyecta(0, 0, 70)[1] // la orilla de enfrente de la base
      const linea = document.createRange()
      linea.selectNodeContents(document.querySelector('#titulo'))
      const partes = [...[...linea.getClientRects()].map((c) => ['el título', c]), ...[...document.querySelectorAll('#portada .pie:not([hidden]) > *')].map((t) => [t.textContent.trim(), t.getBoundingClientRect()])]
      for (const [n, k] of partes) {
        if (!k.width) continue
        const alto = Math.min(k.bottom, y1) - Math.max(k.top, y0)
        if (Math.min(k.right, x1) - Math.max(k.left, x0) > 2 && alto > 3) portada.push(`${caso} con «${n}» (${Math.round(alto)} px)`)
        if (k.bottom > innerHeight || k.right > innerWidth) portada.push(`«${n}» se sale`)
      }
    }
    return { tapan, mueven, ilegibles, portada, n: app.modelos.length, ancho: document.documentElement.scrollWidth - innerWidth }
  })
  bien(!r.portada.length, `en la portada tampoco${r.portada.length ? ': ' + [...new Set(r.portada)].join(', ') : ''}`)
  bien(!r.tapan.length, `ningún texto tapa a las ${r.n} lámparas${r.tapan.length ? ': ' + r.tapan.join(', ') : ''}`)
  bien(!r.mueven.length, `los textos no se mueven al bajar${r.mueven.length ? ': ' + r.mueven.join(', ') : ''}`)
  bien(!r.ilegibles.length, `todo cabe en la pantalla${r.ilegibles.length ? ': ' + r.ilegibles.join(', ') : ''}`)
  bien(r.ancho <= 0, 'nada empuja la página de lado')
  if (carpeta) await p.screenshot({ path: `${carpeta}/${tam.join('x')}-portada.png` })
  if (carpeta) for (const id of ['mod-02', 'mod-05', 'hoy']) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await p.waitForTimeout(80)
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
  await p.waitForFunction(() => window.listo && demo.app.alJalar)
  await p.waitForTimeout(700)
  await p.evaluate(() => document.querySelector('#apagador').click())
  await p.waitForSelector('#hacer-mia')
  await p.waitForTimeout(3200)
  const r = await p.evaluate(() => {
    const e = demo.app.escena
    const q = e.medidas
    const [x0] = e.proyecta(-q.radio * 100, 0)
    const [x1, y0] = e.proyecta(q.radio * 100, q.alto * 100)
    const y1 = e.proyecta(0, 0, 70)[1]
    const linea = document.createRange()
    linea.selectNodeContents(document.querySelector('#titulo'))
    const partes = [...linea.getClientRects(), ...[...document.querySelectorAll('.firma, #hacer-mia, #quiero-esta')].map((t) => t.getBoundingClientRect())]
    return { tapan: partes.filter((k) => Math.min(k.right, x1) - Math.max(k.left, x0) > 2 && Math.min(k.bottom, y1) - Math.max(k.top, y0) > 3).length, fuera: partes.filter((k) => k.bottom > innerHeight || k.right > innerWidth).length, alto: Math.round(y1 - y0) }
  })
  bien(!r.tapan && !r.fuera, `el mensaje más largo cabe sin tapar la lámpara, que mide ${r.alto} px (${r.tapan} encima, ${r.fuera} afuera)`)
  if (carpeta) await p.screenshot({ path: `${carpeta}/${tam.join('x')}-regalo.png` })
  bien(!p.fallas.length, 'sin errores' + (p.fallas.length ? ': ' + p.fallas[0] : ''))
  await p.context().close()
}

async function manos() {
  const bien = (si, que) => (dice.push(['de verdad', si, que]), si || mal++)
  const p = await abre('/?ejemplo', [800, 560])
  const aqui = () => p.evaluate(() => demo.app.aqui)
  await p.evaluate(() => scrollTo({ top: document.querySelector('.paso').offsetHeight * 5, behavior: 'instant' }))
  await p.waitForFunction(() => demo.app.aqui === 'mod-05', null, { timeout: 9000 }).catch(() => {})
  bien((await aqui()) === 'mod-05', 'bajar de golpe termina en la que toca')
  await p.click(".repisa a[href='#mod-02']")
  await p.waitForTimeout(120)
  bien((await aqui()) === 'mod-02', 'la repisa brinca directo, sin prender las de en medio')
  await p.waitForTimeout(1700)
  bien((await aqui()) === 'mod-02' && (await p.evaluate(() => document.querySelector('.ficha.va')?.id)) === 'mod-02', 'y ahí se queda')
  await p.focus("#mod-04 [data-compra]")
  await p.waitForFunction(() => demo.app.aqui === 'mod-04', null, { timeout: 5000 }).catch(() => {})
  bien((await aqui()) === 'mod-04', 'con el teclado, llegar a su botón la trae')
  await p.waitForTimeout(600)
  const noche = () => p.evaluate(() => demo.app.escena.noche)
  const [x, y] = await p.evaluate(() => { const f = demo.app.escena.foco; return [f.x, f.y] })
  const era = await noche()
  await p.mouse.click(x, y)
  await p.waitForTimeout(200)
  bien(era && !(await noche()), 'un toque a la lámpara la apaga')
  await p.mouse.click(x, y)
  await p.waitForTimeout(200)
  bien(await noche(), 'y otro la prende, aunque el papel todavía venga entrando')
  bien(!p.fallas.length, 'sin errores' + (p.fallas.length ? ': ' + p.fallas[0] : ''))
  await p.context().close()
}

// Los celulares van dos veces: con la pantalla completa, y con la barra del navegador puesta, que es como abren de verdad
const TAMANOS = [[320, 568], [390, 844], [390, 664], [375, 553], [360, 560], [844, 390], [768, 1024], [1440, 900]]
await Promise.all(TAMANOS.slice(0, 4).map(pantalla))
await Promise.all(TAMANOS.slice(4).map(pantalla))
await Promise.all([regalo([390, 664]), regalo([360, 560]), regalo([844, 390])])
await manos()
await b.close()
for (const de of [...new Set(dice.map((d) => d[0]))]) {
  console.log(de)
  for (const [, si, que] of dice.filter((d) => d[0] === de)) console.log(si ? '  ✓' : '  ✗', que)
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
