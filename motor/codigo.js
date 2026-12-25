/* El código de una lámpara
   Cabe en una etiqueta, en un mensaje o en una liga. SK1 es el de antes (16 radios) y se sigue leyendo;
   SK2 guarda la línea completa, la planta y hasta cuatro colores, y mide lo que necesite. Lo que llegó después (el grabado, el baile,
   las zonas) va al final y solo si lo lleva: así las lámparas de siempre conservan su mismo código. */
import { SIGNOS } from './grabado.js'
import { BASES, COLORES, TEXTURAS, VUELTAS, ZONAS, desdeVieja, sanea } from './lampara.js'

const LETRAS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // sin I, L, O ni U: nadie las confunde al dictarlas

const escribe = () => {
  const bits = []
  return { bits, pon: (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((Math.round(v) >> i) & 1) } }
}
const lee = (bits) => {
  let k = 0
  return {
    n: (n) => {
      let v = 0
      for (let i = 0; i < n; i++) v = v * 2 + (bits[k++] ?? 0)
      return v
    },
    quedan: () => bits.length - k,
  }
}
const aTexto = (bits) => {
  let t = ''
  for (let i = 0; i < bits.length; i += 5) t += LETRAS[bits.slice(i, i + 5).reduce((a, b) => a * 2 + b, 0)]
  return t
}
/** CRC de 15 bits: atrapa una letra cambiada, dos volteadas y casi cualquier otra cosa. */
function suma(bits) {
  let s = 0x5a5
  for (const b of bits) s = ((s << 1) ^ (((s >> 14) & 1) ^ b ? 0x4599 : 0)) & 0x7fff
  return s
}

export function codifica(d) {
  const { bits, pon } = escribe()
  pon(d.linea.length, 6)
  for (const [r, y, e] of d.linea) {
    pon(r * 2, 8)
    pon(y * 2, 9)
    pon(e ? 1 : 0, 1)
  }
  pon(d.planta ? d.planta.length : 0, 6)
  for (const [x, y] of d.planta || []) {
    pon(x * 50 + 128, 8)
    pon(y * 50 + 128, 8)
  }
  pon(d.lados, 4)
  pon(d.marca * 100, 7)
  pon(d.giro / 3 + 60, 7)
  pon(d.pliegue * 15, 4)
  pon(TEXTURAS.indexOf(d.textura), 4)
  pon(d.densidad, 7)
  pon(d.relieve / 0.15, 5)
  pon(BASES.indexOf(d.base), 3)
  pon(d.colores.length - 1, 2)
  for (const c of d.colores) pon(COLORES.findIndex((k) => k.id === c), 5)
  for (const c of d.cortes) pon(c * 100, 7)
  if (d.colores.length > 1) pon(d.mezcla ? 1 : 0, 1)
  loDeMas(d, pon)
  while (bits.length % 5) bits.push(0)
  pon(suma(bits), 15)
  return 'SK2-' + aTexto(bits).match(/.{1,6}/g).join('-')
}

function loDeMas(d, pon) {
  const g = d.grabado
  if (d.vuelta === 'pareja' && !d.baila && d.zona === 'toda' && !g) return
  pon(1, 3) // si un día cabe más, este número lo dice
  pon(VUELTAS.indexOf(d.vuelta), 2)
  pon(d.baila + 32, 6)
  pon(d.seLadea ? 1 : 0, 1)
  pon(ZONAS.indexOf(d.zona), 3)
  pon(!g ? 0 : g.dice ? 1 : 2, 2)
  if (!g) return
  pon(g.alto, 7)
  pon(g.donde * 63, 6)
  pon(g.veces - 1, 4)
  pon(g.filas - 1, 3)
  if (g.dice) {
    const S = [...g.dice]
    pon(S.length - 1, 5)
    for (const s of S) pon(SIGNOS.indexOf(s), 6)
  } else {
    pon(g.trazos.length - 1, 3)
    for (const t of g.trazos) {
      pon(t.length - 1, 6)
      for (const [x, y] of t) (pon(x, 7), pon(y, 6))
    }
  }
}
function leeLoDeMas(n) {
  if (n(3) !== 1) return null
  const r = { vuelta: VUELTAS[n(2)], baila: n(6) - 32, seLadea: !!n(1), zona: ZONAS[n(3)] }
  const que = n(2)
  if (!r.vuelta || !r.zona || que > 2) return null
  if (!que) return r
  const g = { alto: n(7), donde: n(6) / 63, veces: n(4) + 1, filas: n(3) + 1 }
  if (que === 1) g.dice = Array.from({ length: n(5) + 1 }, () => SIGNOS[n(6)] ?? '').join('')
  else g.trazos = Array.from({ length: n(3) + 1 }, () => Array.from({ length: n(6) + 1 }, () => [n(7), n(6)]))
  return { ...r, grabado: g }
}

