/* Las cinco del estudio, y las que vaya subiendo: una ficha por lámpara, y la repisa donde se ven todas */
import { ALTO_BASE, COLORES, altoDe, colorDe, radioBase, silueta } from '../../motor/index.js'
import { mitades } from '../escena/rotulo.js'
import { app, cambiaMia, disenoDe, modeloDe, oye } from './app.js'
import { abrePedido, alaCaja } from './pedido.js'
import { abreFotos } from './fotos.js'
import { buscaLetras } from './letras.js'
import { irA, mideSecciones } from './coreografia.js'
import { trazaDibujo } from './lamina.js'
import { $, $$, cm, escapa, pesos, vibra } from './util.js'
import { suena } from './sonido.js'
import { hojaDeHoy, pintaIdas } from './hoy.js'

export const nombreColor = (id) => app.tienda.colores.find((c) => c.id === id)?.nombre || COLORES.find((c) => c.id === id)?.nombre || id
const plastico = (id) => app.tienda.colores.find((c) => c.id === id)?.plastico || '#999'
export const botonTinta = (id, si) => `<button type="button" role="radio" aria-checked="${si}" aria-label="${escapa(nombreColor(id))}" tabindex="${si ? 0 : -1}" data-color="${id}" style="--c:${plastico(id)}"></button>`

