/* Las cinco del estudio, y las que vaya subiendo: una hoja por lámpara */
import { COLORES } from '../../motor/index.js'
import { app, cambiaMia, disenoDe, modeloDe, oye } from './app.js'
import { abrePedido, alaCaja } from './pedido.js'
import { abreFotos } from './fotos.js'
import { buscaLetras } from './letras.js'
import { mideSecciones } from './coreografia.js'
import { trazaDibujo } from './lamina.js'
import { $, $$, escapa, pesos, vibra } from './util.js'
import { suena } from './sonido.js'
import { hojaDeHoy, pintaIdas } from './hoy.js'

export const nombreColor = (id) => app.tienda.colores.find((c) => c.id === id)?.nombre || COLORES.find((c) => c.id === id)?.nombre || id
const plastico = (id) => app.tienda.colores.find((c) => c.id === id)?.plastico || '#999'
export const botonTinta = (id, si) => `<button type="button" role="radio" aria-checked="${si}" aria-label="${escapa(nombreColor(id))}" tabindex="${si ? 0 : -1}" data-color="${id}" style="--c:${plastico(id)}"></button>`

export function pintaModelos() {
  const M = app.modelos
  const n = M.filter((m) => !m.hoy).length
  $('#modelos').innerHTML = M.map((m, i) => {
    if (m.hoy) return hojaDeHoy(m)
    const agotada = m.existencias === 0
    return `<section class="lamina${m.diseno ? '' : ' de-foto'}" id="${m.id}" data-escena="${m.id}" aria-labelledby="t-${m.id}"><div class="texto">
      ${i ? '' : `<p class="apunte">${n === 5 ? 'las cinco del estudio' : 'las del estudio'}</p>`}
      <div class="linea"><h2 id="t-${m.id}" class="alumbrada">${escapa(m.nombre)}</h2><p class="precio alumbrada">${pesos(m.centavos)}</p></div>
      <p class="dice">${escapa(m.dice)}</p>
      ${m.colores.length ? `<div class="tintas" role="radiogroup" aria-label="Color de la ${escapa(m.nombre)}">${m.colores.map((c) => botonTinta(c, c === app.elegido[m.id])).join('')}</div>
      <p class="cual"><span data-cual>${escapa(nombreColor(app.elegido[m.id]))}</span>${m.existencias > 0 ? `<span class="quedan">${m.existencias === 1 ? 'Queda una lista para salir' : `${m.existencias} listas para salir`}</span>` : ''}</p>` : ''}
      <div class="fila"><button class="sello" type="button" data-compra="${m.id}"${agotada ? ' disabled' : ''}>${agotada ? 'Se acabó' : 'Comprar'}</button>${m.diseno ? `<button class="raya" type="button" data-parte="${m.id}">Partir de esta</button>` : ''}</div>
    </div>
    ${m.fotos.length ? `<button class="polaroid" type="button" data-fotos="${m.id}" style="--g:${[4, -3.5, 5, -4, 3][i % 5]}deg"><img src="${fotoDe(m.fotos[0])}" alt="" width="120" height="160" loading="lazy"><span>foto de verdad</span></button>` : ''}
    </section>`
  }).join('')
  if (!app.escena)
    for (const m of M) if (m.diseno) {
      const c = Object.assign(document.createElement('canvas'), { className: 'quieta', width: 720, height: 760 })
      $('#' + m.id).insertBefore(c, $('#' + m.id).firstElementChild)
      trazaDibujo(c.getContext('2d'), disenoDe(m.id), 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
    }
  pintaIdas()
  buscaLetras()
  mideSecciones()
}
export { fotoDe } from '../comun/fotos.js'
import { fotoDe } from '../comun/fotos.js'

/** Parte de una lámpara que ya existe y la lleva al taller. */
export function parteDe(d, { nombre = '', padre = null, mueve = true } = {}) {
  app.padre = padre
  app.autores = ''
  cambiaMia(d, { de: 'parte' })
  if (app.aqui === 'taller') app.escena?.pon(d)
  else if (mueve) $('#taller').scrollIntoView()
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
  const t = e.target.closest('.lamina .tintas button')
  if (t) {
    const s = t.closest('.lamina')
    app.elegido[s.id] = t.dataset.color
    $$('.tintas button', s).forEach((b) => ((b.tabIndex = b === t ? 0 : -1), b.setAttribute('aria-checked', b === t)))
    $('[data-cual]', s).textContent = nombreColor(t.dataset.color)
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
