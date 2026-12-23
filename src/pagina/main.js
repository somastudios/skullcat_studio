/* Arranque: el papel primero, la escena después, y los datos cuando lleguen */
import '../estilo/base.css'
import '../estilo/pagina.css'
import * as L from '../../motor/index.js'
import { AJUSTES, COBROS } from '../comun/datos/de-fabrica.js'
import { datos, EJEMPLO } from '../comun/datos/index.js'
import { crea } from '../escena/index.js'
import { hazCiudad } from '../escena/ciudad.js'
import { app, di, oye } from './app.js'
import { cadena } from './cadena.js'
import { irA, luz, mideSecciones, repon, sigue, sigueLaOnda } from './coreografia.js'
import { pintaCuarto } from './cuarto.js'
import { acomodaZona, ensaya } from './dibujo.js'
import { cargaGato } from './gato.js'
import { guardate } from './guardate.js'
import { intro } from './intro.js'
import { trazaDibujo } from './lamina.js'
import { cuenta } from './llego.js'
import { alumbra, buscaLetras } from './letras.js'
import { recibe } from './manda.js'
import './modelos.js'
import { cuidaElDia, modeloDeHoy } from './hoy.js'
import { ponNotas } from './notas.js'
import { suena } from './sonido.js'
import { armaTaller } from './taller.js'
import './voz.js'
import { $, $$, ancha, calma, escapa, kiosco, manual, memoria, pide, raiz, vibra } from './util.js'

// ── Orilla rota del papel ──
{
  let s = 7
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const p = []
  let y = 7
  for (let i = 0; i <= 90; i++) {
    y = Math.min(15, Math.max(0, y + (azar() - 0.5) * 9.3))
    p.push(`${((i / 90) * 100).toFixed(2)}% ${y.toFixed(1)}px`)
  }
  raiz.style.setProperty('--roto', `polygon(${p.join(',')}, 100% 100%, 0 100%)`)
}

// ── Los datos: primero lo último que supimos, luego lo que diga la base ──
const DE_FABRICA = {
  negocio: AJUSTES.negocio.valor, tarifas: AJUSTES.tarifas.valor, envio: AJUSTES.envio.valor, tiempos: AJUSTES.tiempos.valor, textos: AJUSTES.textos.valor,
  gato: { credito_pct: 0, van: 42 }, semana: null, cobros: COBROS.filter((c) => c.activo).map((c) => ({ forma: c.forma, modo: 'prueba', dice: c.publico.dice })),
  colores: L.COLORES.map((c, i) => ({ ...c, numero: i, activo: true })),
  modelos: L.MODELOS.map((m) => ({ id: m.id, nombre: m.nombre, dice: m.dice, codigo: L.codifica(m.diseno), centavos: m.precio, colores: m.colores, existencias: null, fotos: m.fotos })),
}
function ponTienda(t) {
  app.tienda = t
  // Un color nuevo del estudio entra al motor con su mismo número: así los códigos lo reconocen.
  L.agregaColores(t.colores)
  L.ponTopes(t.topes)
  const activos = new Set(t.colores.filter((c) => c.activo).map((c) => c.id))
  app.modelos = t.modelos.map((m) => ({ ...m, diseno: m.codigo ? L.descifra(m.codigo) : null, colores: m.colores.filter((c) => activos.has(c)) }))
  app.modelos.push(modeloDeHoy(t))
  for (const m of app.modelos) if (!m.hoy && !m.colores.includes(app.elegido[m.id])) app.elegido[m.id] = m.diseno && m.colores.includes(m.diseno.colores[0]) ? m.diseno.colores[0] : m.colores[0]
  $('#dudas').innerHTML = (t.textos.dudas || []).map((q) => `<dt>${escapa(q.p)}</dt><dd>${escapa(q.r)}</dd>`).join('')
  const w = $('#wa')
  w.hidden = !t.negocio.whatsapp
  if (t.negocio.whatsapp) w.href = `https://wa.me/52${t.negocio.whatsapp}`
  $('#nota-demo').hidden = !t.demo
  $('#nota-demo').textContent = 'Versión de ejemplo: los pedidos se quedan en este navegador y no se cobra nada.'
  di('tienda', t)
}

