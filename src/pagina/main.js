/* Arranque: primero la foto, luego el cuaderno, y los datos cuando lleguen */
import '../estilo/base.css'
import '../estilo/pagina.css'
import * as L from '../../motor/index.js'
import { AJUSTES, COBROS } from '../comun/datos/de-fabrica.js'
import { datos, EJEMPLO } from '../comun/datos/index.js'
import { HOJA, HOJAS, abreCuaderno } from '../cuaderno/index.js'
import { app, di, oye } from './app.js'
import { PUEBLO, aplica, hojaDe, irA, luz, mideSecciones, rampa, repon, sigue } from './coreografia.js'
import { acomodaZona } from './dibujo.js'
import { proyecta } from './encuadres.js'
import { cargaGato } from './gato.js'
import { guardate } from './guardate.js'
import { intro, otraVez } from './intro.js'
import { trazaDibujo } from './lamina.js'
import { cuenta } from './llego.js'
import { recibe } from './manda.js'
import { pintaDe } from './modelos.js'
import { ponNotas } from './notas.js'
import { preguntaPedidos } from './pedido.js'
import './publica.js'
import './repisa.js'
import { suena } from './sonido.js'
import { armaTaller } from './taller.js'
import { sigueAlCuaderno, traeMotor } from './vivo.js'
import './voz.js'
import { $, $$, ancha, calma, escapa, kiosco, ligera, manual, memoria, pesos, pide, raiz, tope, vibra } from './util.js'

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
/** Con qué color abre cada hoja: el de su mejor foto. Si ya no lo hay, el primero que quede. */
const NACE = { 'mod-01': 'rosa', 'mod-02': 'purpura', 'mod-03': 'azul', 'mod-04': 'naranja', 'mod-05': 'blanco' }
function ponTienda(t) {
  app.tienda = t
  // Un color nuevo del estudio entra al motor con su mismo número: así los códigos lo reconocen.
  L.agregaColores(t.colores)
  L.ponTopes(t.topes)
  const activos = new Set(t.colores.filter((c) => c.activo).map((c) => c.id))
  app.modelos = t.modelos.map((m) => ({ ...m, diseno: m.codigo ? L.descifra(m.codigo) : null, colores: m.colores.filter((c) => activos.has(c)) }))
  for (const m of app.modelos) if (!m.colores.includes(app.elegido[m.id])) app.elegido[m.id] = [NACE[m.id], m.diseno?.colores[0]].find((c) => m.colores.includes(c)) || m.colores[0]
  $('#dudas').innerHTML = (t.textos.dudas || []).map((q) => `<dt>${escapa(q.p)}</dt><dd>${escapa(q.r)}</dd>`).join('')
  const e = t.envio
  const paga = e.recoger !== false && t.cobros.some((c) => c.forma === 'efectivo') // en efectivo solo se puede al recogerla
  $('#caja-dice').textContent = `Lista en máximo ${t.tiempos.max} días hábiles. ${e.recoger !== false ? `Pasas por ella${paga ? ' y ahí la pagas' : ''}, o te la mandamos` : 'Te la mandamos'} por ${pesos(e.centavos)}.`
  const w = $('#wa')
  w.hidden = !t.negocio.whatsapp
  if (t.negocio.whatsapp) w.href = `https://wa.me/52${t.negocio.whatsapp}`
  $('#nota-demo').hidden = !t.demo
  $('#nota-demo').textContent = 'Versión de ejemplo: los pedidos se quedan en este navegador y no se cobra nada.'
  di('tienda', t)
  for (const m of app.modelos) pintaDe(m.id)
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

// ── El cuaderno ──
const COLOR = ['naranja', 'rosa', 'purpura', 'azul', 'naranja', 'blanco', 'blanco', 'naranja']
app.cuaderno = pide.has('sin3d') || pide.has('sinpapel') || ligera() ? null : abreCuaderno($('#cuaderno'), {
  alRendirse() {
    if (ligera(true)) location.reload() // vuelve en fotos, con tu carrito y tu dibujo como estaban
  },
  color: (i) => COLOR[i],
  quieto: calma,
  manual: manual || pide.has('a-mano'),
  alMedir(s) {
    // dónde quedaron la hoja y la lámpara, para acomodar lo que va encima
    const [a, b] = HOJA[s.lado]
    raiz.style.setProperty('--hoja-arriba', `${Math.round(s.y + s.h * a)}px`)
    raiz.style.setProperty('--hoja-abajo', `${Math.round(s.y + s.h * b)}px`)
    raiz.style.setProperty('--hoja-ancho', `${Math.round(Math.min(s.W, s.w * (s.lado === 'alta' ? 0.94 : 0.76)))}px`)
    raiz.dataset.lado = s.lado
  },
  alPintar: sigueAlCuaderno,
})
ponTienda(cache && !EJEMPLO ? cache : DE_FABRICA)
if (app.cuaderno) app.cuaderno.primera()
else {
  // Sin tarjeta de video cada hoja es una foto y la tuya se dibuja a tinta. Se compra igual
  document.body.classList.add('sin-3d')
  const c = Object.assign(document.createElement('canvas'), { className: 'quieta', width: 720, height: 760 })
  $('#zona').before(c)
  $('#zona').classList.add('hecha')
  trazaDibujo(c.getContext('2d'), app.mio, 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
  $('#tuya-dice').textContent = 'Parte de esta y cámbiale lo que quieras.'
  $('#pie-antes').hidden = true
  $('#pie-despues').hidden = false
  $('#otra').hidden = true
  app.dibujada = true
  for (const [id, h] of [['portada', 'portada'], ['caja', 'caja']]) $('#' + id).insertAdjacentHTML('afterbegin', `<picture class="fija"><source srcset="./cuaderno/alta/${h}.jpg" media="(max-aspect-ratio: 19/20)"><img src="./cuaderno/ancha/${h}.jpg" alt="" loading="lazy"></picture>`)
}
armaTaller()
oye('pinta', (e) => {
  ponNotas(e)
  app.pintaCuarto?.(e)
})
oye('motor', cargaGato)

// ── Tocar la lámpara la apaga, y amanece ──
const foco = $('#foco')
function acomodaFoco() {
  if (!app.cuaderno) return
  const P = (x, y) => proyecta(x, y, 0, app.cuaderno.base)
  const [x] = P(0, 150)
  const [x1] = P(95, 150)
  const [, y0] = P(0, 280)
  const [, y1] = P(0, 20)
  Object.assign(foco.style, { left: 2 * x - x1 + 'px', width: 2 * (x1 - x) + 'px', top: y0 + 'px', height: y1 - y0 + 'px' })
  // las notitas nunca van encima de la lámpara: de pie quedan arriba, y a lo ancho a un lado, donde hay pared libre
  const [xl, yl] = P(100, 205)
  const donde = app.cuaderno.lado === 'ancha' ? `left:${Math.round(xl + 38)}px;top:${Math.round(yl)}px;margin-top:-1em;font-size:${tope((yl - y0) / 3.7, 23, 38)}px;--gis:1` : `left:min(${Math.round(x)}px + 0.5em, 100% - 4.1em);top:${Math.round(y0)}px`
  for (const n of ['#nota-foco', '#nota-dia']) $(n).style.cssText = donde
}
app.acomodaFoco = acomodaFoco
// ── El gato se deja acariciar ──
const gatito = $('#gatito')
function acomodaGato() {
  const g = app.cuaderno?.gato
  gatito.hidden = !g
  if (g) Object.assign(gatito.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' })
}
oye('llega', () => setTimeout(acomodaGato, 60))
let contento = 0
gatito.onclick = () => {
  const ya = performance.now()
  if (ya < contento) return
  contento = ya + 2100
  app.mimos = (app.mimos || 0) + 1
  suena.despierta()
  setTimeout(() => suena.ronronea(2.1), 40)
  app.cuaderno.mima(2)
  // en Android el celular ronronea en la mano: veintiséis golpecitos por segundo
  if (!calma) navigator.vibrate?.(Array.from({ length: 96 }, (_, i) => (i % 2 ? 26 : 12 - (Math.floor(i / 2) % 22 > 16 ? 6 : 0))))
}
const apagala = () => {
  vibra(12)
  suena.clic()
  if (!app.apagado) suena.amanece()
  $('#nota-foco').classList.add('ya')
  memoria.pon('foco', 1)
  if (app.modo === 'regalo') return app.alJalar?.()
  luz(app.apagado)
}
foco.onclick = apagala
$('#apagarla').onclick = apagala // desde los controles, para escoger el color viendo el plástico
if (memoria.lee('foco')) $('#nota-foco').classList.add('ya')

// ── Girar la que está en vivo con el dedo, y asomarse a las demás ──
let agarre = null
/** Donde la lámpara va en vivo la hoja se queda derecha: si se asoma, la lámpara se despega de su base. */
const asoma = (x, y) => app.cuaderno?.asoma(...(raiz.classList.contains('en-vivo') ? [0, 0] : [x, y]))
addEventListener('pointerdown', (e) => {
  if (!app.escena || app.modo === 'cuarto' || !(app.modo === 'buro' || (raiz.classList.contains('en-vivo') && e.target.closest('#foco')) || e.target.closest('#gato.de-cerca'))) return
  agarre = { x: e.clientX, t: e.timeStamp, v: 0 }
})
addEventListener('pointermove', (e) => {
  if (agarre) {
    const dx = e.clientX - agarre.x
    agarre.v = agarre.v * 0.6 + ((dx * 0.011) / Math.max(0.004, (e.timeStamp - agarre.t) / 1000)) * 0.4
    agarre.x = e.clientX
    agarre.t = e.timeStamp
    app.escena.gira(dx * 0.011)
  } else if (e.pointerType === 'mouse') {
    const [x, y] = [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2]
    asoma(x, y)
    if (app.aqui === 'gato') app.escena?.asoma(x, y)
  }
}, { passive: true })
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => {
  if (agarre && !calma) app.escena.gira(0, e.timeStamp - agarre.t < 60 ? agarre.v : 0)
  agarre = null
})
// En Android la inclinación llega sin pedir permiso; en iPhone no se pregunta: no vale la interrupción
if (!calma && matchMedia('(pointer: coarse)').matches && !window.DeviceOrientationEvent?.requestPermission) {
  let cero = null
  addEventListener('deviceorientation', (e) => {
    if (e.gamma === null) return
    cero ??= e.beta || 45
    cero += ((e.beta || 45) - cero) * 0.01
    asoma(e.gamma / 24, ((e.beta || 45) - cero) / 18)
  })
}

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

// ── La última hoja: lo que trae cae conforme llegas ──
if (!calma) {
  const hoja = $('#llega')
  hoja.classList.add('por-caer')
  const ojo = new IntersectionObserver((es) => {
    for (const x of es) if (x.isIntersecting) {
      ojo.unobserve(x.target)
      const sello = x.target.matches('.sello-final')
      setTimeout(() => {
        x.target.classList.add(sello ? 'cae' : 'ya')
        if (sello) suena.estampa()
      }, sello ? 260 : 0)
    }
  }, { rootMargin: '0px 0px -12% 0px' })
  $$('.lamina, .sello-final', hoja).forEach((x) => ojo.observe(x))
}

// ── Tamaños ──
let anchoAntes = 0
let altoAntes = 0
const conDedo = matchMedia('(pointer: coarse)').matches
function mideTodo() {
  // En el celular la barra del navegador cambia un poco el alto al deslizar: eso no cuenta
  if (innerWidth === anchoAntes && Math.abs(innerHeight - altoAntes) <= (conDedo ? altoAntes * 0.25 : 0)) return mideSecciones()
  const otra = anchoAntes
  const era = app.aqui
  anchoAntes = innerWidth
  altoAntes = innerHeight
  app.cuaderno?.mide()
  app.escena?.mide()
  mideSecciones()
  acomodaZona()
  acomodaFoco()
  acomodaGato()
  if (otra && hojaDe(era) !== undefined && !document.activeElement?.matches('input, textarea')) irA(era, { ya: true })
  repon({ ya: true })
}
addEventListener('resize', mideTodo)
document.fonts?.ready.then(() => {
  mideSecciones()
  sigue()
})

// ── Al pie: ver la apertura otra vez y callarla ──
$('#otra-apertura').onclick = (e) => {
  if (!app.cuaderno || calma) return
  e.preventDefault()
  irA('portada', { ya: true })
  otraVez()
}
const diSonido = () => ($('#sonido').textContent = suena.callado ? 'Ponerle sonido' : 'Quitarle el sonido')
$('#sonido').onclick = () => {
  suena.calla(!suena.callado)
  suena.clic()
}
addEventListener('sonido', diSonido) // también se puede callar desde la apertura
diSonido()

// ── Modo kiosco: para un bazar, regresa solo al principio ──
if (kiosco) {
  let t
  const otra = () => {
    clearTimeout(t)
    t = setTimeout(() => {
      for (const k of ['mia', 'caja', 'datos']) memoria.pon(k, null)
      location.reload()
    }, 90000)
  }
  for (const q of ['pointerdown', 'keydown', 'scroll']) addEventListener(q, otra, { passive: true })
  otra()
  raiz.dataset.kiosco = ''
}

// ── Va ──
mideTodo()
;(async () => {
  const llego = await recibe()
  if (llego) return raiz.classList.remove('intro')
  await intro()
  if (location.hash) irA(location.hash.slice(1), { ya: true })
})()
datos.tienda().then((t) => {
  memoria.pon('tienda', EJEMPLO ? null : t)
  if (JSON.stringify(t) !== JSON.stringify(app.tienda)) {
    ponTienda(t)
    if (!app.ocupada && app.modo === 'normal') repon({ ya: true })
  }
}, () => {})
// El motor de lámparas se trae en un rato libre, cuando ya vas a media tienda
let descansa = 0
oye('llega', (id) => {
  // abrirlo ocupa al celular un momento: se espera a que la hoja lleve rato quieta, para que no se sienta
  clearTimeout(descansa)
  if (['mod-03', 'mod-04', 'mod-05', 'caja'].includes(id)) descansa = setTimeout(() => (globalThis.requestIdleCallback || setTimeout)(() => traeMotor()), 1300)
})
// La mesa del final pesa como un video: se pide hasta que alguien va llegando
if (!manual) new IntersectionObserver(([e], o) => e.isIntersecting && (o.disconnect(), import('./busca.js').then((m) => m.abre($('#busca'))).then((x) => (app.busca = x), () => {})), { rootMargin: '120% 0px' }).observe($('footer'))
new IntersectionObserver(([e], o) => e.isIntersecting && (o.disconnect(), traeMotor().then((m) => m || cargaGato())), { rootMargin: '150% 0px' }).observe($('#gato'))

// ── Cuántos entran y cuántos dibujan ──
/** Para «De los dos lados»: mientras se ve el panel, la página no pinta nada. */
let estaba = null
window.descansa = (si) => {
  if (si === Boolean(estaba)) return
  if (si) estaba = { cuaderno: app.cuaderno?.oculta }
  if (app.cuaderno) app.cuaderno.oculta = si || Boolean(estaba?.cuaderno)
  app.escena?.pausa(si)
  if (!si) estaba = null
}
// lo que ya pidió: se pregunta cuando la página ya está quieta, para no estorbarle a la apertura
setTimeout(preguntaPedidos, EJEMPLO ? 900 : 2600)
const entra = () => (document.hidden ? document.addEventListener('visibilitychange', entra, { once: true }) : cuenta('entra'))
setTimeout(entra, 2500)
oye('nacio', () => cuenta('dibuja'))
guardate()
window.demo = {
  app, L, ponTienda, proyecta, repon, luz, irA, HOJAS, PUEBLO, rampa, aplica, ancha, traeMotor,
  ya() {
    app.cuaderno?.ya()
    app.escena?.ya()
  },
}
window.listo = true
