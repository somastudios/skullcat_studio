/* La repisa: las lámparas que la gente hizo públicas. Están apagadas, y cada quien le prende la luz a las que le gustan.
   La pared y la tabla son una foto; lo que alumbra una lámpara es otra, sin color, y aquí se suman las que estén prendidas, cada una del suyo. */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/index.js'
import { P, RAMPAS, S, papelDe, rampaDe } from '../cuaderno/tinte.js'
import { app, di, oye } from './app.js'
import { irA } from './coreografia.js'
import { abreManda } from './manda.js'
import { parteDe } from './modelos.js'
import { abrePedido, alaCaja } from './pedido.js'
import { suena } from './sonido.js'
import { $, $$, avisa, calma, escapa, memoria, pesos, vibra, visitante } from './util.js'

const seccion = $('#repisa')
const LUGAR = 8.2 / 3 // lo que mide de ancho el lugar de cada lámpara, en decímetros
const [ABAJO, ARRIBA] = [-1.15, 4.85] // de dónde a dónde llega la foto
const PISO = -0.18 // dónde se paran
const FOTO = 110 // pixeles por decímetro en la foto
const TANDA = 24 // cuántas se piden de una vez
const K = 1.5 // pixeles por milímetro de cada retrato
const esperaFoto = (src) => new Promise((ya, no) => { const i = new Image(); i.onload = () => ya(i); i.onerror = no; i.src = src })
const mios = () => memoria.lee('gustos', []) || []
/** La del taller, si todavía no está aquí. */
const hizoUna = () => app.dibujada && Boolean(memoria.lee('mia')?.d)
const porPoner = () => (hizoUna() && !(memoria.lee('publicas', {}) || {})[L.codifica(app.mio)] ? L.codifica(app.mio) : null)
const esMia = (l) => Object.values(memoria.lee('publicas', {}) || {}).some((x) => x.id === l.id)

// ── Los retratos: se pintan en otro hilo, y se guardan los últimos ──
let hilo
let n = 0
const espera = new Map()
function pinta(codigo, k) {
  return new Promise((ya) => {
    if (hilo === undefined) {
      try {
        hilo = new Worker(new URL('./retratos.js', import.meta.url), { type: 'module' })
        hilo.onmessage = ({ data }) => { espera.get(data.n)?.ya(data.r); espera.delete(data.n) }
        hilo.onerror = () => { // sin otro hilo se pintan aquí, de a una
          hilo = null
          for (const x of espera.values()) aqui(x.codigo, x.k).then(x.ya)
          espera.clear()
        }
      } catch {
        hilo = null
      }
    }
    if (!hilo) return void aqui(codigo, k).then(ya)
    espera.set(++n, { ya, codigo, k })
    hilo.postMessage({ n, codigo, k })
  })
}
let cola = Promise.resolve()
const aqui = (codigo, k) => (cola = cola.then(async () => {
  await new Promise((r) => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)))
  const { retrata } = await import('./retrato.js')
  const d = L.descifra(codigo)
  return d && retrata(d, k)
}))
const aLienzo = (px, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); return c }
const guardados = new Map() // código → promesa. Del más viejo al más nuevo, y nada más los que caben en un teléfono
function retrato(codigo, k = K) {
  const cual = codigo + k
  let r = guardados.get(cual)
  guardados.delete(cual)
  r ||= pinta(codigo, k).then((x) => x && { w: x.w, h: x.h, cx: x.cx, pie: x.pie, prendida: aLienzo(x.prendida, x.w, x.h), apagada: aLienzo(x.apagada, x.w, x.h) })
  guardados.set(cual, r)
  if (guardados.size > 18) guardados.delete(guardados.keys().next().value)
  return r
}

// ── Lo que alumbra cada color ──
let fondo
let luz
let gatito
const parches = new Map()
const PASOS = [0, 0.15, 0.35, 0.6, 0.8, 0.93, 1]
const deDia = (l) => (l / (l + S)) ** P
function parche(color) {
  if (parches.has(color)) return parches.get(color)
  const R = papelDe(RAMPAS[color] || rampaDe(L.colorDe(color).luz))
  const c = document.createElement('canvas')
  c.width = luz.width
  c.height = luz.height
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(luz, 0, 0)
  const im = x.getImageData(0, 0, c.width, c.height)
  const T = new Uint8ClampedArray(1024)
  for (let v = 0; v < 256; v++) {
    let i = 1
    while (i < 6 && PASOS[i] < v / 255) i++
    const f = (v / 255 - PASOS[i - 1]) / (PASOS[i] - PASOS[i - 1])
    for (let j = 0; j < 3; j++) T[v * 4 + j] = (R[i - 1][j] + (R[i][j] - R[i - 1][j]) * f) * Math.min(1, v / 14)
  }
  for (let i = 0; i < im.data.length; i += 4) { const v = im.data[i] * 4; im.data[i] = T[v]; im.data[i + 1] = T[v + 1]; im.data[i + 2] = T[v + 2] }
  x.putImageData(im, 0, 0)
  parches.set(color, c)
  return c
}

