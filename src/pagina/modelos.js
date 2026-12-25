/* Las lámparas del estudio: qué es, cuánto cuesta, de qué color y un botón para llevársela */
import { ALTO_BASE, COLORES, altoDe, codifica, dibujo, radioBase, resuelve } from '../../motor/index.js'
import { app, cambiaMia, di, disenoDe, modeloDe, oye } from './app.js'
import { abrePedido, alaCaja } from './pedido.js'
import { abreFotos } from './fotos.js'
import { FOTOS } from '../cuaderno/tanda.js'
import { HOJAS, enVivo, hojaDe, irA, marca, mideSecciones, rampa, tine } from './coreografia.js'
import { $, $$, cm, escapa, pesos, vibra } from './util.js'
import { suena } from './sonido.js'

export const nombreColor = (id) => app.tienda.colores.find((c) => c.id === id)?.nombre || COLORES.find((c) => c.id === id)?.nombre || id
const plastico = (id) => app.tienda.colores.find((c) => c.id === id)?.plastico || '#999'
export const botonTinta = (id, si) => `<button type="button" role="radio" aria-checked="${si}" aria-label="${escapa(nombreColor(id))}" tabindex="${si ? 0 : -1}" data-color="${id}" style="--c:${plastico(id)}"></button>`

// ── La foto de verdad, del color que escogiste ──
const DE_QUE_COLOR = { 'mod02-completa': 'purpura', 'mod02-detalle-1': 'purpura', 'mod02-detalle-2': 'gris' }
const colorDeFoto = (f) => DE_QUE_COLOR[f] || /-(gris|rosa|azul|naranja|purpura|blanco)\b/.exec(f)?.[1] || null
const enEseColor = (m, color) => m.fotos.find((f) => colorDeFoto(f) === color && f.includes('completa')) || m.fotos.find((f) => colorDeFoto(f) === color)
export const fotoPara = (m, color) => enEseColor(m, color) || m.fotos[0]
const colorDice = (f) => (colorDeFoto(f) ? nombreColor(colorDeFoto(f)).toLowerCase() : '')
const diceFoto = (f) => (colorDeFoto(f) ? `en ${colorDice(f)}` : 'en su lugar')