// ── La lámpara de arranque ──
const guardada = memoria.lee('mia')
app.mio = L.PRIMERA
if (guardada?.d) {
  try {
    app.mio = L.resuelve(guardada.d)
    app.nombre = guardada.n || ''
    $('#nombre').value = app.nombre
  } catch {}
}
const cache = memoria.lee('tienda')
ponTienda(cache && !EJEMPLO ? cache : DE_FABRICA)

// ── La escena ──
app.escena = pide.has('sin3d') ? null : crea($('#escena'), {
  quieto: calma,
  conPolilla: !kiosco,
  manual: manual || pide.has('a-mano'), // a-mano: para revisar las animaciones cuadro por cuadro
  detalle: (navigator.hardwareConcurrency || 4) <= 4 && !ancha() ? 0.5 : 1,
  alPintar(e) {
    sigueLaOnda(e)
    ponNotas(e)
    alumbra(e)
    if (app.modo === 'cuarto') pintaCuarto(e)
  },
})
if (app.escena) {
  app.ciudad = hazCiudad(app.escena)
  Promise.all([app.escena.texturas, app.escena.compila()]).then(() => setTimeout(app.escena.estrena, 120))
}
else {
  // Sin WebGL la página es pura tinta: los mismos dibujos, quietos, y todo se puede comprar igual.
  document.body.classList.add('sin-3d')
  for (const [donde, antes] of [[$('#portada'), $('#pie-antes')], [$('#taller .hueco'), null]]) donde.insertBefore(Object.assign(document.createElement('canvas'), { className: 'quieta', width: 720, height: 760 }), antes)
  trazaDibujo($('#portada .quieta').getContext('2d'), L.PRIMERA, 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
  $('#titulo').textContent = 'Haz tu propia lámpara.'
  $('#pie-antes .liga').insertAdjacentHTML('beforebegin', '<a class="sello" href="#taller">Empezar</a>')
  oye('tienda', () => {})
}
di('tienda', app.tienda)
armaTaller()

// ── La cadena de la luz ──
app.cadena = cadena($('#apagador'), () => {
  vibra(14)
  if (app.modo === 'regalo') return app.alJalar?.()
  if (app.aqui === 'portada' && !app.dibujada) return app.modelos[0] && irA(app.modelos[0].id)
  app.apagado = !app.apagado
  luz(!app.apagado)
})
let yAntes = scrollY
let seMovio = 0
addEventListener('scroll', () => {
  const d = scrollY - yAntes
  yAntes = scrollY
  seMovio = performance.now()
  app.cadena.mece(d)
  if (app.escena && Math.abs(d) < 400 && !calma && app.aqui !== 'gato') app.escena.gira(d * 0.0013)
}, { passive: true })

// ── Girarla con el dedo o el mouse, y asomarse ──
let agarre = null
const agarrable = (e) => (e.target.closest("[data-va='lamparas'] .escenario, .hueco, #zona.hecha, #gato.de-cerca") || app.modo === 'buro') && !e.target.closest('a, button, .texto, #ficha-gato')
addEventListener('pointerdown', (e) => agarrable(e) && (agarre = { x: e.clientX, y: e.clientY, x0: e.clientX, t: e.timeStamp, t0: e.timeStamp, v: 0, frena: performance.now() - seMovio < 160 }))
addEventListener('pointermove', (e) => {
  if (!app.escena) return
  app.escena.espanta(e.clientX, e.clientY)
  if (agarre) {
    const dx = e.clientX - agarre.x
    agarre.v = agarre.v * 0.6 + ((dx * 0.011) / Math.max(0.004, (e.timeStamp - agarre.t) / 1000)) * 0.4
    agarre.x = e.clientX
    agarre.t = e.timeStamp
    app.escena.gira(dx * 0.011)
  } else if (e.pointerType === 'mouse' && !app.ocupada && !['arriba', 'cuarto'].includes(app.modo) && !(app.aqui === 'portada' && !app.dibujada)) app.escena.asoma((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2)
}, { passive: true })
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => {
  if (agarre && app.escena && !calma) app.escena.gira(0, e.timeStamp - agarre.t < 60 ? agarre.v : 0)
  // un toque a la lámpara es jalarle a su cadena. El que detiene la página cuando va bajando, no
  if (agarre && !agarre.frena && t === 'pointerup' && app.escena && app.modo === 'normal' && !app.ocupada && e.timeStamp - agarre.t0 < 320 && Math.hypot(e.clientX - agarre.x0, e.clientY - agarre.y) < 8) {
    const f = app.escena.foco
    const { radio, alto } = app.escena.medidas
    if (Math.abs(e.clientX - f.x) < radio * f.px + 8 && Math.abs(e.clientY - app.escena.proyecta(0, alto * 50)[1]) < (alto / 2) * f.px + 8) $('#apagador').click()
  }
  agarre = null
})
// En Android la inclinación llega sin pedir permiso; en iPhone no se pregunta: no vale la interrupción.
if (!calma && matchMedia('(pointer: coarse)').matches && !window.DeviceOrientationEvent?.requestPermission)
  addEventListener('deviceorientation', (e) => {
    if (e.gamma === null || !app.escena || app.ocupada || (app.aqui === 'portada' && !app.dibujada) || ['arriba', 'cuarto'].includes(app.modo)) return
    app.escena.asoma(e.gamma / 28, ((e.beta || 45) - 45) / 34)
  })

// ── Los sellos dejan su marca de tinta un instante ──
addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.sello')
  if (!b || calma || b.disabled) return
  const h = document.createElement('i')
  h.className = 'huella'
  b.append(h)
  setTimeout(() => h.remove(), 900)
})
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-cierra]')
  if (c) c.closest('dialog')?.close()
  const a = e.target.closest('a[href^="#"]')
  if (a && !e.defaultPrevented) {
    const s = document.getElementById(a.getAttribute('href').slice(1))
    if (s) {
      e.preventDefault()
      irA(s.id)
      history.replaceState(null, '', a.getAttribute('href'))
      if (!s.hasAttribute('tabindex')) s.tabIndex = -1
      s.focus({ preventScroll: true })
    }
  }
})
$$('dialog').forEach((d) => d.addEventListener('click', (e) => e.target === d && d.close()))