// ── Una tabla ──
const tablas = []
const ascua = (l) => (l.g ? Math.min(0.34, 0.07 * Math.log2(1 + l.g)) : 0) // aunque tú no la hayas prendido, se nota cuáles prenden los demás
const suLuz = (l) => (mios().includes(l.id) || esMia(l) ? 1 : ascua(l))
function pintaLugar(t, i) {
  const q = t.lugares[i]
  if (!q?.ve || !fondo || !q.c.width) return
  const { c, x } = q
  const e = c.width / LUGAR // pixeles por decímetro aquí
  const y = (v) => (ARRIBA - v) * e
  x.globalCompositeOperation = 'source-over'
  x.globalAlpha = 1
  const paso = fondo.width / 6
  x.drawImage(fondo, ((i + t.corre) % 6) * paso, 0, paso, fondo.height, 0, 0, c.width, c.height)
  // la de junto también alumbra aquí
  x.globalCompositeOperation = 'screen'
  for (let j = Math.max(0, i - 2); j <= Math.min(t.lugares.length - 1, i + 2); j++) {
    const o = t.lugares[j]
    if (!o.luz) continue
    x.globalAlpha = o.luz
    const w = 10 * e
    x.drawImage(parche(o.color), (j - i + 0.5) * LUGAR * e - w / 2, 0, w, c.height)
  }
  x.globalCompositeOperation = 'source-over'
  x.globalAlpha = 1
  // la pared se pierde hacia arriba, en lo oscuro de la sección
  const sube = x.createLinearGradient(0, 0, 0, c.height * 0.27)
  sube.addColorStop(0, 'rgb(7 6 10)')
  sube.addColorStop(1, 'rgb(7 6 10 / 0)')
  x.fillStyle = sube
  x.fillRect(0, 0, c.width, c.height * 0.27)
  if (q.r) {
    const k = e / 100 / K
    const s = x.createRadialGradient(0, 0, 0, 0, 0, 1)
    s.addColorStop(0, `rgb(0 0 0 / ${0.62 * (1 - q.luz) * q.sale})`)
    s.addColorStop(1, 'rgb(0 0 0 / 0)')
    x.save()
    x.translate(c.width / 2, y(PISO) + 0.03 * e)
    x.scale(0.78 * e, 0.17 * e)
    x.fillStyle = s
    x.fillRect(-1, -1, 2, 2)
    x.restore()
    const [X, Y] = [c.width / 2 - q.r.cx * k, y(PISO) - q.r.pie * k]
    x.globalAlpha = q.sale * (q.libre ? 0.6 : 1)
    x.drawImage(q.r.apagada, X, Y, q.r.w * k, q.r.h * k)
    x.globalAlpha = q.sale * Math.min(1, q.luz * 1.25)
    if (q.luz && !q.libre) x.drawImage(q.r.prendida, X, Y, q.r.w * k, q.r.h * k)
    x.globalAlpha = 1
  } else if (q.gato) {
    const [w, h] = [gatito.width / 8, gatito.height / 2]
    const k = e / FOTO
    const f = calma ? 0 : Math.floor(performance.now() / 125) % 16
    x.drawImage(gatito, (f % 8) * w, (f >> 3) * h, w, h, c.width * 0.5 - w * k * 0.44, y(PISO + 0.03) - h * k * 0.955, w * k, h * k)
  }
}
/** Pinta un lugar y a sus vecinos, que es hasta donde llega su luz. */
const alrededor = (t, i) => { for (let j = i - 2; j <= i + 2; j++) if (t.lugares[j]) pintaLugar(t, j) }
function anda(t, i, prop, hasta, ms = 420) {
  const q = t.lugares[i]
  const de = q[prop]
  if (calma || Math.abs(hasta - de) < 0.01) return void ((q[prop] = hasta), alrededor(t, i))
  const t0 = performance.now()
  const id = (q['va' + prop] = {})
  const f = (ya) => {
    if (q['va' + prop] !== id) return
    const p = Math.min(1, Math.max(0, ya - t0) / ms)
    // prende como foco viejo: un parpadeo y se queda
    const s = prop === 'luz' && hasta > de ? (p < 0.16 ? p * 3.4 : p < 0.3 ? 0.2 : 1 - (1 - (p - 0.3) / 0.7) ** 3) : 1 - (1 - p) ** 3
    q[prop] = de + (hasta - de) * s
    alrededor(t, i)
    if (p < 1) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
}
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
  li.innerHTML = `<canvas width="0" height="0" aria-hidden="true"></canvas>${l ? `<button type="button" class="prende" aria-pressed="${suLuz(l) === 1}" aria-label="${esMia(l) ? 'Ver la tuya, ' + quien : 'Prenderle la luz a ' + quien}"></button>
    <button type="button" class="papelito" data-ver aria-label="Ver de cerca ${quien}"><b>${escapa(nombreDe(l))}</b>${l.a ? `<span>de ${escapa(l.a)}</span>` : ''}<small>${abajoDe(l)}</small></button>` : q.libre ? `<button type="button" class="aqui-va" data-mia>${AQUI_VA}<span></span></button>` : ''}`
  if (!l && !q.libre) li.setAttribute('aria-hidden', 'true')
  // donde va la tuya ya está su luz, nomás falta la lámpara
  Object.assign(q, { li, c: $('canvas', li), ve: false, luz: l ? suLuz(l) : q.libre ? (t.hay ? 0.4 : 0.85) : 0, sale: 0, r: null, color: 'naranja' })
  q.x = q.c.getContext('2d', { alpha: false })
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
      q.r = null
      q.sale = 0
      q.c.width = q.c.height = 0
      continue
    }
    mide(q)
    if (q.libre) invita(q)
    pintaLugar(t, i)
    const codigo = q.l ? q.l.c : q.libre ? porPoner() : null
    if (codigo) retrato(codigo).then((r) => { if (r && q.ve && !q.r) (q.r = r), anda(t, i, 'sale', 1, 360) })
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
function mide(q) {
  const d = Math.min(2, devicePixelRatio || 1)
  const [w, h] = [Math.round(q.li.clientWidth * d), Math.round(q.li.clientWidth * d * ((ARRIBA - ABAJO) / LUGAR))]
  if (q.c.width !== w || q.c.height !== h) (q.c.width = w), (q.c.height = h)
}
addEventListener('resize', () => tablas.forEach((t) => t.lugares.forEach((q, i) => q.ve && (mide(q), pintaLugar(t, i)))))
// el gato mueve la cola a ocho por segundo, y nada más mientras se ve
let reloj = 0
function vigila() {
  const G = tablas.flatMap((t) => t.lugares.map((q, i) => [t, i, q])).filter(([, , q]) => q.gato && q.ve)
  clearInterval(reloj)
  reloj = 0
  if (G.length && !calma) reloj = setInterval(() => document.hidden || G.forEach(([t, i]) => pintaLugar(t, i)), 125)
}

