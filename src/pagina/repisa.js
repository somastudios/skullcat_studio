/* La repisa: las lámparas que la gente hizo públicas. Están apagadas, y cada quien le prende la luz a las que le gustan.
   La pared y la tabla son una foto; lo que alumbra una lámpara es otra, sin color, y aquí se suman las que estén prendidas, cada una del suyo. */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/index.js'
import { P, RAMPAS, S, papelDe, rampaDe } from '../cuaderno/tinte.js'
import { app, oye } from './app.js'
import { irA } from './coreografia.js'
import { abreManda } from './manda.js'
import { parteDe } from './modelos.js'
import { abrePedido, alaCaja } from './pedido.js'
import { suena } from './sonido.js'
import { $, $$, avisa, calma, escapa, memoria, pesos, vibra, visitante } from './util.js'

const seccion = $('#repisa')
const DM = 110 // pixeles por decímetro en la foto
const LUGAR = 8.2 / 3 // lo que mide de ancho el lugar de cada lámpara, en decímetros
const [ABAJO, ARRIBA] = [-1.15, 4.85] // de dónde a dónde llega la foto
const PISO = -0.18 // dónde se paran
const esperaFoto = (src) => new Promise((ya, no) => { const i = new Image(); i.onload = () => ya(i); i.onerror = no; i.src = src })
const mios = () => memoria.lee('gustos', []) || []

