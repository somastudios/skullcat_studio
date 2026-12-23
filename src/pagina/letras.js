/* Las letras se alumbran con la lámpara: cada título recibe la luz según qué tan lejos le quede.
   De día son tinta. De noche, la parte que está cerca del foco se ve al rojo y la que está lejos, apenas. */
import { $$, raiz } from './util.js'

let lista = []
let ultimo = ''
const seRGB = (v) => Math.round(255 * Math.min(1, Math.pow(Math.max(0, v), 0.4545)))
const color = (r, g, b) => `rgb(${seRGB(r)} ${seRGB(g)} ${seRGB(b)})`

export function buscaLetras() {
  lista = $$('.alumbrada').map((e) => ({ e, ver: false }))
  const ojo = new IntersectionObserver((es) => es.forEach((x) => {
    const i = lista.find((l) => l.e === x.target)
    if (i) i.ver = x.isIntersecting
    ultimo = ''
  }), { rootMargin: '20% 0px' })
  lista.forEach((l) => ojo.observe(l.e))
}

export function alumbra(escena) {
  const f = escena.foco
  const k = `${f.x | 0},${f.y | 0},${(f.fuerza * 60) | 0},${(f.r * 40) | 0},${(f.g * 40) | 0},${scrollY | 0}`
  if (k === ultimo) return
  ultimo = k
  // La luz de cerca casi es blanca; a media distancia toma el color de la pantalla; de lejos queda la crema del papel.
  const F = Math.max(0, Math.min(1, f.fuerza))
  const cerca = color(1, 0.72 + f.g * 0.3, 0.42 + f.b * 0.5)
  const medio = color(0.92 * f.r + 0.2, f.g * 0.72 + 0.17, f.b * 0.6 + 0.09)
  const lejos = color(0.40 + f.r * 0.12, 0.27 + f.g * 0.08, 0.17 + f.b * 0.07)
  raiz.style.setProperty('--l0', cerca)
  raiz.style.setProperty('--l1', medio)
  raiz.style.setProperty('--l2', F > 0.4 ? lejos : color(0.2, 0.13, 0.08))
  raiz.style.setProperty('--alcance', `${Math.round(f.px * 3.1)}px`)
  for (const { e, ver } of lista) {
    if (!ver) continue
    const r = e.getBoundingClientRect()
    e.style.setProperty('--fx', `${Math.round(f.x - r.left)}px`)
    e.style.setProperty('--fy', `${Math.round(f.y - r.top)}px`)
  }
}
