/* Una hoja de contactos de lámparas inventadas, para escoger a ojo. Uso: node herramientas/muestrario.mjs salida.png 1 48 */
import { createRequire } from 'node:module'
let pw
try { pw = createRequire(import.meta.url)('playwright') } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright') }
const [salida, a = 1, n = 48, dias = ''] = process.argv.slice(2) // con «dias» al final, las de hoy en adelante
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 260, height: 300 } })
p.on('pageerror', (e) => console.log('ERROR', e.message))
await p.goto((process.env.BASE || 'http://localhost:5173') + '/laboratorio/index.html')
await p.waitForFunction(() => window.listo)
const fotos = await p.evaluate(async ([a, n, dias]) => {
  const { e, L } = lab
  const r = []
  e.encuadra({ x: 0, y: 0, zoom: 1.05 }, true)
  e.luz(true, { ya: true })
  for (let i = a; i < a + n; i++) {
    const d = dias ? L.laDe(L.fechaDe(Date.now() + (i - 1) * 864e5)) : L.inventa(i)
    e.pon(d, { ms: 0 })
    e.ya()
    const c = document.createElement('canvas')
    c.width = 260
    c.height = 300
    const x = c.getContext('2d')
    x.drawImage(e.gl.domElement, 0, 0, 260, 300)
    x.fillStyle = '#fff'
    x.font = '16px sans-serif'
    x.fillText(i + ' ' + L.planea(d).piezas.length, 6, 18)
    r.push(c.toDataURL('image/jpeg', 0.85))
  }
  return r
}, [+a, +n, dias])
await p.setViewportSize({ width: 260 * 8, height: 300 * Math.ceil(fotos.length / 8) })
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(8,260px)">${fotos.map((f) => `<img src="${f}">`).join('')}`)
await p.screenshot({ path: salida })
await b.close()
