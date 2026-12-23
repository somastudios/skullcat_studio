/* La coreografía: el scroll es la perilla
   Entre una lámpara y otra, lo que avanzas es lo que lleva impreso la siguiente. La escena sigue al dedo con un
   poco de peso, y si te detienes a la mitad, se queda a la mitad. */
import { PRIMERA, suave } from '../../motor/index.js'
import { app, di, disenoDe, modeloDe } from './app.js'
import { ENCUADRE, VELO } from './encuadres.js'
import { alumbra } from './letras.js'
import { $, $$, calma, raiz, tope } from './util.js'

let S = [] // las secciones con escena, con su lugar en la página
let H = 0
let s = 0
let marco = 0
let clave = ''
const tipo = (id) => (id.startsWith('mod-') || !ENCUADRE[id] ? 'modelo' : id)
const mez = (a, b, t) => a + (b - a) * t
const mezO = (a, b, t) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, mez(a[k] ?? 0.001, b[k] ?? 0.001, t)]))

export function mideSecciones() {
  H = innerHeight
  S = $$('[data-escena]').map((e) => {
    const r = e.getBoundingClientRect()
    return { id: e.dataset.escena, y: r.top + scrollY, alto: r.height, e }
  })
}

/** En qué sección vamos y qué tanto de la que sigue ya entró. */
function donde(y) {
  let i = 0
  let q = 0
  for (let k = 0; k < S.length - 1; k++) {
    const p = tope((0.86 * H - (S[k + 1].y - y)) / (0.72 * H), 0, 1)
    if (p <= 0) break
    i = p >= 1 ? k + 1 : k
    q = p >= 1 ? 0 : p
  }
  return { i, q }
}

export function luz(noche, op) {
  if (!app.escena) noche = false
  app.escena?.luz(noche, op)
  raiz.dataset.luz = noche ? 'noche' : 'dia'
  const b = $('#apagador')
  b.setAttribute('aria-pressed', noche)
  b.lastElementChild.textContent = noche ? 'Apagar' : 'Prender'
  $('meta[name=theme-color]').content = noche ? '#1a0b05' : '#cdb27c'
}

const disenoEn = (id) => (id === 'portada' ? (app.dibujada ? app.mio : null) : modeloDe(id) ? disenoDe(id) : app.mio)

/** Pone la escena que toca para ese punto de la página. */
export function aplica(y = s, { fuerza = false, ya = false } = {}) {
  const e = app.escena
  if (!S.length) return
  let { i, q } = donde(y)
  if (calma) {
    i = q > 0.5 ? Math.min(S.length - 1, i + 1) : i
    q = 0
  }
  const a = S[i].id
  const b = S[i + 1]?.id
  const cerca = q < 0.5 || !b ? a : b
  if (cerca !== app.aqui) {
    app.aqui = cerca
    di('llega', cerca)
  }
  if (!e || app.ocupada || app.modo !== 'normal') return
  const t = suave(q)
  // El vuelo hacia el gato dura toda su sección
  const g = S.find((x) => x.id === 'gato')
  const vuelo = g ? tope((y - (g.y - 0.5 * H)) / (1.3 * H), 0, 1) : 0
  const k = `${i}|${q.toFixed(4)}|${vuelo.toFixed(4)}`
  if (k === clave && !fuerza) return
  clave = k
  e.encuadra(b ? mezO(ENCUADRE[tipo(a)](), ENCUADRE[tipo(b)](), t) : ENCUADRE[tipo(a)](), ya)
  e.velo(b ? mezO(VELO[tipo(a)](), VELO[tipo(b)](), t) : VELO[tipo(a)]())
  const da = disenoEn(a)
  const db = b ? disenoEn(b) : null
  let noche = !app.apagado
  let impreso = 1
  if (a === 'portada' && !app.dibujada) {
    // del papel en blanco a la primera lámpara: se hace de noche y crece con lo que bajas
    impreso = calma ? q : tope((q - 0.24) / 0.74, 0, 1)
    noche = noche && q > 0.3
    e.entre(PRIMERA, db || PRIMERA, tope(q / 0.42, 0, 1))
  } else if (da && db) e.entre(da, db, q)
  else if (da) e.entre(da, da, 1)
  else if (!da) impreso = 0
  e.imprime(impreso, { ya: true })
  if (noche !== e.noche) luz(noche, { ya: ya || calma })
  app.ciudad?.vuela(calma ? Math.round(vuelo) : vuelo, { ya: true })
  $('#notas').classList.toggle('ver', cerca !== 'portada' && cerca !== 'gato' && (q < 0.16 || q > 0.84) && !!(da || db))
  $('#tinta').style.visibility = cerca === 'portada' && q < 0.1 ? '' : 'hidden'
  raiz.style.setProperty('--vuelo', vuelo.toFixed(3))
  di('vuelo', vuelo)
}

function paso() {
  marco = 0
  const dif = scrollY - s
  if (Math.abs(dif) < 0.4) s = scrollY
  else {
    s += dif * (calma ? 1 : 0.24)
    marco = requestAnimationFrame(paso)
  }
  aplica(s)
}
export const sigue = () => {
  if (!marco) marco = requestAnimationFrame(paso)
}
/** Cuando algo cambió de verdad (otro color, otro tamaño de ventana) y hay que volver a poner todo. */
export function repon({ ya = false } = {}) {
  mideSecciones()
  s = scrollY
  aplica(s, { fuerza: true, ya })
}
addEventListener('scroll', sigue, { passive: true })

export { alumbra }
