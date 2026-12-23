/* La página completa a un ancho, en una tira. Uso: node herramientas/recorre-pagina.mjs <carpeta> <ancho>x<alto> [paradas separadas por coma]
   También dice si algo se sale de lado y si hay botones chicos para el dedo. */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [carpeta, medida = '390x844', solo = ''] = process.argv.slice(2)
const [width, height] = medida.split('x').map(Number)
mkdirSync(carpeta, { recursive: true })
const ve = (s, mas = 0) => `document.querySelector('${s}').scrollIntoView({behavior:'instant'}); scrollBy({top:innerHeight*${mas},behavior:'instant'});`
const PARADAS = {
  portada: '',
  nacida: `demo.app.mio=demo.L.PRIMERA; demo.app.dibujada=true; demo.nace?.()`,
  mod01: ve('#mod-01', 0.1), mod03: ve('#mod-03', 0.1), mod05: ve('#mod-05', 0.1), hoy: ve('#hoy', 0.12),
  taller: ve('#taller', 0.16),
  color: ve('#taller', 0.16) + `document.querySelector('#l-color').click();`,
  textura: ve('#taller', 0.16) + `document.querySelector('#l-textura').click();`,
  gato: `scrollTo({top:document.querySelector('#gato').offsetTop+innerHeight*1.5,behavior:'instant'});`,
  llega: ve('#llega'),
  dudas: `document.querySelector('#dudas, details')?.scrollIntoView({behavior:'instant'});`,
  pie: `scrollTo({top:document.body.scrollHeight,behavior:'instant'});`,
  pedido: ve('#taller', 0.16) + `await new Promise(r=>setTimeout(r,400)); document.querySelector('#pedir').click();`,
}
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
const quejas = new Set()
p.on('pageerror', (e) => quejas.add('ERROR ' + e.message.slice(0, 200)))
p.on('console', (m) => m.type() === 'error' && !/Failed to load/.test(m.text()) && quejas.add(m.text().slice(0, 200)))
await p.goto((process.env.BASE || 'http://localhost:5173') + '/?quieto&ejemplo')
await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
for (const k of solo ? solo.split(',') : Object.keys(PARADAS)) {
  await p.evaluate(`(async()=>{${PARADAS[k]}; await new Promise(r=>setTimeout(r,350)); demo.repon({ya:true}); demo.ya(); demo.ya()})()`)
  await p.waitForTimeout(k === 'gato' ? 2500 : 350)
  const r = await p.evaluate(() => ({
    ancho: document.documentElement.scrollWidth,
    chicos: [...document.querySelectorAll('button, a, input, select, summary')].filter((e) => { const c = e.getBoundingClientRect(); return e.checkVisibility() && c.width > 0 && c.bottom > 0 && c.top < innerHeight && (c.height < 43 || c.width < 40) && !e.closest('p, li, small, dd') && !e.matches('[type=radio],[type=checkbox],[type=file]') && getComputedStyle(e).opacity > 0.1 }).map((e) => `${(e.textContent || e.ariaLabel || e.id).trim().slice(0, 18)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`).slice(0, 4),
  }))
  if (r.ancho > width) quejas.add(`${k}: se sale a ${r.ancho} px`)
  if (r.chicos.length) quejas.add(`${k}: chicos para el dedo: ${r.chicos.join(', ')}`)
  await p.screenshot({ path: `${carpeta}/${k}.png` })
}
await b.close()
console.log(medida, quejas.size ? '\n  ' + [...quejas].join('\n  ') : 'sin quejas')
