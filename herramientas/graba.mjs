/* Graba la página en uso, para mandarla o publicarla. De pie, a 60 cuadros por segundo y con su sonido, aunque esta compu vaya lenta:
   el reloj de la página lo lleva este programa, y avanza un cuadro hasta que el anterior ya está guardado.

     npm run build && npm run preview
     node herramientas/graba.mjs recorrido.mp4 [http://localhost:4173]

   Se graba lo construido y no `npm run dev`: ahí, si alguien guarda un archivo, la página se recarga a media toma. Necesita ffmpeg y Playwright.
   `--solo-sonido` tarda medio minuto y nomás deja el .wav. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')
const args = process.argv.slice(2)
const mudo = args.includes('--solo-sonido')
const [sale = 'recorrido.mp4', BASE = 'http://localhost:4173'] = args.filter((x) => !x.startsWith('--'))
const FPS = 60
const PASO = 16 // milisegundos: lo que un celular espera entre un cuadro y otro
const guarda = args.find((x) => x.startsWith('--cuadros='))?.slice(10)
const fotos = guarda || mkdtempSync(path.join(tmpdir(), 'graba-'))
mkdirSync(fotos, { recursive: true })

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: mudo ? 0.2 : 2, hasTouch: true, isMobile: true })
await c.addInitScript(() => {
  localStorage.setItem('sk-sin-apertura', '1') // ya vio la apertura
  localStorage.setItem('sk-foco', '1')
  // el mismo encuadre con el que acaba la apertura, para poder pegarlas
  Object.defineProperty(window, 'encaja', { get: () => (w, h) => ({ lado: 'alta', x: (w - h * 0.6806) / 2, y: 0, w: h * 0.6806, h }), set() {} })
  // sin tarjeta de video la página baja la calidad para no trabarse. Aquí nadie tiene prisa: se graba como en un teléfono con la suya
  const dice = WebGL2RenderingContext.prototype.getParameter
  WebGL2RenderingContext.prototype.getParameter = function (x) {
    return x === 0x9246 ? 'la de un teléfono' : dice.call(this, x)
  }
  // el sonido se escribe en una cinta con el reloj de aquí, y al final se revela completa
  window.__va = 0
  window.AudioContext = function () {
    const k = new OfflineAudioContext(1, 48000 * 90, 48000)
    Object.defineProperties(k, { state: { get: () => 'running' }, currentTime: { get: () => window.__va } })
    return (window.__cinta = k)
  }
  for (const [C, que] of [[AudioScheduledSourceNode, 'start'], [AudioScheduledSourceNode, 'stop'], [AudioBufferSourceNode, 'start']]) {
    const era = C.prototype[que]
    C.prototype[que] = function (t = window.__va, ...r) {
      return era.call(this, t, ...r)
    }
  }
})
const p = await c.newPage()
p.on('pageerror', (e) => /encaja/.test(e.message) || console.log('Error en la página:', e.message))
await p.goto(BASE + '/?ejemplo')
await p.waitForFunction(() => window.listo && demo.app.cuaderno?.lista, null, { timeout: 60000 })
await p.waitForFunction(() => demo.HOJAS.every((h) => demo.app.cuaderno.cuentas.fotos.includes(h)), null, { timeout: 60000 })
await p.evaluate(() => (demo.app.cuaderno.preparaPueblo(), demo.traeMotor()))
await p.waitForTimeout(1500)
await p.evaluate(() => {
  const d = document.body.appendChild(document.createElement('i'))
  d.id = 'dedito'
  d.style.cssText = 'position:fixed;z-index:99;left:0;top:0;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgb(255 245 225/.32);box-shadow:0 0 0 2.5px rgb(255 245 225/.62),0 4px 18px rgb(0 0 0/.4);opacity:0;pointer-events:none'
})
await p.clock.install()
await p.clock.pauseAt(new Date(Date.now() + 1000))
const cdp = await c.newCDPSession(p)

let n = 0
async function avanza() {
  await p.clock.fastForward(PASO)
  await p.evaluate(([paso, va]) => {
    window.__va = va
    // lo que anima el CSS también va a mano
    window.__anima ||= new Map()
    for (const a of document.getAnimations()) {
      const t = __anima.has(a) ? __anima.get(a) + paso : 0
      __anima.set(a, t)
      a.pause()
      if (t >= a.effect.getComputedTiming().endTime) a.finish()
      else a.currentTime = t
    }
  }, [PASO, (n + 1) / FPS])
  if (!mudo) await p.screenshot({ path: `${fotos}/${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 })
  n++
}
const espera = async (s) => {
  for (let i = 0; i < s * FPS; i++) await avanza()
}
const dedo = (x, y, o, k = 1) => p.evaluate(([x, y, o, k]) => Object.assign(document.querySelector('#dedito').style, { transform: `translate(${x}px,${y}px) scale(${k})`, opacity: o }), [x, y, o, k])
const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
async function llega(x, y) {
  for (let i = 1; i <= 8; i++) (await dedo(x, y, i / 8, 1.3 - 0.35 * (i / 8)), await avanza())
}
async function seVa(x, y) {
  for (let i = 1; i <= 11; i++) (await dedo(x, y, 1 - i / 11, 0.95 + 0.4 * (i / 11)), await avanza())
}
/** Jala la hoja hacia arriba. */
async function jala(s) {
  const [x, y0, dy] = [150, 690, 330]
  await llega(x, y0)
  await toque('touchStart', x, y0)
  const m = Math.round(s * FPS)
  for (let i = 1; i <= m; i++) {
    const u = i / m
    const y = y0 - dy * u * u * (3 - 2 * u)
    await toque('touchMove', x, y)
    await dedo(x, y, 1)
    await avanza()
  }
  await toque('touchEnd')
  await seVa(x, y0 - dy)
}
async function toca(que) {
  const [x, y] = await p.evaluate((q) => {
    const r = document.querySelector(q).getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }, que)
  await llega(x, y)
  await toque('touchStart', x, y)
  await avanza()
  await avanza()
  await toque('touchEnd')
  await seVa(x, y)
}
/** Dibuja una lámpara: `radio(v)` en milímetros, de abajo (0) hacia arriba (1). */
async function dibuja(radio) {
  const P = []
  for (let i = 0; i < 72; i++) P.push(await p.evaluate(([r, z]) => demo.proyecta(r, z), [radio(i / 71), 60 + (i / 71) * 185]))
  await llega(...P[0])
  await toque('touchStart', ...P[0])
  for (const q of P.slice(1)) (await toque('touchMove', ...q), await dedo(...q, 1), await avanza())
  await toque('touchEnd')
  await dedo(...P.at(-1), 0)
}

