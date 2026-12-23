/* Capturas para revisar a ojo. Uso: node herramientas/foto.mjs <salida.png> <ancho>x<alto> <ruta> [js que corre antes de tomarla] [ms de espera]
   Levanta Vite si no está corriendo. `await` se vale dentro del js. */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright') }
const [salida, medida, ruta = '/', js = '', ms = '0', escala = '1'] = process.argv.slice(2)
const [width, height] = medida.split('x').map(Number)
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +escala, hasTouch: width < 800, isMobile: width < 800 })
p.on('console', (m) => { if (!/GPU stall|\[vite\]|React DevTools/.test(m.text())) console.log('·', m.text().slice(0, 600)) })
p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 600)))
await p.goto((process.env.BASE || 'http://localhost:5173') + ruta)
await p.waitForFunction(() => window.listo, null, { timeout: 30000 }).catch(() => console.log('no avisó que estaba lista'))
if (js) { const r = await p.evaluate(`(async()=>{${js}})()`); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r)) }
if (+ms) await p.waitForTimeout(+ms)
await p.screenshot({ path: salida })
await b.close()