// ── Traerla ──
let pedida = null
const abreRepisa = ({ otra = false } = {}) => (pedida = pedida && !otra ? pedida : trae())
async function trae() {
  try {
    ;[fondo, luz, gatito] = await Promise.all(['fondo', 'luz', 'gato'].map((q) => esperaFoto(`./repisa/${q}.webp`)))
    const A = await datos.repisa('gustos', 0, TANDA)
    const dos = A.hay > 4 // con poquitas, una sola tabla
    const B = dos && (await datos.repisa('nuevas', 0, TANDA))
    tablas.length = 0
    $('#repisa-dice').textContent = A.hay ? 'Estas las dibujó la gente. Toca la que te guste y préndele la luz.' : 'Aquí van las que dibuje la gente. Todavía no hay ninguna, la primera puede ser la tuya.'
    $$('#repisa h3').forEach((h) => (h.hidden = !dos))
    $('#repisa-otra').hidden = !dos
    armaTabla($('#repisa-queridas'), 'gustos', A, 0, true)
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
  q.luz = 0
  irA('repisa', { ya: true })
  q.li.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  setTimeout(() => {
    anda(t, i, 'luz', 1, 900)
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
      anda(t, i, 'luz', suLuz(q.l), si ? 620 : 260)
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
    c.width = r.w
    c.height = r.h
    c.getContext('2d').drawImage(r.prendida, 0, 0)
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
