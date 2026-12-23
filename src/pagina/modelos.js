/* Las lámparas del estudio: qué es, cuánto cuesta, de qué color y un botón para llevársela */
import { ALTO_BASE, COLORES, altoDe } from '../../motor/index.js'
import { app, cambiaMia, di, disenoDe, modeloDe, oye } from './app.js'
import { abrePedido, alaCaja } from './pedido.js'
import { abreFotos } from './fotos.js'
import { HOJAS, enVivo, hojaDe, irA, marca, mideSecciones, rampa, tine } from './coreografia.js'
import { $, $$, cm, escapa, pesos, vibra } from './util.js'
import { suena } from './sonido.js'

export const nombreColor = (id) => app.tienda.colores.find((c) => c.id === id)?.nombre || COLORES.find((c) => c.id === id)?.nombre || id
const plastico = (id) => app.tienda.colores.find((c) => c.id === id)?.plastico || '#999'
export const botonTinta = (id, si) => `<button type="button" role="radio" aria-checked="${si}" aria-label="${escapa(nombreColor(id))}" tabindex="${si ? 0 : -1}" data-color="${id}" style="--c:${plastico(id)}"></button>`

export function pintaModelos() {
  const M = app.modelos
  $('#modelos').innerHTML = M.map((m, i) => {
    const agotada = m.existencias === 0
    return `<article class="ficha pagina${m.id === app.aqui ? ' va' : ''}" id="${m.id}" aria-labelledby="t-${m.id}"><div class="pie">
      ${m.fotos.length ? `<button class="polaroid" type="button" data-fotos="${m.id}" style="--g:${[-4, 3.5, -3, 4, -3.5][i % 5]}deg" aria-label="Fotos de la ${escapa(m.nombre)} en un cuarto de verdad"><img src="${m.diseno ? chicaDe(m.fotos[0]) : fotoDe(m.fotos[0])}" alt="" width="120" height="160" loading="lazy" decoding="async"></button>` : ''}
      <div class="que"><h2 id="t-${m.id}">${escapa(m.nombre)}</h2>
        <p class="dice">${escapa(m.dice)}${m.diseno ? ` Mide ${cm(altoDe(m.diseno) + ALTO_BASE[m.diseno.base])} cm.` : ''}</p></div>
      <p class="precio">${pesos(m.centavos)}</p>
      <div class="eleccion">${m.colores.length > 1 ? `<div class="tintas" role="radiogroup" aria-label="Color de la ${escapa(m.nombre)}">${m.colores.map((c) => botonTinta(c, c === app.elegido[m.id])).join('')}</div>` : ''}
        <p class="cual"><span data-cual>${m.colores.length ? escapa(nombreColor(app.elegido[m.id])) : ''}</span>${m.existencias > 0 ? `<span class="quedan">${m.existencias === 1 ? 'queda una' : `quedan ${m.existencias}`}</span>` : ''}</p></div>
      <button class="sello" type="button" data-compra="${m.id}"${agotada ? ' disabled' : ''}>${agotada ? 'Se acabó' : 'La quiero'}</button>
    </div></article>`
  }).join('')
  $('#numeros').innerHTML = M.map((m) => `<a href="#${m.id}" aria-label="${escapa(m.nombre)}">${escapa(m.nombre.match(/\d+/)?.[0].replace(/^0/, '') || m.nombre.slice(0, 2))}</a>`).join('')
  marca(app.aqui)
  if (!app.cuaderno) pintaFijas()
  mideSecciones()
}
/** Sin tarjeta de video cada hoja es una foto, ya con su color. */
function pintaFijas() {
  for (const m of app.modelos) {
    const h = hojaDe(m.id) ?? { 'mod-01': 1, 'mod-02': 2, 'mod-03': 3, 'mod-04': 4, 'mod-05': 5 }[m.id]
    if (h) $('#' + m.id).insertAdjacentHTML('afterbegin', `<picture class="fija"><source srcset="./cuaderno/alta/${HOJAS[h]}.jpg" media="(max-aspect-ratio: 19/20)"><img src="./cuaderno/ancha/${HOJAS[h]}.jpg" alt="" loading="lazy"></picture>`)
  }
}
export { fotoDe } from '../comun/fotos.js'
import { chicaDe, fotoDe } from '../comun/fotos.js'

/** Parte de una lámpara que ya existe y la lleva al taller. */
export function parteDe(d, { nombre = '', padre = null, mueve = true } = {}) {
  app.padre = padre
  app.autores = ''
  cambiaMia(d, { de: 'parte' })
  di('parte', d)
  if (mueve) irA('tuya')
}

/** El mundo entero toma el color de la lámpara, desde el foco hacia afuera. */
export function pintaDe(id, { ya = false } = {}) {
  const h = hojaDe(id)
  if (h === undefined || enVivo(id)) return
  app.cuaderno?.color(h, rampa(app.elegido[id]), { ya })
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
  if (fotos) abreFotos(fotos.dataset.fotos === 'todas' ? { nombre: 'Skullcat', fotos: app.modelos.flatMap((m) => m.fotos.slice(0, 2)) } : modeloDe(fotos.dataset.fotos))
  const t = e.target.closest('.ficha .tintas button')
  if (t) {
    const s = t.closest('.ficha')
    app.elegido[s.id] = t.dataset.color
    $$('.tintas button', s).forEach((b) => ((b.tabIndex = b === t ? 0 : -1), b.setAttribute('aria-checked', b === t)))
    $('[data-cual]', s).textContent = nombreColor(t.dataset.color)
    pintaDe(s.id)
    tine(s.id)
    if (enVivo(s.id)) di('cerca', s.id)
    suena.tope()
    vibra(6)
  }
})
oye('tienda', pintaModelos)