/** Regresa el diseño, o null si no es de una lámpara o le falta un pedazo. */
export function descifra(texto) {
  const t = String(texto || '').toUpperCase().replace(/[^0-9A-Z]/g, '')
  const cual = /^SK([12IL])/.exec(t)
  if (!cual) return null
  const cuerpo = t.slice(3).replace(/O/g, '0').replace(/[IL]/g, '1')
  const bits = []
  for (const c of cuerpo) {
    const x = LETRAS.indexOf(c)
    if (x < 0) return null
    for (let i = 4; i >= 0; i--) bits.push((x >> i) & 1)
  }
  return cual[1] === '2' ? lee2(bits) : lee1(bits)
}

function lee2(bits) {
  if (bits.length < 80) return null
  const s = bits.splice(bits.length - 15).reduce((a, b) => a * 2 + b, 0)
  if (s !== suma(bits)) return null
  const { n, quedan } = lee(bits)
  const d = { linea: Array.from({ length: n(6) }, () => [n(8) / 2, n(9) / 2, n(1)]) }
  const m = n(6)
  d.planta = m ? Array.from({ length: m }, () => [(n(8) - 128) / 50, (n(8) - 128) / 50]) : null
  d.lados = n(4)
  d.marca = n(7) / 100
  d.giro = (n(7) - 60) * 3
  d.pliegue = n(4) / 15
  d.textura = TEXTURAS[n(4)]
  d.densidad = n(7)
  d.relieve = n(5) * 0.15
  d.base = BASES[n(3)]
  const c = n(2) + 1
  d.colores = Array.from({ length: c }, () => COLORES[n(5)]?.id)
  d.cortes = Array.from({ length: c - 1 }, () => n(7) / 100)
  d.mezcla = c > 1 && !!n(1)
  if (quedan() > 4) {
    const mas = leeLoDeMas(n)
    if (!mas) return null
    Object.assign(d, mas)
  }
  if (quedan() < 0 || quedan() > 4 || !d.textura || !d.base || d.colores.includes(undefined) || d.linea.length < 2) return null
  return sanea(d)
}

function lee1(bits) {
  if (bits.length !== 170) return null
  const s = bits.splice(160).reduce((a, b) => a * 2 + b, 0)
  let c = 0x2a5
  for (const b of bits) c = ((c << 1) ^ (c & 0x200 ? 0x233 : 0) ^ b) & 0x3ff
  if (s !== c) return null
  const { n } = lee(bits)
  const d = { perfil: Array.from({ length: 16 }, () => n(7) + 30) }
  d.alto = n(8) + 100
  d.lados = n(4)
  d.onda = n(5) / 100
  d.giro = (n(7) - 60) * 3
  d.pliegue = n(3) / 7
  d.textura = TEXTURAS[n(2)]
  d.densidad = n(7)
  d.relieve = n(5) * 0.15
  d.color = COLORES[n(4)]?.id
  d.base = BASES[n(3)]
  return d.color && d.base ? sanea(desdeVieja(d)) : null
}
