/* La página de seguimiento en cada estado, con los pedidos de ejemplo. Uso: node herramientas/recorre-sigue.mjs <carpeta> <ancho>x<alto> [estados separados por coma] */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { LLAVE_EJEMPLO } from '../src/comun/config.js'
const { chromium } = createRequire(import.meta.url)('playwright')
const [carpeta, medida = '390x844', solo = 'nuevo,pagado,en_cola,imprimiendo,listo,entregado'] = process.argv.slice(2)
const [width, height] = medida.split('x').map(Number)
mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
const quejas = new Set()
p.on('pageerror', (e) => quejas.add('ERROR ' + e.message.slice(0, 200)))
await p.goto(BASE + '/panel/?ejemplo')
await p.waitForSelector('.lectura h1', { timeout: 20000 })
const T = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).pedidos.map((x) => [x.estado, x.token, x.forma]), LLAVE_EJEMPLO)
for (const e of solo.split(',')) {
  const x = T.find((q) => q[0] === e)
  if (!x) continue
  await p.goto(`${BASE}/sigue/?t=${x[1]}&ejemplo`)
  await p.waitForSelector('.camino', { timeout: 20000 })
  await p.waitForTimeout(2600)
  const w = await p.evaluate(() => document.documentElement.scrollWidth)
  if (w > width) quejas.add(`${e}: se sale a ${w}`)
  await p.screenshot({ path: `${carpeta}/sigue-${e}.png` })
}
await b.close()
console.log(medida, quejas.size ? [...quejas].join('\n') : 'sin quejas')