/** El contorno de una lámpara, para su pestaña. Todas a la misma escala: así se ve cuál es más grande. */
function silueta(d) {
  const zb = ALTO_BASE[d.base]
  const [a, c] = dibujo(d, { meridianos: 0, nv: 30 }).map((l) => l.pts.map(([x, y]) => [x, -(y + zb)]))
  const pon = (P) => P.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`).join('L')
  const r = radioBase(d) * 0.95
  const base = d.base === 'patas' ? `M${-r * 0.8} ${-zb}L${-r} 0h9L${-r * 0.5} ${-zb}zM${r * 0.8} ${-zb}L${r} 0h-9L${r * 0.5} ${-zb}z` : `M${-r} ${-zb + 4}h${2 * r}v${zb - 4}h${-2 * r}z`
  return `<svg viewBox="-112 -280 224 284" aria-hidden="true"><path d="M${pon(a)}L${pon([...c].reverse())}z"/><path d="${base}" class="base"/></svg>`
}

export function pintaModelos() {
  const M = app.modelos
  const orden = (id) => app.tienda.colores.findIndex((c) => c.id === id)
  const trae = app.tienda.textos.trae
  $('#modelos').innerHTML = M.map((m, i) => {
    const agotada = m.existencias === 0
    const color = app.elegido[m.id]
    const foto = m.fotos.length && fotoPara(m, color)
    const mide = m.diseno ? `Mide ${cm(altoDe(m.diseno) + ALTO_BASE[m.diseno.base])} cm.` : ''
    return `<article class="ficha pagina${m.diseno ? '' : ' sin-forma'}${m.id === app.aqui ? ' va' : ''}" id="${m.id}" aria-labelledby="t-${m.id}"><div class="pie">
      ${foto ? `<button class="polaroid" type="button" data-fotos="${m.id}" data-foto="${escapa(foto)}" style="--g:${[-4, 3.5, -3, 4, -3.5][i % 5]}deg" aria-label="Ver la foto de la ${escapa(m.nombre)}"><img src="${m.diseno ? chicaDe(foto) : fotoDe(foto)}" alt="" width="300" height="400"><i>${escapa(colorDice(foto))}</i></button>` : ''}
      <h2 id="t-${m.id}">${escapa(m.nombre)}</h2>
      <p class="precio">${pesos(m.centavos)}</p>
      <p class="dice">${[escapa(m.dice), mide, escapa(trae || '')].filter(Boolean).join(' ')}</p>
      <div class="eleccion">${m.colores.length > 1 ? `<div class="tintas" role="radiogroup" aria-label="Color de la ${escapa(m.nombre)}">${[...m.colores].sort((x, y) => orden(x) - orden(y)).map((c) => botonTinta(c, c === color)).join('')}</div>` : ''}
        <p class="cual"><span data-cual>${m.colores.length ? escapa(nombreColor(color)) : ''}</span>${m.existencias > 0 ? `<span class="quedan">${m.existencias === 1 ? 'queda una' : `quedan ${m.existencias}`}</span>` : ''}</p></div>
      <button class="sello" type="button" data-compra="${m.id}"${agotada ? ' disabled' : ''}>${agotada ? 'Se acabó' : 'La quiero'}</button>
    </div></article>`
  }).join('')
  $('#numeros').innerHTML = M.map((m) => `<a href="#${m.id}" aria-label="${escapa(m.nombre)}">${m.diseno ? silueta(m.diseno) : escapa(m.nombre.slice(0, 2))}</a>`).join('')
  marca(app.aqui)
  if (!app.cuaderno) pintaFijas()
  mideSecciones()
}
/** Sin tarjeta de video cada hoja es una foto, ya con su color. */
function pintaFijas() {
  for (const m of app.modelos) {
    const h = hojaDe(m.id) ?? { 'mod-01': 1, 'mod-02': 2, 'mod-03': 3, 'mod-04': 4, 'mod-05': 5 }[m.id]
    if (h) $('#' + m.id).insertAdjacentHTML('afterbegin', `<picture class="fija"><source srcset="${FOTOS}alta/${HOJAS[h]}.jpg" media="(max-aspect-ratio: 19/20)"><img src="${FOTOS}ancha/${HOJAS[h]}.jpg" alt="" loading="lazy"></picture>`)
  }
}
export { fotoDe } from '../comun/fotos.js'
import { chicaDe, fotoDe } from '../comun/fotos.js'

/** Parte de una lámpara que ya existe y la lleva al taller. */
export function parteDe(d, { nombre = '', padre = null, mueve = true } = {}) {
  app.padre = padre
  app.codigoPadre = padre ? codifica(d) : null
  app.autores = ''
  cambiaMia(d, { de: 'parte' })
  di('parte', d)
  if (mueve) irA('tuya')
}

/** La que está en el taller, para la caja. Si salió de la de alguien y no se le movió nada, sigue siendo de quien la dibujó. */
export function laMia() {
  const codigo = codifica(app.mio)
  return { tipo: 'medida', codigo, nombre: app.nombre.trim(), diseno_id: app.padre || null, autores: app.autores, ajena: Boolean(app.padre) && codigo === app.codigoPadre }
}

/** El mundo entero toma el color de la lámpara, desde el foco hacia afuera. */
export function pintaDe(id, { ya = false } = {}) {
  const h = hojaDe(id)
  if (h === undefined || enVivo(id)) return
  app.cuaderno?.color(h, rampa(app.elegido[id]), { ya, muestra: plastico(app.elegido[id]) })
}

document.addEventListener('click', (e) => {
  const parte = e.target.closest('[data-parte]')
  if (parte) {
    const id = parte.dataset.parte
    // lo que ya le habías grabado se queda
    parteDe(app.dibujada && app.mio?.grabado ? resuelve({ ...disenoDe(id), grabado: app.mio.grabado }) : disenoDe(id))
    $$('.miniaturas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.parte === id))
  }
  const compra = e.target.closest('[data-compra]')
  if (compra) {
    const m = modeloDe(compra.dataset.compra)
    alaCaja({ tipo: 'modelo', modelo: m.id, color: app.elegido[m.id] })
    abrePedido()
  }
  const fotos = e.target.closest('[data-fotos]')
  if (fotos) {
    const todas = fotos.dataset.fotos === 'todas'
    const m = todas ? null : modeloDe(fotos.dataset.fotos)
    const F = todas ? app.modelos.flatMap((q) => q.fotos.slice(0, 2).map((f) => ({ f, de: q }))) : m.fotos.map((f) => ({ f, de: m }))
    abreFotos(F.map(({ f, de }) => ({ f, id: de.id, nombre: de.nombre, dice: diceFoto(f), color: colorDeFoto(f) })), { empieza: todas ? 0 : Math.max(0, m.fotos.indexOf(fotos.dataset.foto)), desde: todas ? null : fotos })
  }
  const t = e.target.closest('.ficha .tintas button')
  if (t) {
    const s = t.closest('.ficha')
    app.elegido[s.id] = t.dataset.color
    $$('.tintas button', s).forEach((b) => ((b.tabIndex = b === t ? 0 : -1), b.setAttribute('aria-checked', b === t)))
    $('[data-cual]', s).textContent = nombreColor(t.dataset.color)
    const m = modeloDe(s.id)
    const p = $('.polaroid', s)
    const f = enEseColor(m, t.dataset.color) // si no hay de ese color se queda la que estaba, que ya dice de cuál es
    if (p && f) {
      p.dataset.foto = f
      $('img', p).src = m.diseno ? chicaDe(f) : fotoDe(f)
      $('i', p).textContent = colorDice(f)
    }
    pintaDe(s.id)
    tine(s.id)
    if (enVivo(s.id)) di('cerca', s.id)
    suena.tope()
    vibra(6)
  }
})
oye('tienda', pintaModelos)
