/* La cajita de tu pedido, en trazo vivo: cuatro dibujos de lo mismo que se van cambiando, como en una libreta animada.
   Guion: la lámpara cae en la caja, la caja la recibe y se aplasta, y el número queda pintado en el frente. Luego, de rato en rato, se asoma. */
import { $, calma } from './util.js'

const DIBUJOS = 4
const POR_SEGUNDO = 8
const azar = (n) => ((n = Math.sin(n * 12.9898 + 4.1) * 43758.5453), n - Math.floor(n) - 0.5)

/** Una línea a mano: se parte en pedacitos, cada punto se mueve tantito, y se une con curvas. */
function aMano(P, cerrada, k, semilla, amp = 0.62) {
  const Q = []
  const n = P.length
  for (let i = 0; i < (cerrada ? n : n - 1); i++) {
    const [a, b] = [P[i], P[(i + 1) % n]]
    const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7))
    for (let j = 0; j < m; j++) Q.push([a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m, !j])
  }
  if (!cerrada) Q.push([...P[n - 1], true])
  const V = Q.map(([x, y, esquina], i) => { const s = semilla * 97 + i * 13 + k * 31; return [x + azar(s) * 2 * amp * (esquina ? 0.7 : 1), y + azar(s + 5) * 2 * amp * (esquina ? 0.7 : 1)] })
  const f = (v) => v.map((q) => q.toFixed(1)).join(' ')
  let d = 'M' + f(V[0])
  for (let i = 1; i < V.length; i++) d += 'L' + f(V[i])
  return d + (cerrada ? 'Z' : '')
}
const cupula = Array.from({ length: 11 }, (_, i) => [24 - 10 * Math.cos((i / 10) * Math.PI), 14.5 - 11 * Math.sin((i / 10) * Math.PI) ** 0.86])
/** Lo de atrás va primero. [clase, puntos, ¿cerrada?, grupo] */
const PIEZAS = [
  ['adentro', [[9, 21], [14, 15], [34, 15], [39, 21]], true],
  ['rayo', [[24, -3.5], [24, 0]], false, 'luz'],
  ['rayo', [[9.5, 1], [12, 3.6]], false, 'luz'],
  ['rayo', [[38.5, 1], [36, 3.6]], false, 'luz'],
  ['tallo', [[21, 14], [21, 27], [27, 27], [27, 14]], true, 'lampara'],
  ['prendida', cupula, true, 'lampara'],
  ['costilla', [[20.6, 5], [19.4, 13.6]], false, 'lampara'],
  ['costilla', [[27.4, 5], [28.6, 13.6]], false, 'lampara'],
  ['tapa', [[9, 21], [1.5, 18], [6, 12.6], [14, 15]], true],
  ['tapa', [[39, 21], [46.5, 18], [42, 12.6], [34, 15]], true],
  ['frente', [[9, 21], [39, 21], [37.6, 39], [10.4, 39]], true],
]

const boton = $('#abre-caja')
const svg = $('svg', boton)
const hojas = PIEZAS.map(([, P, cerrada], i) => Array.from({ length: DIBUJOS }, (_, k) => aMano(P, cerrada, k, i + 1)))
const grupo = (g) => PIEZAS.map(([clase, , , de = ''], i) => (de === g ? `<path class="${clase}" data-i="${i}"/>` : '')).join('')
const trozo = (a, b) => PIEZAS.slice(a, b).map(([clase], i) => `<path class="${clase}" data-i="${a + i}"/>`).join('')
svg.innerHTML = `${trozo(0, 1)}<g class="luz">${grupo('luz')}</g><g class="lampara">${grupo('lampara')}</g>${trozo(8, 11)}<text x="24" y="35.6"></text>`
const trazos = [...svg.querySelectorAll('path')]
const [luz, lampara, numero] = ['.luz', '.lampara', 'text'].map((s) => $(s, svg))
const pinta = (k) => trazos.forEach((p) => p.setAttribute('d', hojas[p.dataset.i][k]))
pinta(0)

const frena = (p) => 1 - (1 - p) ** 3
const salto = (p) => (p <= 0 || p >= 1 ? 0 : Math.sin(p * Math.PI))
let reloj = 0
let desde = 0 // cuándo cayó la última
let dibujo = -1
let quieta = 0 // desde cuándo nadie toca nada
function cuadro(ya) {
  reloj = 0
  if (boton.hidden || document.hidden || calma || ya - quieta > 9e4) return
  const t = (ya - desde) / 1000
  const k = Math.floor((ya / 1000) * POR_SEGUNDO) % DIBUJOS
  if (k !== dibujo) pinta((dibujo = k))
  // cae, se pasa y se asienta; después, cada siete segundos, se asoma
  const cae = Math.min(1, t / 0.34)
  const rebote = t > 0.34 && t < 1.1 ? Math.exp(-(t - 0.34) * 6) * Math.sin((t - 0.34) * 21) : 0
  const asoma = salto(((t - 3.5) % 7) / 0.7) * (t > 3.5 ? 1 : 0)
  lampara.setAttribute('transform', `translate(0 ${(-34 * (1 - cae * cae) + 3.2 * rebote - 4.2 * asoma).toFixed(2)})`)
  luz.setAttribute('opacity', t < 0.34 ? 0 : (0.72 + 0.28 * Math.sin(ya / 160) + 0.4 * salto((t - 0.34) / 0.5)).toFixed(2))
  const aplasta = 1 - 0.16 * salto((t - 0.3) / 0.22) + 0.05 * salto((t - 0.52) / 0.2)
  svg.style.transform = `scale(${(1 / aplasta).toFixed(3)}, ${aplasta.toFixed(3)})`
  const n = Math.min(1, Math.max(0, (t - 0.36) / 0.32))
  numero.setAttribute('opacity', n > 0 ? 1 : 0)
  numero.style.transform = `scale(${(frena(n) + 0.35 * salto(n)).toFixed(3)})`
  reloj = requestAnimationFrame(cuadro)
}
const anda = () => {
  quieta = performance.now()
  if (!reloj && !boton.hidden) reloj = requestAnimationFrame(cuadro)
}
for (const e of ['pointerdown', 'scroll', 'keydown', 'visibilitychange']) addEventListener(e, anda, { passive: true, capture: true })

let habia = 0
let pedidas = null // cómo va lo que ya pediste: { corto, dice }
/** Cuántas llevas. `cae`: que se vea caer la que acabas de echar. Si no llevas nada pero ya pediste, la caja dice cómo va. */
export function cajita(n, { cae = false } = {}) {
  boton.hidden = !n && !pedidas
  document.documentElement.classList.toggle('con-pedido', !boton.hidden)
  boton.setAttribute('aria-label', n ? `Tu pedido, ${n} ${n === 1 ? 'lámpara' : 'lámparas'}` : `Lo que ya pediste: ${pedidas?.dice || ''}`)
  numero.textContent = n || pedidas?.corto || ''
  numero.classList.toggle('letras', !n)
  if (cae && n > habia) desde = performance.now()
  habia = n
  anda()
}
export function yaPediste(va) {
  pedidas = va
  cajita(habia)
}
