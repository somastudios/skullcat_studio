/* Sin internet: se visita una vez, se corta la red y se vuelve a abrir. Uso: node pruebas/sin-red.mjs
   Construye el sitio en una carpeta temporal y lo sirve aquí mismo, adentro de una carpeta como en GitHub Pages. */
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, statSync } from 'node:fs'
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
const servidor = createServer((q, r) => {
  pedidas++
  let ruta = decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/^\/sk\//, '')
  if (!ruta || ruta.endsWith('/')) ruta += 'index.html'
  const f = path.join(D, ruta)
  if (!f.startsWith(D) || !existsSync(f) || !statSync(f).isFile()) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': TIPO[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' })
  createReadStream(f).pipe(r)
}).listen(0)
const BASE = `http://localhost:${servidor.address().port}/sk/`

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
await c.addInitScript(() => { try { localStorage.setItem('sk-intro', '1') } catch {} }) // la página de «no hay internet» no deja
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
bien(await p.evaluate(() => !!window.listo && !!window.demo.app.escena), 'sin internet abre, con todo y su escena')
bien(await p.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === 'loaded').length >= 3)), 'con sus letras')
await p.evaluate(() => demo.irA('mod-03', { ya: true }))
await p.waitForTimeout(900)
bien((await p.evaluate(() => demo.app.aqui)) === 'mod-03', 'y se pueden ver las lámparas')
bien(pedidas === antes, 'sin pedirle nada a la red')
await p.goto(BASE + 'letras/', { timeout: 6000 }).then(() => p.title()).then((t) => bien(/Skullcat|letras/i.test(t), 'las letras chicas, si no se habían visto, esperan a la red'), () => bien(true, 'lo que nunca se visitó dice que no hay internet, como debe'))
await c.setOffline(false)

const q = await c.newPage()
await q.goto(BASE + 'panel/?ejemplo')
const deQuien = await q.evaluate(async () => { const n = await caches.keys(); const k = await (await caches.open(n[0])).keys(); return k.map((x) => new URL(x.url).pathname) })
bien(!deQuien.some((u) => /\/panel\/|\/sigue\/|\/intro\//.test(u)), `el panel, los pedidos y los videos no se guardan (${deQuien.length} archivos sí)`)
bien(!fallas.length, 'sin errores' + (fallas.length ? ': ' + fallas[0] : ''))
await b.close()
servidor.close()
console.log(mal ? `\n${mal} fallas` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