// ── La última hoja tapa todo: la escena descansa y el menú se quita ──
new IntersectionObserver(([e]) => app.escena && ((app.escena.oculta = e.isIntersecting), app.escena.pide()), { rootMargin: '0px 0px -100% 0px' }).observe($('#llega'))
{
  const tapan = new Set()
  const ojo = new IntersectionObserver((es) => {
    for (const x of es) tapan[x.isIntersecting ? 'add' : 'delete'](x.target)
    $('header').classList.toggle('sobre-papel', tapan.size > 0)
  }, { rootMargin: '-40px 0px -93% 0px' })
  ojo.observe($('#llega'))
  ojo.observe($('#panel'))
}

// ── En la última hoja las fotos caen y se pegan, y al final el gato pone su sello ──
if (!calma) {
  const hoja = $('#llega')
  hoja.classList.add('por-caer')
  let n = 0
  const ojo = new IntersectionObserver((es) => {
    for (const x of es) {
      if (!x.isIntersecting) continue
      ojo.unobserve(x.target)
      const sello = x.target.matches('.sello-final')
      setTimeout(() => {
        x.target.classList.add(sello ? 'cae' : 'ya')
        if (sello) suena.estampa()
      }, sello ? 260 : 110 * (n++ % 3))
    }
  }, { rootMargin: '0px 0px -12% 0px' })
  $$('.pasos li, .sello-final', hoja).forEach((x) => ojo.observe(x))
}

