/* La repisa: las lámparas que la gente hizo públicas. Están apagadas, y cada quien le prende la luz a las que le gustan.
   Aquí está lo que se trae y lo que se toca; cómo se pinta está en vitrina.js. */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/index.js'
import { app, di, oye } from './app.js'
import { irA } from './coreografia.js'
import { abreManda } from './manda.js'
import { parteDe } from './modelos.js'
import { abrePedido, alaCaja } from './pedido.js'
import { suena } from './sonido.js'
import { $, $$, avisa, calma, escapa, memoria, pesos, vibra, visitante } from './util.js'
import { K, ajusta, anda, entra, prepara, retrato, revela, sale, traeFotos } from './vitrina.js'

const seccion = $('#repisa')
const TANDA = 24 // cuántas se piden de una vez
const mios = () => memoria.lee('gustos', []) || []
/** La del taller, si todavía no está aquí. */
const hizoUna = () => app.dibujada && Boolean(memoria.lee('mia')?.d)
const porPoner = () => (hizoUna() && !(memoria.lee('publicas', {}) || {})[L.codifica(app.mio)] ? L.codifica(app.mio) : null)
const esMia = (l) => Object.values(memoria.lee('publicas', {}) || {}).some((x) => x.id === l.id)

// ── Una tabla ──
const tablas = []
const ascua = (l) => (l.g ? Math.min(0.34, 0.07 * Math.log2(1 + l.g)) : 0) // aunque tú no la hayas prendido, se nota cuáles prenden los demás
const suLuz = (l) => (mios().includes(l.id) || esMia(l) ? 1 : ascua(l))
const nombreDe = (l) => l.n || 'Sin nombre'
const cuantos = (g) => (g ? `${g} ${g === 1 ? 'la prendió' : 'la prendieron'}` : 'préndela tú')
const abajoDe = (l) => (esMia(l) ? (l.g ? `la tuya, ${cuantos(l.g)}` : 'es la tuya') : cuantos(l.g))
const AQUI_VA = '<svg viewBox="0 0 120 170" aria-hidden="true"><path d="M45 160c-2-16 0-24-2-34-14-20-24-40-16-66 5-18 14-34 13-46l40 0c-1 12 9 28 14 46 8 26-3 46-17 66-1 10 0 18-1 34z"/></svg>'

const suColor = (d) => d.colores[Math.floor((d.colores.length - 1) / 2)]

