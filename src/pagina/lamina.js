/* La lámina: la línea de cada quien, a tinta y sellada. Es lo que llega en la caja. */
import * as L from '../../motor/index.js'
import { cm } from './util.js'

const TINTA = '#2a160b'
const imagen = (src) => {
  const i = new Image()
  i.src = src
  return i.decode().then(() => i, () => null)
}
let recursos
const trae = (ruta = './') => (recursos ||= Promise.all([imagen(ruta + 'img/papel.webp'), imagen(ruta + 'img/sello.svg'), document.fonts?.load('700 40px Esténcil'), document.fonts?.load('40px Mano')]))

/** Dibuja la lámpara a tinta en un canvas: `x` es su centro, `piso` donde se apoya y `alto` los pixeles que ocupan 25 cm. */
export function trazaDibujo(c, d, x, piso, alto, { fina = 0.8, gruesa = 2.6, meridianos = 26, color = TINTA } = {}) {
  const zb = L.ALTO_BASE[d.base]
  const k = alto / 250
  const X = (v) => x + v * k
  const Y = (v) => piso - (v + zb) * k
  c.strokeStyle = c.fillStyle = color
  c.lineCap = c.lineJoin = 'round'
  const r = L.radioBase(d) * k
  c.beginPath()
  if (d.base === 'patas') {
    for (const s of [-0.78, 0.05, 0.8]) {
      c.moveTo(x + s * r - 5 * k, Y(0))
      c.lineTo(x + s * r * 1.25 - 2 * k, piso)
      c.lineTo(x + s * r * 1.25 + 2 * k, piso)
      c.lineTo(x + s * r + 5 * k, Y(0))
    }
  } else {
    const [a, b] = d.base === 'cono' ? [0.56, 0.64] : [0.95, 0.95]
    c.moveTo(x - r * a, Y(0))
    c.lineTo(x - r * b, piso - 3 * k)
    c.quadraticCurveTo(x, piso + 12 * k, x + r * b, piso - 3 * k)
    c.lineTo(x + r * a, Y(0))
  }
  const cuello = L.cuelloDe(d)
  if (cuello) c.rect(x - 8 * k, Y(cuello), 16 * k, cuello * k)
  c.fill()
  const lineas = L.dibujo(d, { meridianos })
  // la mancha de acuarela, con sus franjas de color. Arriba sigue la orilla de la boca: por ahí se ve el lado de adentro, más claro
  const boca = lineas.at(-2).pts.slice(1)
  const ex = (f) => boca.reduce((m, q, i) => (f(q[0], boca[m][0]) ? i : m), 0)
  const [der, izq] = [ex((p, q) => p > q), ex((p, q) => p < q)]
  const va = (de, a, paso) => {
    const l = []
    for (let i = de; i !== a; i = (i + paso + boca.length) % boca.length) l.push(boca[i])
    return [...l, boca[a]]
  }
  const media = (l) => l.reduce((t, q) => t + q[1], 0) / l.length
  const [frente] = [va(der, izq, 1), va(der, izq, -1)].sort((p, q) => media(p) - media(q))
  const camino = (l) => l.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b))))
  c.save()
  c.beginPath()
  camino([...lineas[0].pts, ...frente, ...[...lineas[1].pts].reverse()])
  c.clip()
  c.globalAlpha = 0.42
  const H = L.altoDe(d)
  for (const f of L.franjas(d)) {
    c.fillStyle = L.colorDe(f.color).plastico
    c.fillRect(X(-130), Y(f.hasta * H) - (f.hasta === 1 ? 40 * k : 0), 260 * k, (f.hasta - f.desde) * H * k + 0.5 + (f.hasta === 1 ? 40 * k : 0) + (f.desde === 0 ? 40 * k : 0))
  }
  c.restore()
  c.beginPath()
  camino(boca)
  c.closePath()
  c.fillStyle = L.colorDe(L.franjas(d).at(-1).color).plastico
  c.globalAlpha = 0.17
  c.fill()
  c.strokeStyle = color
  for (const l of lineas) {
    c.lineWidth = l.tipo === 'grabado' ? Math.max(fina * 1.6, l.ancho * k * 0.62) : (l.tipo === 'orilla' ? gruesa : fina) * Math.max(0.6, k)
    c.globalAlpha = l.tipo === 'orilla' ? 1 : l.tipo === 'grabado' ? 0.92 : 0.7
    c.beginPath()
    l.pts.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b))))
    c.stroke()
  }
  c.globalAlpha = 1
}

