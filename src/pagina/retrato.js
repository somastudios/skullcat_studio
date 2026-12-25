/* El retrato de una lámpara para la repisa, prendida y apagada. Se calcula punto por punto en el procesador: ni abre otro motor 3D ni lo necesita,
   así que también sale en teléfonos sin tarjeta de video. Corre aparte (retratos.js) para no quitarle cuadros a la página.
   La misma cuenta que lo demás: un foco adentro, una pared que deja pasar la luz según qué tan de lado la ves, y el color de las fotos del estudio. */
import * as L from '../../motor/index.js'
import { P, RAMPAS, S, plastico, rampaDe } from '../cuaderno/tinte.js'

const FI = (9 * Math.PI) / 180 // se ve tantito desde arriba, igual que la foto de la repisa
const [CO, SE] = [Math.cos(FI), Math.sin(FI)]
const PASOS = [0, 0.15, 0.35, 0.6, 0.8, 0.93, 1]
/** Una rampa de siete colores vuelta 256, en bytes. */
function tabla(rampa) {
  const t = new Uint8ClampedArray(256 * 3)
  for (let x = 0; x < 256; x++) {
    let i = 1
    while (i < 6 && PASOS[i] < x / 255) i++
    const f = Math.min(1, Math.max(0, (x / 255 - PASOS[i - 1]) / (PASOS[i] - PASOS[i - 1])))
    for (let j = 0; j < 3; j++) t[x * 3 + j] = rampa[i - 1][j] + (rampa[i][j] - rampa[i - 1][j]) * f
  }
  return t
}
const vista = (l) => Math.pow(l / (l + S), P)
const rampaDeColor = (id) => RAMPAS[id] || rampaDe(L.colorDe(id).luz)

/** Un cuerpo de revolución: la base, por ejemplo. `perfil`: [[radio, altura], …] */
function torno(perfil, lados, cada) {
  const pts = []
  for (let i = 1; i < perfil.length; i++) {
    const [[r0, y0], [r1, y1]] = [perfil[i - 1], perfil[i]]
    const n = Math.max(2, Math.ceil(Math.hypot(r1 - r0, y1 - y0) / cada))
    const l = Math.hypot(r1 - r0, y1 - y0) || 1
    for (let j = 0; j < n; j++) {
      const r = r0 + ((r1 - r0) * j) / n
      const y = y0 + ((y1 - y0) * j) / n
      const m = Math.max(12, Math.ceil((L.TAU * r) / cada))
      for (let k = 0; k < m; k++) {
        const a = (k / m) * L.TAU
        const q = lados ? 1 / Math.max(Math.abs(Math.cos(a - 0.5)), Math.abs(Math.sin(a - 0.5))) : 1
        const n0 = (y1 - y0) / l
        pts.push(r * q * Math.cos(a), y, r * q * Math.sin(a), n0 * Math.cos(a), -(r1 - r0) / l, n0 * Math.sin(a))
      }
    }
  }
  return pts
}
function laBase(d, cada) {
  const R = L.radioBase(d)
  const H = L.ALTO_BASE[d.base]
  if (d.base === 'cono') return torno([[0, 0], [R * 0.95, 0], [R * 0.95, 5], [R * 0.42, H], [0, H]], 0, cada)
  if (d.base === 'patas') {
    const p = torno([[0, H - 6], [R * 0.95, H - 6], [R * 0.95, H], [0, H]], 0, cada)
    for (const a of [90, 210, 330]) {
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      const n = Math.ceil(H / cada)
      for (let j = 0; j < n; j++) for (let k = 0; k < 14; k++) {
        const u = (k / 14) * L.TAU
        const r = R * (0.92 - (0.24 * j) / n)
        p.push(r * c + 4.6 * Math.cos(u), (j / n) * (H - 5), r * s + 4.6 * Math.sin(u), Math.cos(u), 0, Math.sin(u))
      }
    }
    return p
  }
  return torno([[0, 0], [R * 0.95, 0], [R * 0.95, H], [0, H]], d.base === 'bloque', cada)
}