function ponLugar(t, q) {
  const li = document.createElement('li')
  li.className = q.libre ? 'lugar libre' : 'lugar'
  const { l } = q
  const quien = l && `${escapa(nombreDe(l))}${l.a ? `, de ${escapa(l.a)}` : ''}`
  li.innerHTML = `<div class="vitrina"><canvas width="0" height="0" aria-hidden="true"></canvas></div>${l ? `<button type="button" class="prende" aria-pressed="${suLuz(l) === 1}" aria-label="${esMia(l) ? 'Ver la tuya, ' + quien : 'Prenderle la luz a ' + quien}"></button>
    <button type="button" class="papelito" data-ver aria-label="Ver de cerca ${quien}"><b>${escapa(nombreDe(l))}</b>${l.a ? `<span>de ${escapa(l.a)}</span>` : ''}<small>${abajoDe(l)}</small></button>` : q.libre ? `<button type="button" class="aqui-va" data-mia>${AQUI_VA}<span></span></button>` : ''}`
  if (!l && !q.libre) li.setAttribute('aria-hidden', 'true')
  // donde va la tuya ya está su luz, nomás falta la lámpara
  Object.assign(q, { li, c: $('canvas', li), ve: false, luz: l ? suLuz(l) : q.libre ? (t.hay ? 0.4 : 0.85) : 0, color: 'naranja' })
  // no se dice que es opaca (`alpha: false`): el navegador deja de pintar lo de atrás, y con el lienzo 3D del gato hace esa cuenta de cabeza y le borra la punta
  q.x = q.c.getContext('2d')
  if (l) {
    const d = L.descifra(l.c)
    if (d) q.color = suColor(d)
  }
  li.__t = [t, t.lugares.push(q) - 1]
  t.ol.append(li)
  ojo.observe(li)
}
/** `t.hay`: cuántas hay en total. Se traen por tandas, conforme se llega al final. */
function siguen(t, lista) {
  for (const l of lista) ponLugar(t, { l })
  t.van += lista.length
  if (t.van < t.hay && lista.length) return
  t.van = t.hay
  ponLugar(t, { libre: true })
  // en pantallas anchas la tabla sigue de orilla a orilla
  const caben = Math.ceil(t.ol.clientWidth / (t.lugares[0].li.offsetWidth || 170))
  while (t.lugares.length < caben) ponLugar(t, {})
}
function armaTabla(ol, orden, { hay, lamparas }, corre, conGato) {
  for (const li of ol.children) ojo.unobserve(li)
  ol.textContent = ''
  const t = { ol, orden, hay, van: 0, lugares: [], corre }
  if (conGato) ponLugar(t, { gato: true })
  siguen(t, lamparas)
  ajusta(t.lugares[0].li.clientWidth)
  tablas.push(t)
  const f = $(`.flechas[data-de="${ol.id}"]`)
  requestAnimationFrame(() => (f.hidden = ol.scrollWidth < ol.clientWidth + 8))
}
async function masDe(t) {
  if (t.van >= t.hay || t.trayendo) return
  t.trayendo = true
  try {
    siguen(t, (await datos.repisa(t.orden, t.van)).lamparas)
  } catch {}
  t.trayendo = false
}
/** Solo se pinta lo que se ve, y lo que sale de la vista suelta su memoria. */
const ojo = new IntersectionObserver((E) => {
  repintaBoton()
  for (const e of E) {
    const [t, i] = e.target.__t
    const q = t.lugares[i]
    if (q.ve === e.isIntersecting) continue
    q.ve = e.isIntersecting
    if (!q.ve) {
      sale(q)
      continue
    }
    if (q.libre) invita(q)
    entra(t, i, q.l ? q.l.c : q.libre ? porPoner() : null)
    if (q.l && i >= t.lugares.length - 6) masDe(t)
  }
  vigila()
}, { rootMargin: '120px 160px' })
function invita(q) {
  const si = porPoner()
  $('span', q.li).innerHTML = si ? '¿pones<br>la tuya?' : 'aquí va<br>la tuya'
  q.li.classList.toggle('con-la-mia', !!si)
  q.color = si ? suColor(app.mio) : 'naranja'
}
const repintaBoton = () => ($('#a-la-repisa').textContent = porPoner() ? 'Poner la mía' : hizoUna() ? 'Dibujar otra' : 'Dibujar la mía')
addEventListener('resize', () => {
  if (!tablas.length || !ajusta(tablas[0].lugares[0].li.clientWidth)) return
  for (const t of tablas) t.lugares.forEach((q, i) => {
    if (!q.ve) return
    sale(q)
    entra(t, i, q.l ? q.l.c : q.libre ? porPoner() : null)
  })
  vigila()
})
// el gato mueve la cola a ocho por segundo, y nada más mientras se ve
let reloj = 0
function vigila() {
  const G = tablas.flatMap((t) => t.lugares).filter((q) => q.anima)
  clearInterval(reloj)
  reloj = 0
  if (G.length && !calma) reloj = setInterval(() => document.hidden || G.forEach((q) => q.anima?.()), 125)
}

