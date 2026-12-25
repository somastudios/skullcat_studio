/* La página completa a un tamaño, pantalla por pantalla y tocando los botones de verdad.
   Uso: node herramientas/recorre-pagina.mjs <carpeta> <ancho>x<alto> [paradas separadas por coma]
   También dice si algo se sale de lado y si hay botones chicos para el dedo. Necesita npm run dev. */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [carpeta, medida = '390x844', solo = ''] = process.argv.slice(2)
if (!carpeta) {
  console.log('Falta decir en qué carpeta van las capturas.')
  process.exit(1)
}
const [width, height] = medida.split('x').map(Number)
mkdirSync(carpeta, { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: +process.env.DPR || 1, hasTouch: width < 1000, isMobile: width < 1000 })
await c.addInitScript(() => {
  localStorage.setItem('sk-sin-apertura', '1') // la apertura ya se vio
  localStorage.setItem('sk-foco', '1')
})
const p = await c.newPage()
const quejas = new Set()
p.on('pageerror', (e) => quejas.add('ERROR ' + e.message.slice(0, 200)))
p.on('console', (m) => m.type() === 'error' && !/Failed to load/.test(m.text()) && quejas.add(m.text().slice(0, 200)))
await p.goto((process.env.BASE || 'http://localhost:5173') + '/?ejemplo')
await p.waitForFunction(() => window.listo && demo.app.cuaderno?.lista, null, { timeout: 30000 })

const espera = (ms) => p.waitForTimeout(ms)
const hoja = async (id) => {
  await p.evaluate((id) => demo.irA(id, { ya: true }), id)
  await p.waitForFunction(() => demo.app.cuaderno.lista)
  await espera(900)
}
const baja = (sel, de = 0) => p.evaluate(([sel, de]) => scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY + innerHeight * de, behavior: 'instant' }), [sel, de])
const nace = async () => {
  if (await p.evaluate(() => demo.app.dibujada)) return hoja('tuya')
  await hoja('tuya')
  await p.click('#tuya [data-dado]')
  await p.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
  await espera(1500)
}
const pestana = (id) => async () => {
  await nace()
  if (await p.locator('#taller').isHidden()) await p.click('#ajusta')
  await espera(700)
  await p.click(id)
  await espera(500)
}
const cierra = async () => {
  for (const s of ['#fotos [data-cierra]', '#pedido .cierra', '#cierra-taller']) if (await p.locator(s).first().isVisible().catch(() => false)) await p.locator(s).first().click()
  await espera(300)
}
const PARADAS = {
  portada: () => hoja('portada'),
  ...Object.fromEntries(['mod-01', 'mod-02', 'mod-03', 'mod-04', 'mod-05'].map((id) => [id, () => hoja(id)])),
  foto: async () => { await hoja('mod-01'); await p.click('#mod-01 .polaroid'); await espera(1900) },
  tuya: () => hoja('tuya'),
  nacida: nace,
  linea: pestana('#l-linea'), forma: pestana('#l-arriba'), textura: pestana('#l-textura'), color: pestana('#l-color'), tamano: pestana('#l-alto'),
  caja: () => hoja('caja'),
  gato: async () => { await baja('#gato', 1.5); await espera(2200) },
  llega: async () => { await baja('#llega'); await espera(600) },
  dudas: async () => { await baja('#dudas'); await espera(600) },
  pie: async () => { await p.evaluate(() => scrollBy({ top: document.querySelector('footer').getBoundingClientRect().bottom - innerHeight, behavior: 'instant' })); await espera(600) },
  busca: async () => { await baja('footer'); await p.waitForFunction(() => demo.app.busca, null, { timeout: 15000 }); await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await espera(1200) },
  pedido: async () => { await hoja('mod-02'); await p.click('#mod-02 [data-compra]'); await p.waitForSelector('#pedido[open] form'); await espera(700) },
}
for (const k of solo ? solo.split(',') : Object.keys(PARADAS)) {
  await cierra()
  await PARADAS[k]()
  const r = await p.evaluate(() => ({
    ancho: document.documentElement.scrollWidth,
    // lo que se toca puede medir más que lo que se ve: se mide de verdad, pixel por pixel hacia arriba y hacia abajo
    chicos: [...document.querySelectorAll('button, a, input, select, summary')].filter((e) => {
      const c = e.getBoundingClientRect()
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !c.width || c.bottom > innerHeight || c.top < 0 || c.left < 0 || c.right > innerWidth) return false
      const [x, y] = [c.left + c.width / 2, c.top + c.height / 2]
      const suyo = (dx, dy) => { const q = document.elementFromPoint(x + dx, y + dy); return !q || e.contains(q) || q.contains(e) || q.closest('label')?.control === e }
      if (!suyo(0, 0)) return false // lo tapa otra cosa: no se puede tocar ahorita
      let alto = 1
      for (const hacia of [-1, 1]) for (let d = 1; d < 40 && y + d * hacia > 0 && y + d * hacia < innerHeight && suyo(0, d * hacia); d++) alto++
      return alto < 40
    }).map((e) => (e.textContent.trim() || e.getAttribute('aria-label') || e.id || e.name).slice(0, 24)),
  }))
  if (r.ancho > width) quejas.add(`${k}: se sale a ${r.ancho} px`)
  if (r.chicos.length) quejas.add(`${k}: chicos para el dedo: ${[...new Set(r.chicos)].join(', ')}`)
  await p.screenshot({ path: `${carpeta}/${k}.png` })
}
await b.close()
console.log(medida, quejas.size ? '\n  ' + [...quejas].join('\n  ') : 'sin quejas')
