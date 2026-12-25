/* Qué tan rápido se ve y cuánto pesa, en un celular de gama media con 4G. Mide el sitio ya construido.
   Uso: npx vite build && node herramientas/velocidad.mjs [ruta]     Levanta y apaga su propio servidor. */
import { createRequire } from 'node:module'
import { preview } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')
const ruta = process.argv[2] || '/?ejemplo'
const s = await preview({ preview: { port: 4179 }, logLevel: 'silent' })
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
if (!ruta.includes('intro')) await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
await c.addInitScript(() => {
  window.__v = { lcp: 0, cls: 0, largas: 0 }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v = { ...window.__v, lcp: e.startTime, que: e.element?.tagName + '#' + (e.element?.id || e.element?.className || '') } }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.largas += Math.max(0, e.duration - 50) }).observe({ type: 'longtask', buffered: true })
})
const p = await c.newPage()
const d = await c.newCDPSession(p)
await d.send('Network.enable')
await d.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (4 * 1024 * 1024) / 8, uploadThroughput: (1 * 1024 * 1024) / 8 })
await d.send('Emulation.setCPUThrottlingRate', { rate: 4 })
let bytes = 0
const por = {}
d.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength))
d.on('Network.responseReceived', (e) => (por[e.requestId] = e.response.url.split('/').pop().split('?')[0]))
const pesos = {}
d.on('Network.loadingFinished', (e) => (pesos[por[e.requestId]] = (pesos[por[e.requestId]] || 0) + e.encodedDataLength))
await p.goto('http://localhost:4179' + ruta, { waitUntil: 'commit' })
await p.waitForFunction(() => window.listo || document.documentElement.classList.contains('intro-corre'), null, { timeout: 45000 }).catch(() => console.log('no terminó de cargar'))
await p.waitForTimeout(800)
const v = await p.evaluate(() => ({ ...window.__v, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lista: performance.now() }))
console.log(`Primera pintura ${(v.fcp / 1000).toFixed(2)} s, lo principal ${(v.lcp / 1000).toFixed(2)} s (${v.que}), brincos ${v.cls.toFixed(3)}, lista para bajar en ${(v.lista / 1000).toFixed(1)} s, ${Math.round(bytes / 1024)} KB`)
console.log('Lo más pesado:', Object.entries(pesos).sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k, n]) => `${k} ${Math.round(n / 1024)} KB`).join(', '))
await b.close()
await new Promise((r) => s.httpServer.close(r))
process.exit(0)