// ── Traerla ──
let pedida = null
const abreRepisa = ({ otra = false } = {}) => (pedida = pedida && !otra ? pedida : trae())
async function trae() {
  try {
    await traeFotos()
    const A = await datos.repisa('gustos', 0, TANDA)
    const dos = A.hay > 4 // con poquitas, una sola tabla
    const B = dos && (await datos.repisa('nuevas', 0, TANDA))
    const ol = $('#repisa-queridas')
    if (!tablas.length) {
      ol.innerHTML = '<li class="lugar"></li>'
      const D = [...A.lamparas, ...(B?.lamparas || [])].map((l) => L.descifra(l.c)).filter(Boolean)
      await prepara(ol.firstChild.clientWidth, new Set(['naranja', ...D.map(suColor)]))
    }
    tablas.length = 0
    $('#repisa-dice').textContent = A.hay ? 'Estas las dibujó la gente. Toca la que te guste y préndele la luz.' : 'Aquí van las que dibuje la gente. Todavía no hay ninguna, la primera puede ser la tuya.'
    $$('#repisa h3').forEach((h) => (h.hidden = !dos))
    $('#repisa-otra').hidden = !dos
    armaTabla(ol, 'gustos', A, 0, true)
    await new Promise(requestAnimationFrame)
    if (dos) armaTabla($('#repisa-nuevas'), 'nuevas', B, 3, false)
    seccion.classList.add('lista')
  } catch (e) {
    pedida = null
    $('#repisa-dice').textContent = 'No se pudo traer la repisa, inténtalo más tarde.'
    console.warn(e)
  }
}
new IntersectionObserver((E, o) => E.some((e) => e.isIntersecting) && (o.disconnect(), abreRepisa()), { rootMargin: '1400px 0px' }).observe(seccion)

/** La que acaban de poner: la página te lleva y la ves prenderse en su lugar. */
oye('publicada', async (r) => {
  if (!r) return void (pedida && abreRepisa({ otra: true }))
  await abreRepisa({ otra: true })
  const [t, i, q] = [...tablas].reverse().flatMap((t) => t.lugares.map((q, i) => [t, i, q])).find(([, , q]) => q.l?.id === r.id) || []
  if (!q) return
  anda(t, i, 0, 0)
  irA('repisa', { ya: true })
  q.li.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  setTimeout(() => {
    anda(t, i, 1, 900)
    suena.luz(1)
    vibra([12, 60, 20])
    $('.papelito', q.li).focus({ preventScroll: true })
  }, calma ? 0 : 900)
})

// ── Prenderla ──
const todas = (id) => tablas.flatMap((t) => t.lugares.map((q, i) => [t, i, q])).filter(([, , q]) => q.l?.id === id)
async function prende(l) {
  const si = !mios().includes(l.id)
  const pon = (si, g) => {
    const lista = mios().filter((i) => i !== l.id)
    memoria.pon('gustos', si ? [...lista, l.id] : lista)
    l.g = g
    for (const [t, i, q] of todas(l.id)) {
      q.l.g = g
      $('.prende', q.li).setAttribute('aria-pressed', si)
      $('small', q.li).textContent = abajoDe(q.l)
      anda(t, i, suLuz(q.l), si ? 620 : 260)
    }
  }
  const antes = l.g
  pon(si, Math.max(0, antes + (si ? 1 : -1)))
  if (si) suena.luz(l.g)
  else suena.tope()
  vibra(si ? [8, 40, 14] : 6)
  try {
    const r = await datos.gusta(l.id, visitante())
    pon(r.puesto, r.gustos)
  } catch (e) {
    pon(!si, antes)
    avisa(e.message)
  }
}