/** La lámpara de frente, en chiquito y a su tamaño junto a las demás. */
function dibujito(d) {
  if (!d) return '<svg viewBox="-105 -285 210 290" aria-hidden="true"><path class="b" d="M-60 -150h120v146h-120z"/></svg>'
  const c = silueta(d, 34)
  const b = ALTO_BASE[d.base]
  const r = Math.max(18, radioBase(d) * (d.base === 'cono' ? 0.62 : 0.94))
  const p = Array.from(c.r, (x, i) => [x, -(b + c.y[i] - c.y0)])
  const linea = (l) => l.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`).join('L')
  const pie = d.base === 'patas' ? `M${-r * 0.55} ${-b}L${-r * 0.92} 0M${r * 0.55} ${-b}L${r * 0.92} 0M0 ${-b}V0` : `M${-r} ${-b}H${r}V0H${-r}z`
  return `<svg viewBox="-105 -285 210 290" aria-hidden="true"><path class="b${d.base === 'patas' ? ' raya-b' : ''}" d="${pie}"/><path class="p" d="M${linea(p)}L${linea(p.reverse().map(([x, y]) => [-x, y]))}z"/></svg>`
}
const luzDe = (m) => (m.diseno ? colorDe(m.hoy ? m.diseno.colores[0] : app.elegido[m.id]).luz : '#f0c890')
const repisa = (M) => `<nav class="repisa" aria-label="Todas las lámparas">${M.map((m) => `<a href="#${m.id}" aria-label="${escapa(m.nombre)}" style="--l:${luzDe(m)}">${dibujito(m.diseno)}</a>`).join('')}</nav>`

export function pintaModelos() {
  const M = app.modelos
  const caja = $('#modelos')
  // la repisa va primero: con el teclado se puede brincar a una lámpara sin pasar por todas
  caja.innerHTML = repisa(M) + M.map((m, i) => {
    if (m.hoy) return hojaDeHoy(m)
    const agotada = m.existencias === 0
    return `<article class="ficha${m.diseno ? '' : ' de-foto'}${m.id === app.aqui ? ' va' : ''}" id="${m.id}" data-escena="${m.id}" aria-labelledby="t-${m.id}"><div class="texto">
      <div class="linea"><h2 id="t-${m.id}">${escapa(m.nombre)}</h2><p class="precio">${pesos(m.centavos)}</p></div>
      <p class="dice">${escapa(m.dice)}${m.diseno ? ` <span class="mide">Mide ${cm(altoDe(m.diseno) + ALTO_BASE[m.diseno.base])} cm.</span>` : ''}</p>
      <div class="eleccion">${m.colores.length ? `<div class="tintas" role="radiogroup" aria-label="Color de la ${escapa(m.nombre)}">${m.colores.map((c) => botonTinta(c, c === app.elegido[m.id])).join('')}</div>
      <p class="cual"><span data-cual>${escapa(nombreColor(app.elegido[m.id]))}</span>${m.existencias > 0 ? `<span class="quedan">${m.existencias === 1 ? 'Queda una' : `Quedan ${m.existencias}`}</span>` : ''}</p>` : ''}</div>
      <div class="fila"><button class="sello" type="button" data-compra="${m.id}"${agotada ? ' disabled' : ''}>${agotada ? 'Se acabó' : 'Comprar'}</button>${m.diseno ? `<button class="raya" type="button" data-parte="${m.id}">Partir de esta</button>` : ''}</div>
    </div>
    ${m.fotos.length ? `<button class="polaroid" type="button" data-fotos="${m.id}" style="--g:${[4, -3.5, 5, -4, 3][i % 5]}deg"><img src="${fotoDe(m.fotos[0])}" alt="" width="120" height="160" loading="lazy"><span>foto de verdad</span></button>` : ''}
    </article>`
  }).join('')
  $('#teatro').style.setProperty('--pasos', M.length)
  $$('.repisa a', caja).forEach((a) => a.toggleAttribute('aria-current', a.hash === '#' + app.aqui))
  if (!app.escena)
    for (const m of M) if (m.diseno) {
      const c = Object.assign(document.createElement('canvas'), { className: 'quieta', width: 720, height: 760 })
      $('#' + m.id).insertBefore(c, $('#' + m.id).firstElementChild)
      trazaDibujo(c.getContext('2d'), disenoDe(m.id), 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
    }
  pintaIdas()
  buscaLetras()
  mideSecciones()
  // las que siguen se van calculando en los ratos libres: cuando bajes ya están hechas
  document.fonts.load('700 100px Esténcil').finally(() => app.escena?.calienta(M.map((m) => disenoDe(m.id)), M.flatMap((m) => mitades(m.hoy ? 'hoy' : m.nombre))))
}
export { fotoDe } from '../comun/fotos.js'
import { fotoDe } from '../comun/fotos.js'

/** Parte de una lámpara que ya existe y la lleva al taller. */
export function parteDe(d, { nombre = '', padre = null, mueve = true } = {}) {
  app.padre = padre
  app.autores = ''
  cambiaMia(d, { de: 'parte' })
  if (app.aqui === 'taller') app.escena?.pon(d)
  else if (mueve) irA('taller')
}

document.addEventListener('click', (e) => {
  const parte = e.target.closest('[data-parte]')
  if (parte) {
    const id = parte.dataset.parte
    parteDe(disenoDe(id))
    $$('.miniaturas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.parte === id))
  }
  const compra = e.target.closest('[data-compra]')
  if (compra) {
    const m = modeloDe(compra.dataset.compra)
    alaCaja({ tipo: 'modelo', modelo: m.id, color: app.elegido[m.id] })
    abrePedido()
  }
  const fotos = e.target.closest('[data-fotos]')
  if (fotos) abreFotos(modeloDe(fotos.dataset.fotos))
  const t = e.target.closest('.ficha .tintas button')
  if (t) {
    const s = t.closest('.ficha')
    app.elegido[s.id] = t.dataset.color
    $$('.tintas button', s).forEach((b) => ((b.tabIndex = b === t ? 0 : -1), b.setAttribute('aria-checked', b === t)))
    $('[data-cual]', s).textContent = nombreColor(t.dataset.color)
    $(`.repisa a[href='#${s.id}']`)?.style.setProperty('--l', luzDe(modeloDe(s.id)))
    if (app.aqui === s.id) app.escena?.pon(disenoDe(s.id), { ms: 750 })
    const q = $('.quieta', s)
    if (q) {
      const c = q.getContext('2d')
      c.clearRect(0, 0, 720, 760)
      trazaDibujo(c, disenoDe(s.id), 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
    }
    suena.tope()
    vibra(6)
  }
})
oye('tienda', pintaModelos)