/** `k`: pixeles por milímetro. Regresa las dos fotos y dónde va el pie. */
export function retrata(d, k = 1.1) {
  const zb = L.ALTO_BASE[d.base]
  const plan = L.planea(d)
  const m0 = { ancho: L.medidas(d).ancho, alto: L.altoDe(d) } // el alto de la pura pantalla
  const ancho = m0.ancho / 2 + d.relieve + Math.abs(d.baila) + (L.grabadoDe(d)?.sale || 0)
  const rBase = L.radioBase(d) * (d.base === 'bloque' ? 1.35 : 1)
  const lejos = Math.max(ancho, rBase) + 2
  const w = Math.ceil(2 * lejos * k) + 4
  const alto = zb + m0.alto
  const abajo = Math.ceil(lejos * SE * k) + 3 // lo de enfrente queda más abajo que el pie
  const h = Math.ceil((alto * CO + ancho * SE) * k) + abajo + 4
  const cx = w / 2
  const pie = h - abajo // en este renglón está el centro de la base
  const zeta = new Float32Array(w * h).fill(-1e9)
  const luz = new Float32Array(w * h)
  const gris = new Float32Array(w * h) // a oscuras: lo que le pega de la luna
  const cual = new Uint8Array(w * h) // 0 nada, 1 la base, 2 y más: la franja de color
  const pon = (x, y, z, l, g, q) => {
    const X = Math.round(cx + x * k)
    const Y = Math.round(pie - (y * CO - z * SE) * k)
    const p = z * CO + y * SE
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { // de a cuatro: así no quedan hoyos
      const i = (Y + b) * w + X + a
      if (X + a < 0 || X + a >= w || Y + b < 0 || Y + b >= h || p <= zeta[i] + (a || b ? 0.8 : 0)) continue
      zeta[i] = p
      luz[i] = l
      gris[i] = g
      cual[i] = q
    }
  }
  const cada = 0.8 / k
  const LUNA = [-0.46, 0.62, 0.63]
  const T = laBase(d, cada)
  for (let i = 0; i < T.length; i += 6) {
    const n = T[i + 3] * LUNA[0] + T[i + 4] * LUNA[1] + T[i + 5] * LUNA[2]
    pon(T[i], T[i + 1], T[i + 2], 0.004 + (T[i + 4] > 0.5 ? 0.05 : 0.012) * Math.max(0, 1 - Math.hypot(T[i], T[i + 2]) / (rBase * 1.5)), Math.max(0, n), 1)
  }
  // ── La pantalla ──
  const nu = Math.min(900, Math.ceil((L.TAU * ancho) / cada))
  const nv = Math.min(700, Math.ceil(L.largoDe(d) / cada))
  const m = L.superficie(d, { nu, nv, relieve: true })
  const { pos } = m
  const franjas = L.franjas(d)
  const alPie = m0.alto || 1
  const foco = plan.foco
  const F = [-0.34, 0, 0.3].map((q) => foco.centro + q * foco.largo * 0.5)
  const fuerza = 5200
  // la pared de atrás solo se asoma por la boca: lo demás ni se calcula
  const seVe = m0.alto - (2 * ancho * SE) / CO - 22
  for (let j = 0; j <= nv; j++) {
    const j0 = Math.max(0, j - 2)
    const j1 = Math.min(nv, j + 2)
    const y = pos[j * nu * 3 + 1]
    let q = 0
    while (q < franjas.length - 1 && y / alPie > franjas[q].hasta) q++
    const rebota = 0.34 / (900 + (y - foco.centro) ** 2 * 0.45) // la luz da de vueltas adentro: ningún doblez queda negro
    for (let i = 0; i < nu; i++) {
      const c = (j * nu + i) * 3
      if (pos[c + 2] < -4 && y < seVe) continue
      const [a, b] = [(j * nu + ((i + 2) % nu)) * 3, (j * nu + ((i + nu - 2) % nu)) * 3]
      const [e, f] = [(j1 * nu + i) * 3, (j0 * nu + i) * 3]
      const [ax, ay, az] = [pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]]
      const [bx, by, bz] = [pos[e] - pos[f], pos[e + 1] - pos[f + 1], pos[e + 2] - pos[f + 2]]
      let nx = by * az - bz * ay
      let ny = bz * ax - bx * az
      let nz = bx * ay - by * ax
      const l = Math.hypot(nx, ny, nz) || 1
      ;(nx /= l), (ny /= l), (nz /= l)
      const x = pos[c]
      const z = pos[c + 2]
      if (nx * x + nz * z < 0) (nx = -nx), (ny = -ny), (nz = -nz) // siempre hacia afuera
      let E = 0
      for (const yb of F) {
        const dy = yb - y
        const d2 = x * x + dy * dy + z * z
        E += Math.max(0, (nx * x - ny * dy + nz * z) / Math.sqrt(d2)) / (d2 + 700)
      }
      E = (E / 3 + rebota) * fuerza
      const v = nz * CO + ny * SE // qué tan de frente la ves
      let sale
      if (v > 0) {
        const dx = x / 11
        const dy = (y - foco.centro) / 34
        sale = E * 1.42 * Math.exp(-0.56 / Math.max(0.2, v)) + 0.95 * Math.exp(-dx * dx - dy * dy) * v * v
      } else sale = E * 0.95 + 0.03 // por la boca se ve la pared de adentro
      pon(x, y + zb, z, sale, Math.max(0, nx * LUNA[0] + ny * LUNA[1] + nz * LUNA[2]) * (v > 0 ? 1 : 0.25), 2 + q)
    }
  }
  // un punto suelto más oscuro que todos sus vecinos no es textura, es que ahí ganó la pared de atrás
  for (const Q of [luz, gris]) for (let i = w; i < w * h - w; i++) {
    if (cual[i] < 2) continue
    const [a, b, c, e] = [Q[i - 1], Q[i + 1], Q[i - w], Q[i + w]]
    if (Q[i] < 0.86 * Math.min(a, b) && Q[i] < 0.86 * Math.min(c, e)) Q[i] = (a + b + c + e) / 4
  }
  // ── A colores ──
  const R = franjas.map((f) => tabla(rampaDeColor(f.color)))
  const O = franjas.map((f) => tabla(plastico(L.colorDe(f.color).plastico)))
  const prendida = new Uint8ClampedArray(w * h * 4)
  const apagada = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const q = cual[i]
    if (!q) continue
    const c = i * 4
    if (q === 1) {
      const b = 7 + 900 * luz[i]
      ;(prendida[c] = b * 1.5 + 14 * gris[i]), (prendida[c + 1] = b * 0.8 + 11 * gris[i]), (prendida[c + 2] = b * 0.55 + 11 * gris[i])
      ;(apagada[c] = 5 + 13 * gris[i]), (apagada[c + 1] = 5 + 14 * gris[i]), (apagada[c + 2] = 7 + 19 * gris[i])
    } else {
      const t = Math.min(255, Math.round(255 * vista(luz[i]))) * 3
      const o = Math.min(255, Math.round(255 * (0.07 + 0.3 * gris[i]))) * 3
      for (let j = 0; j < 3; j++) {
        prendida[c + j] = R[q - 2][t + j]
        apagada[c + j] = O[q - 2][o + j] * [0.62, 0.68, 0.9][j]
      }
    }
    prendida[c + 3] = apagada[c + 3] = 255
  }
  // la orilla se suaviza: media capa de pixeles por fuera
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    if (cual[i]) continue
    const v = [i - 1, i + 1, i - w, i + w].filter((n) => cual[n])
    if (v.length < 2) continue
    for (const F_ of [prendida, apagada]) {
      for (let j = 0; j < 3; j++) F_[i * 4 + j] = v.reduce((s, n) => s + F_[n * 4 + j], 0) / v.length
      F_[i * 4 + 3] = 110
    }
  }
  return { w, h, pie, cx, prendida, apagada }
}