// ── De cerca ──
const hoja = $('#de-repisa')
function abre(l) {
  const d = L.descifra(l.c)
  if (!d) return
  hoja.__l = l
  escribe(l, d)
  if (!hoja.open) hoja.showModal()
  suena.papel()
  datos.lampara(l.id).then((x) => x && (x.padre || x.hijas) && hoja.__l === l && escribe(l, d, x)).catch(() => {})
}
function escribe(l, d, x) {
  const si = mios().includes(l.id)
  const mia = esMia(l)
  hoja.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button><canvas width="10" height="10" aria-hidden="true"></canvas>
    <div class="dice"><h2 id="t-de-repisa" tabindex="-1" autofocus>${escapa(nombreDe(l))}</h2><p>${mia ? 'Es la tuya' : l.a ? `De ${escapa(l.a)}` : 'De alguien que no dijo quién'}. ${l.g ? `Ya ${cuantos(l.g)}.` : 'Todavía nadie la prende.'}${l.p ? ` Es la luz ${l.p} del Skullcat.` : ''}${x?.padre ? ` Salió de «${escapa(x.padre.nombre || 'otra')}».` : ''}${x?.hijas ? ` De ella ${x.hijas === 1 ? 'salió una' : `salieron ${x.hijas}`}.` : ''}</p>
    <div class="fila"><button class="sello" type="button" data-r="quiero">La quiero por ${pesos(L.precio(d, app.tienda.tarifas).centavos)}</button><button class="raya" type="button" data-r="parte">Partir de esta</button></div>
    <div class="fila chicos">${mia ? '' : `<button class="liga" type="button" data-r="luz" aria-pressed="${si}">${si ? 'Apagarla' : 'Prenderle la luz'}</button>`}<button class="liga" type="button" data-r="manda">Mandarla</button>${mia ? '<button class="liga" type="button" data-r="guarda">Hacerla privada</button>' : '<button class="liga" type="button" data-r="reporta">Reportarla</button>'}</div></div>`
  // primero la que ya está, y encima la fina
  for (const k of [K, 3]) retrato(l.c, k).then((r) => {
    const c = $('canvas', hoja)
    if (!r || !c || hoja.__l !== l || c.width > r.w) return
    revela(r.prendida, r, c)
    c.style.setProperty('--luz', L.colorDe(d.colores[0]).luz)
    c.classList.add('ya')
  })
}
hoja.addEventListener('click', async (e) => {
  if (e.target === hoja || e.target.closest('[data-cierra]')) return hoja.close()
  const l = hoja.__l
  const r = e.target.closest('[data-r]')?.dataset.r
  if (!r) return
  if (r === 'quiero') {
    hoja.close()
    alaCaja({ tipo: 'medida', codigo: l.c, nombre: l.n, diseno_id: esMia(l) ? null : l.id, ajena: !esMia(l) })
    abrePedido()
  } else if (r === 'parte') {
    hoja.close()
    parteDe(L.resuelve(L.descifra(l.c)), { padre: l.id })
  } else if (r === 'manda') {
    hoja.close()
    abreManda(L.descifra(l.c), { nombre: l.n })
  } else if (r === 'luz') {
    await prende(l)
    const si = mios().includes(l.id)
    e.target.textContent = si ? 'Apagarla' : 'Prenderle la luz'
    e.target.setAttribute('aria-pressed', si)
  } else if (r === 'guarda') {
    if (await app.guardala(l.c)) hoja.close()
  } else if (r === 'reporta') e.target.parentElement.innerHTML = '<span>¿Qué tiene?</span><button class="liga" type="button" data-r="grosero">Es grosera</button><button class="liga" type="button" data-r="datos">Trae datos de alguien</button><button class="liga" type="button" data-r="copia">Es una copia</button>'
  else {
    await datos.reporta(l.id, visitante(), r).catch(() => {})
    hoja.close()
    avisa('Gracias, la vamos a revisar.')
  }
})
seccion.addEventListener('click', (e) => {
  const b = e.target.closest('[data-corre]')
  if (b) {
    const ol = $('#' + b.parentElement.dataset.de)
    return ol.scrollBy({ left: +b.dataset.corre * ol.clientWidth * 0.7, behavior: calma ? 'auto' : 'smooth' })
  }
  if (e.target.closest('[data-mia]') || e.target.closest('#a-la-repisa')) return porPoner() ? app.publicala() : irA('tuya')
  const li = e.target.closest('.lugar')
  const l = li && li.__t[0].lugares[li.__t[1]].l
  if (!l) return
  if (e.target.closest('[data-ver]') || esMia(l)) abre(l)
  else prende(l)
})
/** Para las pruebas. */
app.repisa = { tablas, abre: abreRepisa }
di('repisa')
