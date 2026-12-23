/* Medidas a mano junto a la lámpara */
import { $, ancha, cm } from './util.js'

export function ponNotas(e) {
  if (!$('#notas').classList.contains('ver')) return
  const m = e.medidas
  const r = m.radio * 100 + 16
  const [ax, ay] = e.proyecta(-r, 0)
  const [bx, by] = e.proyecta(-r, m.alto * 100)
  const [cx, cy] = e.proyecta(-m.radio * 100, -20)
  const [dx] = e.proyecta(m.radio * 100, -20)
  const y = cy + 12
  const cabe = ancha() || innerHeight >= 800 // en un celular chico el ancho estorba al título
  $('#cota').setAttribute('d', `M${ax - 6} ${ay}l12 1M${ax} ${ay}Q${ax - 3} ${(ay + by) / 2} ${bx} ${by}m-6 0l12 -1` + (cabe ? `M${cx} ${y - 6}l1 12M${cx} ${y}Q${(cx + dx) / 2} ${y + 3} ${dx} ${y}m0 -6l-1 12` : ''))
  const t = $('#cota-alto')
  t.setAttribute('transform', `translate(${ax - 9} ${(ay + by) / 2 + 20}) rotate(-90)`)
  t.textContent = `${cm(m.alto * 100)} cm`
  const w = $('#cota-ancho')
  w.setAttribute('x', (cx + dx) / 2 - 24)
  w.setAttribute('y', y + 27)
  w.textContent = cabe ? `${cm(m.radio * 200)} cm` : ''
}