export async function pintaLamina(lienzo, d, nombre, { corta = false, fecha = new Date(), autores = '', codigo = true, ruta } = {}) {
  const [papel, sello] = await trae(ruta)
  const c = lienzo.getContext('2d')
  const { width: W, height: H } = lienzo
  const m = L.medidas(d)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha = 1
  c.fillStyle = '#e2c78f'
  c.fillRect(0, 0, W, H)
  if (papel) c.drawImage(papel, 120, 260, 1200, (1200 * H) / W, 0, 0, W, H)
  const v = c.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85)
  v.addColorStop(0, 'rgb(90 45 10 / 0)')
  v.addColorStop(1, 'rgb(90 45 10 / 0.42)')
  c.fillStyle = v
  c.fillRect(0, 0, W, H)
  const pon = (t, x, y, f, a = 'left') => {
    c.font = f
    c.textAlign = a
    c.fillStyle = TINTA
    c.fillText(t, x, y)
  }
  const estampa = (x, y, w, g) => {
    if (!sello) return
    c.save()
    c.translate(x, y)
    c.rotate(g)
    c.globalAlpha = 0.86
    c.globalCompositeOperation = 'multiply'
    c.drawImage(sello, -w / 2, (-w * 0.43) | 0, w, w * 0.8625)
    c.restore()
  }
  const titulo = nombre?.trim() || 'Sin nombre'
  if (corta) {
    trazaDibujo(c, d, W * 0.36, H * 0.86, H * 0.72, { gruesa: 2.2 })
    pon(titulo, W * 0.64, H * 0.3, '56px Mano, cursive')
    pon(`${cm(m.frente)} × ${cm(m.alto)} cm`, W * 0.64, H * 0.42, '44px Mano, cursive')
    estampa(W * 0.8, H * 0.7, 150, -0.16)
    return
  }
  const E = 680 * Math.min(1, 250 / m.alto)
  trazaDibujo(c, d, W * 0.5, 960, E)
  pon('SKULLCAT STUDIO', 74, 118, '700 46px Esténcil, serif')
  const k = E / 250
  const rx = (m.frente / 2) * k
  c.strokeStyle = TINTA
  c.lineWidth = 2.6
  c.beginPath()
  const xi = Math.max(150, W / 2 - rx - 52)
  const yt = 960 - m.alto * k
  c.moveTo(xi - 12, 960); c.lineTo(xi + 12, 961); c.moveTo(xi, 960); c.quadraticCurveTo(xi - 5, (960 + yt) / 2, xi, yt); c.moveTo(xi - 12, yt); c.lineTo(xi + 12, yt - 1)
  c.moveTo(W / 2 - rx, 1014); c.quadraticCurveTo(W / 2, 1020, W / 2 + rx, 1014); c.moveTo(W / 2 - rx, 1002); c.lineTo(W / 2 - rx, 1026); c.moveTo(W / 2 + rx, 1002); c.lineTo(W / 2 + rx, 1026)
  c.stroke()
  pon(`${cm(m.alto)} cm`, xi - 24, (960 + yt) / 2, '58px Mano, cursive', 'right')
  pon(`${cm(m.frente)} cm`, W / 2, 1076, '58px Mano, cursive', 'center')
  c.font = '700 84px Esténcil, serif'
  const t = Math.min(84, (84 * (W - 420)) / c.measureText(titulo).width)
  pon(titulo, 74, 1192, `700 ${t}px Esténcil, serif`)
  const dia = fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
  pon(autores ? `la hicieron ${autores}, ${dia}` : 'dibujada el ' + dia, 76, 1250, '50px Mano, cursive')
  if (codigo) {
    const s = L.codifica(d)
    pon(s.length > 62 ? s.slice(0, 60) + '…' : s, 76, 1302, '400 20px Texto, sans-serif')
  }
  estampa(W - 180, 1200, 230, -0.14)
}

/** Una miniatura a tinta, para botones y listas. */
export function mini(lienzo, d, { fina = 1, gruesa = 3, meridianos = 13, margen = 0.08 } = {}) {
  const c = lienzo.getContext('2d')
  const { width: W, height: H } = lienzo
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, W, H)
  const m = L.medidas(d)
  const k = Math.min((W * (1 - margen * 2)) / m.ancho, (H * (1 - margen * 2)) / m.alto)
  trazaDibujo(c, d, W / 2, H * (1 - margen), 250 * k, { fina, gruesa, meridianos })
}

/** Una planta vista desde arriba, a tinta. */
export function miniPlanta(lienzo, d) {
  const c = lienzo.getContext('2d')
  const { width: W, height: H } = lienzo
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, W, H)
  const { pos } = L.superficie({ ...d, giro: 0 }, { nu: 120, nv: 8 })
  const f = 4 * 120 * 3
  let lejos = 0
  for (let i = 0; i < 120; i++) lejos = Math.max(lejos, Math.hypot(pos[f + i * 3], pos[f + i * 3 + 2]))
  const k = (Math.min(W, H) * 0.44) / lejos
  c.strokeStyle = TINTA
  c.lineWidth = W / 30
  c.lineJoin = 'round'
  c.beginPath()
  for (let i = 0; i <= 120; i++) {
    const q = f + (i % 120) * 3
    c.lineTo(W / 2 + pos[q] * k, H / 2 - pos[q + 2] * k)
  }
  c.closePath()
  c.stroke()
}