// ── El recorrido ──
await espera(0.9)
await jala(0.6)
await espera(1.5) // MOD 01
await toca('#mod-01 [data-color=purpura]')
await espera(1.1)
await jala(0.4)
await espera(1.4) // MOD 02
await toca('#gatito')
await espera(1.6)
await jala(0.4)
await espera(1.3) // MOD 03
await toca('#foco') // se apaga y amanece
await espera(2.6)
await jala(0.4)
await espera(1.4) // MOD 04
await jala(0.34)
await espera(1.4) // MOD 05
await jala(0.34)
await espera(1.1)
await dibuja((v) => 46 + 40 * Math.sin(v * 3.05) ** 1.4 + 12 * Math.sin(v * 9))
await espera(8.2) // se imprime, se prende, y el pueblo con ella

// ── A video ──
const seg = n / FPS
const onda = Buffer.from(await p.evaluate(async (seg) => {
  if (!window.__cinta) return ''
  const x = (await __cinta.startRendering()).getChannelData(0).subarray(0, Math.round(seg * 48000))
  const u = new Uint8Array(new Int16Array(x.map((v) => Math.max(-1, Math.min(1, v * 2.3)) * 32767)).buffer)
  let t = ''
  for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768))
  return btoa(t)
}, seg), 'base64')
await b.close()
const wav = sale.replace(/\.\w+$/, '') + '.wav'
const h = Buffer.alloc(44)
h.write('RIFF', 0), h.writeUInt32LE(36 + onda.length, 4), h.write('WAVEfmt ', 8), h.writeUInt32LE(16, 16), h.writeUInt16LE(1, 20), h.writeUInt16LE(1, 22)
h.writeUInt32LE(48000, 24), h.writeUInt32LE(96000, 28), h.writeUInt16LE(2, 32), h.writeUInt16LE(16, 34), h.write('data', 36), h.writeUInt32LE(onda.length, 40)
writeFileSync(wav, Buffer.concat([h, onda]))
if (mudo) console.log(`${wav}: ${seg.toFixed(1)} segundos`)
else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${fotos}/%04d.jpg`, '-i', wav, '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', sale])
  rmSync(wav)
  if (!guarda) rmSync(fotos, { recursive: true })
  console.log(`${sale}: ${seg.toFixed(1)} segundos, ${n} cuadros`)
}
