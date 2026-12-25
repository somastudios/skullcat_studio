/* Grabarle algo: una palabra, o un dibujo hecho con el dedo. Va saliendo en la lámpara mientras lo escribes */
import * as L from '../../motor/index.js'
import { app, oye } from './app.js'
import { pluma, trazador } from './pluma.js'
import { suena } from './sonido.js'
import { $, $$, anima, calma, cmFino, vibra } from './util.js'

const como = { alto: 30, donde: null, veces: 1, filas: 1 } // cómo lo quiere: se le queda aunque cambie de palabra
let modo = 'nada'
let dice = ''
let garabato = [] // trazos en pixeles del papelito
let cambia
let reposo = 0

/** Lo que va grabado según lo que está escogido, o null. */
function arma() {
  const g = { ...como, donde: como.donde ?? L.mejorLugar(app.mio, como.alto) }
  if (modo === 'palabra') return L.paraGrabar(dice).trim() ? { dice, ...g } : null
  const trazos = modo === 'dibujo' && L.desdeDedo(garabato)
  return trazos ? { trazos, ...g } : null
}
/** `vivo`: todavía está escribiendo o arrastrando. */
function pon(vivo = true) {
  cambia({ grabado: arma() }, { ms: vivo ? 110 : 420, vivo })
  clearTimeout(reposo)
  if (vivo) reposo = setTimeout(() => cambia({}, { ms: 0 }), 520)
}
/** Que se vea lo que se está grabando: la lámpara se pone de frente. */
function deFrente() {
  const e = app.escena
  if (!e) return
  const g = e.giro
  const falta = Math.round(g / L.TAU) * L.TAU - g
  if (Math.abs(falta) < 0.02) return
  if (calma) return e.ponGiro(g + falta)
  anima(620, (t) => e.ponGiro(g + falta * (1 - (1 - t) ** 3)))
}
/** `conDedo`: lo tocó. Con las flechas del teclado el foco se queda donde iba. */
function escoge(m, conDedo) {
  modo = m
  ensena()
  pon(false)
  if (m === 'nada') return
  deFrente()
  if (m === 'palabra' && !dice && conDedo) $('#grabado').focus({ preventScroll: true })
}

function ensena() {
  $$('#graba [role=radio]').forEach((b) => {
    const si = b.dataset.graba === modo
    b.setAttribute('aria-checked', si)
    b.tabIndex = si ? 0 : -1
  })
  $('#graba-palabra').hidden = modo !== 'palabra'
  $('#graba-dibujo').hidden = modo !== 'dibujo'
  $('#graba-como').hidden = modo === 'nada'
  if (modo === 'dibujo') papelito()
}
/** Pone los controles como está la lámpara, y dice si algo no cupo. */
function refleja() {
  const g = app.mio?.grabado
  if (g) {
    modo = g.dice ? 'palabra' : 'dibujo'
    Object.assign(como, { alto: g.alto, donde: g.donde, veces: g.veces, filas: g.filas })
    if (g.dice && L.paraGrabar(dice).trim() !== g.dice) $('#grabado').value = dice = g.dice // llegó de otro lado: de una liga, o de la vez pasada
    else if (g.trazos && !garabato.length) garabato = g.trazos.map((t) => t.map(([x, y]) => [x * 2, (63 - y) * 2]))
  } else if (modo !== 'nada' && arma()) modo = 'nada' // se la quitaron desde otro lado
  ensena()
  const G = g && L.grabadoDe(app.mio)
  const v = { 'g-alto': como.alto, 'g-donde': Math.round((como.donde ?? 0.5) * 100), 'g-veces': como.veces, 'g-filas': como.filas }
  for (const k in v) if (document.activeElement !== $('#' + k)) $('#' + k).value = v[k]
  $('#o-g-alto').textContent = cmFino(G?.alto ?? como.alto) + ' cm'
  $('#o-g-donde').textContent = como.donde === null ? '' : como.donde < 0.34 ? 'abajo' : como.donde > 0.66 ? 'arriba' : 'en medio'
  $('#o-g-veces').textContent = G?.veces ?? como.veces
  $('#o-g-filas').textContent = G?.filas ?? como.filas
  const extra = app.tienda?.tarifas.grabado
  $('#graba-dice').textContent = !g ? (modo === 'nada' ? 'Un nombre, una fecha o un dibujo tuyo. Queda en relieve y se prende con la lámpara.' : modo === 'dibujo' ? 'Dibuja aquí. Va saliendo en la lámpara.' : '')
    : !G ? 'Ahí ya no cabe. Hazlo más corto o ponlo donde la lámpara esté más ancha.'
      : G.veces < como.veces ? `De ese tamaño caben ${G.veces} alrededor.`
        : G.filas < como.filas ? `De ese tamaño caben ${G.filas} renglones.`
          : G.alto < como.alto ? `Quedó de ${cmFino(G.alto)} cm, más grande ya no cabía.`
            : `Sobresale ${G.sale.toLocaleString('es-MX', { maximumFractionDigits: 1 })} mm${extra ? ` y son ${(extra / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })} más` : ''}.`
}

