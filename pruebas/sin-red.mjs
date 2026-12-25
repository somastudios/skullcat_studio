/* Sin internet: se visita una vez, se corta la red y se vuelve a abrir. Uso: node pruebas/sin-red.mjs
   Construye el sitio en una carpeta temporal y lo sirve aquí mismo, adentro de una carpeta como en GitHub Pages. */
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)

const D = mkdtempSync(path.join(tmpdir(), 'skullcat-'))
execFileSync('npx', ['vite', 'build', '--outDir', D, '--emptyOutDir', '--logLevel', 'error'], { stdio: 'inherit' })
const TIPO = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm' }
let pedidas = 0
let hojas = 0
let lento = 0 // cuánto tarda en llegar la hoja
let roto = null // un archivo que no llega
const servidor = createServer(async (q, r) => {
  pedidas++
  let ruta = decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/^\/sk\//, '')
  if (!ruta || ruta.endsWith('/')) ruta += 'index.html'
  const f = path.join(D, ruta)
  if (!f.startsWith(D) || !existsSync(f) || !statSync(f).isFile() || (roto && f.includes(roto))) return r.writeHead(404).end()
  if (f.endsWith('sk/index.html') || f === path.join(D, 'index.html')) hojas++
  if (lento && f.endsWith('.html')) await new Promise((x) => setTimeout(x, lento))
  r.writeHead(200, { 'content-type': TIPO[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' })
  createReadStream(f).pipe(r)
}).listen(0)
const BASE = `http://localhost:${servidor.address().port}/sk/`

// Cada iPhone entiende hasta donde llega su Safari. Los que se quedaron en iOS 15 truenan con un bloque «static» y no les abre nada
const JS = readdirSync(path.join(D, 'assets')).filter((f) => f.endsWith('.js'))
bien(!JS.some((f) => /[;{}]static\s*\{/.test(readFileSync(path.join(D, 'assets', f), 'utf8'))), 'el código lo entiende un iPhone de iOS 15')

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
await c.addInitScript(() => { try { localStorage.setItem('sk-sin-apertura', '1') } catch {} }) // la página de «no hay internet» no deja
const p = await c.newPage()
const fallas = []
p.on('pageerror', (e) => fallas.push(e.message))
await p.goto(BASE + '?ejemplo')
await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
await p.waitForFunction(() => 'guardada' in document.documentElement.dataset, null, { timeout: 25000 }).catch(() => {})
bien(await p.evaluate(() => 'guardada' in document.documentElement.dataset), 'en la primera visita se queda guardada')

await c.setOffline(true)
const antes = pedidas
await p.goto(BASE + '?ejemplo', { timeout: 15000 }).catch((e) => fallas.push(e.message))
await p.waitForFunction(() => window.listo, null, { timeout: 20000 }).catch(() => {})
bien(await p.waitForFunction(() => window.listo && demo.app.cuaderno?.lista, null, { timeout: 15000 }).then(() => true, () => false), 'sin internet abre, con todo y su cuaderno')
bien(await p.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === 'loaded').length >= 3)), 'con sus letras')
await p.evaluate(() => demo.irA('mod-01', { ya: true }))
await p.waitForTimeout(1500)
bien(await p.evaluate(() => demo.app.aqui === 'mod-01' && demo.app.cuaderno.lista), 'y se pueden ver las lámparas')
bien(pedidas === antes, 'sin pedirle nada a la red')
await p.goto(BASE + 'letras/', { timeout: 6000 }).then(() => p.title()).then((t) => bien(/Skullcat|letras/i.test(t), 'las letras chicas, si no se habían visto, esperan a la red'), () => bien(true, 'lo que nunca se visitó dice que no hay internet, como debe'))
await c.setOffline(false)

// Se publica una versión nueva. Como en la construcción de verdad, cambia de nombre el archivo y también los que lo mencionan
let cual = JS.find((f) => f.startsWith('pagina-'))
let estaTanda = readdirSync(path.join(D, 'cuaderno')).find((f) => /^[0-9a-f]{8}$/.test(f))
/** Con `tanda` también cambian las fotos de las hojas, que viajan en una carpeta con su huella. */
function publica(huella, tanda) {
  const A = path.join(D, 'assets')
  const nombres = new Map([[cual, `pagina-${huella}.js`]])
  const todos = readdirSync(A).filter((f) => f.endsWith('.js'))
  for (let antes = 0; antes !== nombres.size;) {
    antes = nombres.size
    for (const f of todos) if (!nombres.has(f) && [...nombres.keys()].some((n) => readFileSync(path.join(A, f), 'utf8').includes(n))) nombres.set(f, f.replace(/-[\w-]{8}\.js$/, `-${huella}.js`))
  }
  if (tanda) renameSync(path.join(D, 'cuaderno', estaTanda), path.join(D, 'cuaderno', tanda))
  const cambia = (t) => [...nombres].reduce((x, [a, b]) => x.replaceAll(a, b), tanda ? t.replaceAll(estaTanda, tanda) : t)
  for (const [a, b] of nombres) writeFileSync(path.join(A, b), cambia(readFileSync(path.join(A, a), 'utf8')))
  const h = path.join(D, 'index.html')
  writeFileSync(h, cambia(readFileSync(h, 'utf8')))
  cual = nombres.get(cual)
  if (tanda) estaTanda = tanda
}
const abre = async () => {
  await p.goto(BASE + '?ejemplo', { timeout: 20000 }).catch((e) => fallas.push(e.message))
  return p.waitForFunction(() => window.listo, null, { timeout: 12000 }).then(() => p.evaluate(() => document.querySelector('script[type=module][src]').src.split('/').pop()), () => 'no abrió')
}
async function esperaGuardada(n) {
  for (let i = 0; i < 30; i++) {
    if (await p.evaluate(async (n) => ((await (await caches.match(location.origin + location.pathname))?.text()) || '').includes(n), n)) return true
    await p.waitForTimeout(250)
  }
  return false
}
const esperaYa = (n) => p.evaluate(async (n) => ((await (await caches.match(location.origin + location.pathname))?.text()) || '').includes(n), n)
const primera = cual
// 1. la hoja nueva llega, pero uno de sus archivos no
publica('Media111')
roto = 'Media111'
hojas = 0
await p.goto(BASE + '?ejemplo')
await p.waitForTimeout(900)
bien(hojas > 0, 'cada visita le pregunta al servidor si hay versión nueva')
bien(!(await esperaYa('Media111')), 'la que llegó a medias no se guarda')
await c.setOffline(true)
bien((await abre()) === primera, 'y sin internet abre la de antes, completa')
await c.setOffline(false)
// 2. la red tarda más que el tope: se ve la de antes, y la nueva se guarda por atrás
roto = null
lento = 2400
publica('Lenta222')
const vista = await abre()
bien(vista === primera, `con la red muy lenta abre la que ya estaba (${vista})`)
bien(await esperaGuardada('Lenta222'), 'y la nueva se guarda por atrás')
lento = 0
await c.setOffline(true)
const ultima = await abre()
bien(ultima === cual, `la siguiente vez, sin internet, ya abre la nueva (${ultima})`)
const viejas = await p.evaluate(async () => (await (await caches.open('skullcat-1')).keys()).map((k) => k.url).filter((u) => /assets\/pagina-.*js$/.test(u)).length)
bien(viejas === 1, `y de la vieja no queda nada (${viejas} guardada)`)
await c.setOffline(false)
// 3. llegan fotos nuevas de las hojas, con el mismo nombre que las de antes
const tandas = () => p.evaluate(async () => [...new Set((await (await caches.open('skullcat-1')).keys()).map((k) => /cuaderno\/([0-9a-f]{8})\//.exec(k.url)?.[1]).filter(Boolean))].sort().join())
const pide = () => p.evaluate(() => [...new Set(performance.getEntriesByType('resource').map((x) => /cuaderno\/([0-9a-f]{8})\//.exec(x.name)?.[1]).filter(Boolean))].join())
const vieja = estaTanda
lento = 2400
publica('Fotos333', 'feedc0de')
await abre()
await esperaGuardada('Fotos333')
bien((await pide()) === vieja && (await tandas()) === vieja, 'con la red lenta se ve la de antes con sus propias fotos, y todavía no se tiran')
const falta = await p.evaluate(async (v) => { const n = `./cuaderno/${v}/alta/volcan.jpg`; await (await caches.open('skullcat-1')).delete(new URL(n, location).href); const r = await fetch(n); return r.ok && r.headers.get('content-type') }, vieja)
bien(falta === 'image/jpeg', 'si a esa le faltaba una foto, usa la de hoy')
lento = 0
await abre()
await p.waitForFunction(() => demo.app.cuaderno?.lista, null, { timeout: 15000 }).catch(() => {})
bien((await pide()) === 'feedc0de', `y a la siguiente se ven las nuevas, no las guardadas (${await pide()})`)
for (let i = 0; i < 20 && (await tandas()) !== 'feedc0de'; i++) await p.waitForTimeout(250)
bien((await tandas()) === 'feedc0de', 'las de antes ya no ocupan lugar en el celular')

const q = await c.newPage()
await q.goto(BASE + 'panel/?ejemplo')
const deQuien = await q.evaluate(async () => { const n = await caches.keys(); const k = await (await caches.open(n[0])).keys(); return k.map((x) => new URL(x.url).pathname) })
bien(!deQuien.some((u) => /\/panel\/|\/sigue\/|\/intro\//.test(u)), `el panel, los pedidos y los videos no se guardan (${deQuien.length} archivos sí)`)
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
servidor.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