// ── El gato: si nadie toca nada en 20 segundos, su sombra cruza la pared. Una vez por visita ──
{
  let t
  let ya = false
  const cruza = async () => {
    const e = app.escena
    if (ya || !e || calma || app.ocupada || app.modo !== 'normal' || !e.noche || document.hidden || !['portada', 'taller'].includes(app.aqui) && !app.aqui.startsWith('mod')) return
    ya = true
    e.gato({ x: 5.4, y: 1.62, tam: 1.9, fuerza: 0.62, suave: 0.16, rapidez: 2 })
    const t0 = performance.now()
    const paso = (n) => {
      const p = (n - t0) / 6800
      e.mueveGato(5.4 - p * 11, 1.62 + Math.abs(Math.sin(p * 34)) * 0.07 + (p > 0.46 && p < 0.54 ? 0.05 : 0))
      e.despierta()
      if (p < 1) return requestAnimationFrame(paso)
      e.gato({ x: -6, y: 1.6, tam: 1.9, fuerza: 0, ya: true })
    }
    requestAnimationFrame(paso)
  }
  const otra = () => {
    clearTimeout(t)
    t = setTimeout(cruza, 20000)
  }
  for (const q of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(q, otra, { passive: true })
  otra()
}

// ── Tamaños ──
let anchoAntes = 0
let altoAntes = 0
let pendiente = false
const conDedo = matchMedia('(pointer: coarse)').matches
function mideTodo() {
  app.escena?.mide()
  // En el celular la barra del navegador cambia un poco el alto al deslizar: eso no cuenta.
  if (!pendiente && innerWidth === anchoAntes && Math.abs(innerHeight - altoAntes) <= (conDedo ? altoAntes * 0.25 : 0)) return mideSecciones()
  const otra = anchoAntes && (innerWidth !== anchoAntes || !conDedo)
  const era = app.aqui
  mideSecciones()
  // a media apertura o mientras nace una lámpara no se mueve nada: se vuelve a medir cuando acabe
  if (app.ocupada || app.modo !== 'normal') return (pendiente = true)
  pendiente = false
  anchoAntes = innerWidth
  altoAntes = innerHeight
  acomodaZona()
  // al girar el celular cambia lo que mide cada paso: te quedas en la lámpara que estabas viendo
  if (otra && app.escena && era !== 'gato' && !document.activeElement?.matches('input, textarea')) irA(era, { ya: true })
  repon({ ya: true })
}
addEventListener('resize', mideTodo)
oye('repon', () => pendiente && !app.ocupada && app.modo === 'normal' && mideTodo())
document.fonts?.ready.then(() => {
  mideSecciones()
  sigue()
})

// ── Modo kiosco: para un bazar, regresa solo al principio ──
if (kiosco) {
  let t
  const otra = () => {
    clearTimeout(t)
    t = setTimeout(() => {
      memoria.pon('mia', null)
      memoria.pon('caja', null)
      memoria.pon('datos', null)
      location.reload()
    }, 90000)
  }
  for (const q of ['pointerdown', 'keydown', 'scroll']) addEventListener(q, otra, { passive: true })
  otra()
  raiz.dataset.kiosco = ''
}

// ── Va ──
buscaLetras()
mideTodo()
;(async () => {
  const llego = await recibe()
  if (!llego) {
    await intro()
    if (location.hash) irA(location.hash.slice(1), { ya: true })
    ensaya()
  } else raiz.classList.remove('intro')
})()
datos.tienda().then((t) => {
  memoria.pon('tienda', EJEMPLO ? null : t)
  if (JSON.stringify(t) !== JSON.stringify(app.tienda)) {
    ponTienda(t)
    if (!app.ocupada && app.modo === 'normal') repon({ ya: true })
  }
}, () => {})
// A la medianoche, la de hoy se vuelve otra
cuidaElDia(() => {
  ponTienda(app.tienda)
  if (!app.ocupada && app.modo === 'normal') repon()
})
// El gato se carga cuando ya casi llegas, o en un rato libre
{
  let ya = false
  const va = () => {
    if (ya) return
    ya = true
    cargaGato()
  }
  new IntersectionObserver(([e], o) => e.isIntersecting && (o.disconnect(), va()), { rootMargin: '250% 0px' }).observe($('#gato'))
  setTimeout(va, 6000)
}
// ── Cuántos entran y cuántos dibujan ──
const entra = () => (document.hidden ? document.addEventListener('visibilitychange', entra, { once: true }) : cuenta('entra'))
setTimeout(entra, 2500)
oye('nacio', () => cuenta('dibuja'))
guardate()
void suena
window.demo = { app, L, repon, luz, irA, ya: () => app.escena?.ya() }
window.listo = true