// ── El papelito donde se dibuja ──
const lienzo = $('#garabato')
const c = lienzo.getContext('2d')
function papelito(vivo = null) {
  const r = lienzo.getBoundingClientRect()
  if (!r.width) return
  const k = Math.min(2, devicePixelRatio || 1)
  if (lienzo.width !== Math.round(r.width * k)) (lienzo.width = Math.round(r.width * k)), (lienzo.height = Math.round(r.height * k))
  c.setTransform(k, 0, 0, k, 0, 0)
  c.clearRect(0, 0, r.width, r.height)
  for (const t of vivo ? [...garabato, vivo] : garabato) pluma(c, t.length > 1 ? t.map(([x, y]) => ({ x, y, g: 4.5 })) : [{ x: t[0][0], y: t[0][1], g: 6 }, { x: t[0][0] + 0.1, y: t[0][1], g: 6 }])
  $('#garabato-quita').disabled = $('#garabato-limpia').disabled = !garabato.length
}

export function armaGrabado(alCambiar) {
  cambia = alCambiar
  $('#dibujitos').innerHTML = L.DIBUJITOS.map((s, i) => {
    const { trazos, ancho } = L.palabra(s)
    return `<button type="button" data-signo="${s}" aria-label="${['Corazón', 'Estrella', 'Luna', 'Rayo', 'Flor', 'Nota', 'Gato'][i]}"><svg viewBox="-1 -1 ${(ancho + 2).toFixed(1)} 12" aria-hidden="true">${trazos.map((t) => `<path d="M${t.map(([x, y]) => `${x.toFixed(1)} ${(10 - y).toFixed(1)}`).join('L')}"/>`).join('')}</svg></button>`
  }).join('')
  $('#graba').onclick = (e) => {
    const m = e.target.dataset.graba
    if (!m || m === modo) return
    suena.tope()
    vibra(5)
    escoge(m, e.detail > 0)
  }
  const campo = $('#grabado')
  const escribe = () => {
    const sirve = L.paraGrabar(campo.value)
    // lo que no se puede grabar ni se escribe
    if (sirve !== campo.value.toLocaleUpperCase('es')) {
      const i = campo.selectionStart - (campo.value.length - sirve.length)
      campo.value = sirve
      campo.setSelectionRange(i, i)
    }
    dice = campo.value
    suena.tope()
    pon()
  }
  campo.addEventListener('input', escribe)
  $('#dibujitos').onclick = (e) => {
    const s = e.target.closest('[data-signo]')?.dataset.signo
    if (!s || [...campo.value].length >= L.GRABADO.letras) return
    campo.setRangeText(s, campo.selectionStart, campo.selectionEnd, 'end')
    vibra(4)
    escribe()
  }
  for (const [id, f] of [['alto', (v) => ({ alto: v })], ['donde', (v) => ({ donde: v / 100 })], ['veces', (v) => ({ veces: v })], ['filas', (v) => ({ filas: v })]]) {
    const r = $('#g-' + id)
    r.addEventListener('input', () => {
      Object.assign(como, f(+r.value))
      if (id === 'veces' || id === 'filas') suena.tope(), vibra(4)
      pon()
    })
    r.addEventListener('change', () => (clearTimeout(reposo), cambia({}, { ms: 0 })))
  }
  let cuadro = 0
  const enPapel = (t) => {
    const r = lienzo.getBoundingClientRect()
    return t.map((q) => [q.x - r.left, q.y - r.top])
  }
  trazador(lienzo, {
    puede: () => modo === 'dibujo' && garabato.length < L.GRABADO.trazos,
    alEmpezar: () => {},
    alMover(t) {
      const este = enPapel(t)
      papelito(este)
      suena.raya(t.at(-1).v || 0)
      // en la lámpara va saliendo al mismo tiempo
      cuadro ||= requestAnimationFrame(() => {
        cuadro = 0
        const antes = garabato
        garabato = [...antes, este]
        pon()
        garabato = antes
      })
    },
    alTerminar(t) {
      suena.raya(0)
      cancelAnimationFrame(cuadro)
      cuadro = 0
      garabato = [...garabato, enPapel(t)]
      papelito()
      pon()
    },
  })
  $('#garabato-quita').onclick = () => ((garabato = garabato.slice(0, -1)), suena.papel(), papelito(), pon())
  $('#garabato-limpia').onclick = () => ((garabato = []), suena.papel(), papelito(), pon())
  oye('mio', refleja)
  // al abrir la pestaña ya se sabe cuánto mide el papelito
  $('#l-grabado').addEventListener('click', () => {
    ensena()
    if (app.mio?.grabado) deFrente()
  })
}
