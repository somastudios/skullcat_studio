/* El escenario: los textos no se mueven al bajar y ninguno tapa una lámpara. En cinco pantallas a la vez, una de ellas un celular acostado.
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
    return { tapan, mueven, ilegibles, n: app.modelos.length, ancho: document.documentElement.scrollWidth - innerWidth }
  })
  bien(!r.tapan.length, `ningún texto tapa a las ${r.n} lámparas${r.tapan.length ? ': ' + r.tapan.join(', ') : ''}`)
  bien(!r.mueven.length, `los textos no se mueven al bajar${r.mueven.length ? ': ' + r.mueven.join(', ') : ''}`)
  bien(!r.ilegibles.length, `todo cabe en la pantalla${r.ilegibles.length ? ': ' + r.ilegibles.join(', ') : ''}`)
  bien(r.ancho <= 0, 'nada empuja la página de lado')
  if (carpeta) for (const id of ['mod-02', 'mod-05', 'hoy']) {
    await p.evaluate((id) => demo.irA(id, { ya: true }), id)
    await p.waitForTimeout(80)
    await p.evaluate(() => { demo.repon({ ya: true }); demo.ya() })
    await p.screenshot({ path: `${carpeta}/${tam[0]}-${id}.png` })
  }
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

await Promise.all([...[[320, 568], [390, 844], [844, 390], [768, 1024], [1440, 900]].map(pantalla), manos()])
await b.close()
for (const de of [...new Set(dice.map((d) => d[0]))]) {
  console.log(de)
  for (const [, si, que] of dice.filter((d) => d[0] === de)) console.log(si ? '  ✓' : '  ✗', que)
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