// ── Los retratos ──
let hilo
const espera = new Map()
let n = 0
function retrato(codigo, k) {
  return new Promise((ya) => {
    if (hilo === undefined) {
      try {
        hilo = new Worker(new URL('./retratos.js', import.meta.url), { type: 'module' })
        hilo.onmessage = ({ data }) => { espera.get(data.n)?.(data.r); espera.delete(data.n) }
        hilo.onerror = () => { // sin otro hilo se pintan aquí, de a una
          hilo = null
          for (const [i, f] of espera) aqui(f.codigo, f.k).then(f)
          espera.clear()
        }
      } catch {
        hilo = null
      }
    }
    if (!hilo) return void aqui(codigo, k).then(ya)
    espera.set(++n, Object.assign(ya, { codigo, k }))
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

// ── Lo que alumbra cada color ──
let fondo
let luz
let gatito
const parches = new Map()
const vista = (l) => (l / (l + S)) ** P
function parche(color) {
  if (parches.has(color)) return parches.get(color)
  const R = papelDe(RAMPAS[color] || rampaDe(L.colorDe(color).luz))
  const c = document.createElement('canvas')
  c.width = luz.width
  c.height = luz.height
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(luz, 0, 0)
  const im = x.getImageData(0, 0, c.width, c.height)
  const PASOS = [0, 0.15, 0.35, 0.6, 0.8, 0.93, 1]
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
const ascua = (l) => (l.g ? Math.min(0.34, 0.07 * Math.log2(1 + l.g)) : 0) // aunque a ti no te guste, se nota cuáles prenden los demás
function pintaLugar(t, i) {
  const q = t.lugares[i]
  if (!q?.ve || !fondo) return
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
    if (!o.luz || !o.l) continue
    x.globalAlpha = o.luz
    const w = 10 * e
    x.drawImage(parche(o.color), (j - i + 0.5) * LUGAR * e - w / 2, 0, w, c.height)
  }
  x.globalCompositeOperation = 'source-over'
  x.globalAlpha = 1
  if (q.r) {
    const k = e / 100 / q.r.k
    const s = x.createRadialGradient(0, 0, 0, 0, 0, 1)
    s.addColorStop(0, `rgb(0 0 0 / ${0.62 * (1 - q.luz)})`)
    s.addColorStop(1, 'rgb(0 0 0 / 0)')
    x.save()
    x.translate(c.width / 2, y(PISO) + 0.03 * e)
    x.scale(0.78 * e, 0.17 * e)
    x.fillStyle = s
    x.fillRect(-1, -1, 2, 2)
    x.restore()
    const [X, Y] = [c.width / 2 - q.r.cx * k, y(PISO) - q.r.pie * k]
    x.globalAlpha = q.sale
    x.drawImage(q.r.apagada, X, Y, q.r.w * k, q.r.h * k)
    x.globalAlpha = q.sale * Math.min(1, q.luz * 1.25)
    if (q.luz) x.drawImage(q.r.prendida, X, Y, q.r.w * k, q.r.h * k)
    x.globalAlpha = 1
  } else if (q.gato) {
    const [w, h] = [gatito.width / 8, gatito.height / 2]
    const k = e / DM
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
    const p = Math.min(1, (ya - t0) / ms)
    // prende como foco viejo: un parpadeo y se queda
    const s = prop === 'luz' && hasta > de ? (p < 0.16 ? p * 3.4 : p < 0.3 ? 0.2 : 1 - (1 - (p - 0.3) / 0.7) ** 3) : 1 - (1 - p) ** 3
    q[prop] = de + (hasta - de) * s
    alrededor(t, i)
    if (p < 1) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
}
const nombreDe = (l) => l.n || 'Sin nombre'
const cuantos = (g) => (g ? `${g} ${g === 1 ? 'la prendió' : 'la prendieron'}` : 'nadie la ha prendido')
function lugarHtml(l) {
  const si = mios().includes(l.id)
  return `<li class="lugar" data-id="${l.id}"><canvas aria-hidden="true"></canvas><button type="button" class="prende" aria-pressed="${si}" aria-label="Prenderle la luz a ${escapa(nombreDe(l))}${l.a ? `, de ${escapa(l.a)}` : ''}"></button>
    <button type="button" class="papelito" data-ver aria-label="Ver ${escapa(nombreDe(l))}"><b>${escapa(nombreDe(l))}</b>${l.a ? `<span>de ${escapa(l.a)}</span>` : ''}<small>${cuantos(l.g)}</small></button></li>`
}
function armaTabla(ol, lista, corre) {
  const t = { ol, lugares: [], corre }
  const conGato = corre === 0
  ol.innerHTML = `${conGato ? '<li class="lugar" data-gato aria-hidden="true"><canvas></canvas></li>' : ''}${lista.map(lugarHtml).join('')}<li class="lugar libre"><canvas aria-hidden="true"></canvas><button type="button" class="aqui-va" data-mia><svg viewBox="0 0 120 170" aria-hidden="true"><path d="M45 160c-2-16 0-24-2-34-14-20-24-40-16-66 5-18 14-34 13-46l40 0c-1 12 9 28 14 46 8 26-3 46-17 66-1 10 0 18-1 34z"/></svg><span>aquí va<br>la tuya</span></button></li>`
  const lugares = [...(conGato ? [{ gato: true }] : []), ...lista.map((l) => ({ l })), {}]
  t.lugares = $$('.lugar', ol).map((li, i) => {
    const c = $('canvas', li)
    const q = { ...lugares[i], li, c, x: c.getContext('2d'), ve: false, luz: 0, sale: 0, r: null }
    if (q.l) {
      const d = L.descifra(q.l.c)
      q.color = d ? d.colores[Math.floor((d.colores.length - 1) / 2)] : 'naranja'
      q.luz = mios().includes(q.l.id) ? 1 : ascua(q.l)
    }
    ojo.observe(li)
    li.__t = [t, i]
    return q
  })
  tablas.push(t)
}
/** Solo se pinta lo que se ve, y el retrato se pide hasta entonces. */
const ojo = new IntersectionObserver((E) => {
  for (const e of E) {
    const [t, i] = e.target.__t
    const q = t.lugares[i]
    q.ve = e.isIntersecting
    if (!q.ve) continue
    mide(q)
    pintaLugar(t, i)
    if (q.l && !q.pide) {
      q.pide = true
      const k = 1.5
      retrato(q.l.c, k).then((r) => {
        if (!r) return
        q.r = { ...r, k, prendida: aLienzo(r.prendida, r.w, r.h), apagada: aLienzo(r.apagada, r.w, r.h) }
        anda(t, i, 'sale', 1, 360)
      })
    }
  }
  vigila()
}, { rootMargin: '120px 160px' })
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
let pedida = false
export async function abreRepisa({ otra = false } = {}) {
  if (pedida && !otra) return
  pedida = true
  try {
    ;[fondo, luz, gatito] = await Promise.all(['fondo', 'luz', 'gato'].map((q) => esperaFoto(`./repisa/${q}.webp`)))
    const [A, B] = await Promise.all([datos.repisa('gustos'), datos.repisa('nuevas')])
    tablas.length = 0
    const dos = A.hay > 4
    $('#repisa-dice').textContent = A.hay ? 'Estas las dibujó la gente. Toca la que te guste y préndele la luz.' : 'Todavía no hay ninguna de la gente. La primera puede ser la tuya.'
    $$('#repisa h3').forEach((h) => (h.hidden = !dos))
    armaTabla($('#repisa-queridas'), A.lamparas, 0)
    $('#repisa-otra').hidden = !dos
    if (dos) armaTabla($('#repisa-nuevas'), B.lamparas, 3)
    seccion.classList.add('lista')
  } catch (e) {
    pedida = false
    $('#repisa-dice').textContent = 'No se pudo traer la repisa, inténtalo más tarde.'
    console.warn(e)
  }
}
new IntersectionObserver((E, o) => E.some((e) => e.isIntersecting) && (o.disconnect(), abreRepisa()), { rootMargin: '1400px 0px' }).observe(seccion)
oye('publicada', () => pedida && abreRepisa({ otra: true }))

// ── Prenderla ──
const todas = (id) => tablas.flatMap((t) => t.lugares.map((q, i) => [t, i, q])).filter(([, , q]) => q.l?.id === id)
async function prende(l) {
  const si = !mios().includes(l.id)
  const pon = (si, g) => {
    l.g = g
    const lista = mios().filter((i) => i !== l.id)
    memoria.pon('gustos', si ? [...lista, l.id] : lista)
    for (const [t, i, q] of todas(l.id)) {
      q.l.g = g
      $('.prende', q.li).setAttribute('aria-pressed', si)
      $('small', q.li).textContent = cuantos(g)
      anda(t, i, 'luz', si ? 1 : ascua(l), si ? 620 : 260)
    }
  }
  const antes = l.g
  pon(si, Math.max(0, antes + (si ? 1 : -1)))
  si ? suena.luz(l.g) : suena.tope()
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
  const pinta = (x) => {
    const si = mios().includes(l.id)
    hoja.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button><canvas width="10" height="10" aria-hidden="true"></canvas>
      <div class="dice"><h2 tabindex="-1" autofocus>${escapa(nombreDe(l))}</h2><p>${l.a ? `De ${escapa(l.a)}` : 'De alguien que no dijo quién'}, ${cuantos(l.g)}.${l.p ? ` Ya tiene su luz en el Skullcat, la ${l.p}.` : ''}${x?.padre ? ` Salió de «${escapa(x.padre.nombre || 'otra')}».` : ''}${x?.hijas ? ` De ella ${x.hijas === 1 ? 'salió una' : `salieron ${x.hijas}`}.` : ''}</p>
      <div class="fila"><button class="sello" type="button" data-r="quiero">La quiero por ${pesos(L.precio(d, app.tienda.tarifas).centavos)}</button><button class="raya" type="button" data-r="parte">Partir de esta</button></div>
      <div class="fila chicos"><button class="liga" type="button" data-r="luz" aria-pressed="${si}">${si ? 'Apagarla' : 'Prenderle la luz'}</button><button class="liga" type="button" data-r="manda">Mandarla</button><button class="liga" type="button" data-r="reporta">Reportarla</button></div></div>`
    retratoGrande()
  }
  const retratoGrande = async () => {
    const r = await retrato(l.c, 2.2)
    const c = $('canvas', hoja)
    if (!r || !c || hoja.__l !== l) return
    c.width = r.w
    c.height = r.h
    c.getContext('2d').drawImage(aLienzo(r.prendida, r.w, r.h), 0, 0)
    c.style.setProperty('--luz', L.colorDe(d.colores[0]).luz)
    c.classList.add('ya')
  }
  hoja.__l = l
  pinta()
  if (!hoja.open) hoja.showModal()
  suena.papel()
  datos.lampara(l.id).then((x) => x && (x.padre || x.hijas) && hoja.__l === l && pinta(x)).catch(() => {})
}
hoja.addEventListener('click', async (e) => {
  if (e.target === hoja || e.target.closest('[data-cierra]')) return hoja.close()
  const l = hoja.__l
  const r = e.target.closest('[data-r]')?.dataset.r
  if (!r) return
  if (r === 'quiero') {
    hoja.close()
    alaCaja({ tipo: 'medida', codigo: l.c, nombre: l.n, diseno_id: l.id, ajena: true })
    abrePedido()
  } else if (r === 'parte') {
    hoja.close()
    parteDe(L.resuelve(L.descifra(l.c)), { padre: l.id })
  } else if (r === 'manda') {
    hoja.close()
    abreManda(L.descifra(l.c), { nombre: l.n })
  } else if (r === 'luz') {
    await prende(l)
    e.target.textContent = mios().includes(l.id) ? 'Apagarla' : 'Prenderle la luz'
  } else if (r === 'reporta') e.target.parentElement.innerHTML = '<span>¿Qué tiene?</span><button class="liga" type="button" data-r="grosero">Es grosera</button><button class="liga" type="button" data-r="datos">Trae datos de alguien</button><button class="liga" type="button" data-r="copia">Es una copia</button>'
  else {
    await datos.reporta(l.id, visitante(), r).catch(() => {})
    hoja.close()
    avisa('Gracias, la vamos a revisar.')
  }
})
seccion.addEventListener('click', (e) => {
  const li = e.target.closest('.lugar')
  const l = li && li.__t[0].lugares[li.__t[1]].l
  if (e.target.closest('[data-mia]') || e.target.closest('#a-la-repisa')) return app.dibujada ? app.publicala() : irA('tuya')
  if (!l) return
  e.target.closest('[data-ver]') ? abre(l) : prende(l)
})
// con el mouse, las flechas de los lados
seccion.addEventListener('click', (e) => {
  const b = e.target.closest('[data-corre]')
  if (b) $('#' + b.dataset.de).scrollBy({ left: +b.dataset.corre * 0.7 * innerWidth, behavior: calma ? 'auto' : 'smooth' })
})
