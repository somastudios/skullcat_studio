/* El taller: cada control tiene su topecito, su sonido y un fantasma a lápiz de cómo estaba antes */
import * as L from '../../motor/index.js'
import { app, cambiaMia, disenoDe, oye } from './app.js'
import { dibujaArriba } from './arriba.js'
import { repon } from './coreografia.js'
import { denuevo, nace } from './dibujo.js'
import { armaGrabado } from './graba.js'
import { laDeHoy } from './hoy.js'
import { mini, miniPlanta, pintaLamina, trazaDibujo } from './lamina.js'
import { botonTinta, laMia, nombreColor, parteDe } from './modelos.js'
import { abreManda, empiezaDuo } from './manda.js'
import { abrePedido, alaCaja } from './pedido.js'
import { suena } from './sonido.js'
import { $, $$, avisa, calma, cm, cmFino, duracion, memoria, pesos, raiz, vibra } from './util.js'
import { ENCUADRE, aMundo } from './encuadres.js'
import { aSolas, muestra, pintaPueblo, traeMotor } from './vivo.js'

const NOMBRE_TEX = { lisa: 'Lisa', costilla: 'Costillas', gajo: 'Gajos', tejida: 'Tejida', olas: 'Olas', panal: 'Panal', rombo: 'Rombos', escama: 'Escamas', bolita: 'Bolitas', espiga: 'Espiga' }
const NOMBRE_ZONA = { toda: 'Toda', abajo: 'Abajo', medio: 'En medio', arriba: 'Arriba', orillas: 'Orillas' }
const NOMBRE_VUELTA = { pareja: 'Parejo', vaiven: 'Va y viene', remolino: 'Remolino' }
const NOMBRE_BASE = { disco: 'Al ras', cilindro: 'Cilindro', patas: 'Patas', bloque: 'Bloque', cono: 'Cono' }
const NOMBRE_PLANTA = { redonda: 'Redonda', lados: 'Con lados', triangulo: 'Triángulo', cuadrada: 'Cuadrada', corazon: 'Corazón', estrella: 'Estrella', flor: 'Flor', gato: 'Gato', gota: 'Gota' }
let cual = 0 // qué franja de color se está pintando
let planta = 'redonda'
const sellos = {} // cada planta ya hecha, como queda en una lámpara: así se sabe cuál trae una que empezó en otro lado

export function armaTaller() {
  $('#texturas').innerHTML = L.TEXTURAS.map((t) => `<button type="button" role="radio" data-textura="${t}">${NOMBRE_TEX[t]}</button>`).join('')
  $('#zonas').innerHTML = L.ZONAS.map((t) => `<button type="button" role="radio" data-zona="${t}">${NOMBRE_ZONA[t]}</button>`).join('')
  $('#vueltas').innerHTML = L.VUELTAS.map((t) => `<button type="button" role="radio" data-vuelta="${t}">${NOMBRE_VUELTA[t]}</button>`).join('')
  armaGrabado(cambia)
  $('#basesOp').innerHTML = L.BASES.map((t) => `<button type="button" role="radio" data-base="${t}">${NOMBRE_BASE[t]}</button>`).join('')
  $('#plantas').innerHTML = Object.entries(NOMBRE_PLANTA).map(([k, n]) => `<button type="button" role="radio" data-planta="${k}"><canvas width="88" height="88" aria-hidden="true"></canvas>${n}</button>`).join('') + '<button type="button" class="mas" data-planta="dibujar"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M9 35l3-9L30 8l6 6-18 18zM27 11l6 6"/></svg>Dibujarla</button><button type="button" class="mas" data-planta="alguien"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="15" cy="16" r="5"/><circle cx="30" cy="16" r="5"/><path d="M6 34c1-8 17-8 18 0M22 30c3-6 15-5 16 4"/></svg>Que la dibuje alguien más</button>'
  const lisa = { linea: [[70, 0, 0], [70, 60, 0], [70, 120, 0]], textura: 'lisa', giro: 0, pliegue: 0 }
  $$('#plantas [role=radio]').forEach((b) => {
    const k = b.dataset.planta
    const d = L.sanea({ ...lisa, marca: k === 'lados' ? 0.4 : 1, lados: k === 'lados' ? 5 : 0, planta: L.PLANTAS[k]?.() })
    if (d.planta) sellos[k] = String(d.planta)
    miniPlanta($('canvas', b), d)
  })
  oye('tienda', pintaTienda)
  pintaTienda()
  oye('mio', () => refleja())
}
function pintaTienda() {
  const con = app.modelos.filter((m) => m.diseno).slice(0, 5)
  $('#miniaturas').innerHTML = con.map((m) => `<button type="button" data-parte="${m.id}" aria-pressed="false"><canvas width="140" height="154"></canvas>${m.nombre.replace(/^MOD /, '')}<span hidden>${m.nombre}</span></button>`).join('')
  $$('#miniaturas canvas').forEach((c, i) => mini(c, disenoDe(con[i].id)))
  $('#colores').innerHTML = app.tienda.colores.filter((c) => c.activo).map((c) => botonTinta(c.id, false)).join('')
  if (app.mio) refleja()
}

/** Refleja en los controles la lámpara que se está armando. */
export function refleja() {
  const d = app.mio
  const m = L.medidas(d)
  const plan = L.planea(d)
  $('#medida').textContent = `${cm(m.frente)} × ${cm(m.alto)} cm`
  const val = { lados: d.lados || 2, marca: Math.round(d.marca * 100), giro: d.giro, baila: d.baila, densidad: d.densidad, relieve: Math.round(d.relieve * 10), alto: Math.round(L.altoDe(d)) }
  for (const k in val) if (document.activeElement !== $('#' + k)) $('#' + k).value = val[k]
  $('#o-lados').textContent = d.lados || 'redonda'
  $('#o-marca').textContent = `${Math.round(d.marca * 100)} %`
  $('#o-giro').textContent = Math.round(d.giro) + '°'
  const lisa = d.textura === 'lisa'
  $('#o-baila').textContent = d.baila ? `${cmFino(Math.abs(d.baila))} cm a la ${d.baila > 0 ? 'derecha' : 'izquierda'}` : 'quieta'
  const cuadros = ['escama', 'bolita', 'espiga'].includes(d.textura)
  $('#que-densidad').textContent = cuadros ? 'Cuántas alrededor' : 'Líneas'
  $('#o-densidad').textContent = lisa ? 'ninguna' : cuadros ? L.cuantas(d) : d.densidad
  $('#o-relieve').textContent = lisa ? 'ninguno' : d.relieve.toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' mm'
  $('#o-alto').textContent = cm(L.altoDe(d)) + ' cm'
  marca('#texturas button', 'textura', d.textura)
  marca('#basesOp button', 'base', d.base)
  marca('#zonas button', 'zona', d.zona)
  marca('#vueltas button', 'vuelta', d.vuelta)
  marca('#bailes button', 'baile', d.seLadea ? 'lado' : 's')
  $('[data-si=giro]').hidden = !d.giro
  $('[data-si=baila]').hidden = !d.baila
  $('[data-si=zona]').hidden = lisa
  planta = d.planta ? Object.keys(sellos).find((k) => sellos[k] === String(d.planta)) || 'dibujar' : d.lados ? 'lados' : 'redonda'
  marca('#plantas [role=radio]', 'planta', planta)
  $('[data-si=lados]').hidden = !!d.planta || !d.lados
  $('[data-si=marca]').hidden = !d.planta && !d.lados
  // colores
  cual = Math.min(cual, d.colores.length - 1)
  marca('#colores button', 'color', d.colores[cual])
  const mas = app.tienda.tarifas.colorExtra
  $('#cual-color').textContent = [...new Set(d.colores)].map(nombreColor).join(', ') + (mas && d.colores.length < 4 ? `. Cada color de más son ${pesos(mas)}.` : '')
  pintaFranjas(d)
  $('#mezcla-si').hidden = d.colores.length < 2
  $('#mezcla').checked = d.mezcla
  // cómo sale
  const n = plan.piezas.length
  $('#armado-dice').textContent = `${n === 1 ? 'Sale en una pieza' : `Se arma en ${n} piezas`}, tarda ${duracion(plan.segundos)} en imprimirse.`
  $('#ver-piezas').hidden = n === 1 || !app.escena
  if (n === 1 && $('#ver-piezas').getAttribute('aria-pressed') === 'true') verPiezas(false)
  const p = L.precio(d, app.tienda.tarifas)
  $('#panel [data-pedir]').textContent = `La quiero por ${pesos(p.centavos)}`
  $('#tuya-precio').textContent = pesos(p.centavos)
  const w = app.tienda.semana
  $('#nota-precio').textContent = [app.tienda.tarifas.ejemplo ? 'Precio de ejemplo.' : '', w ? (w.quedan > 0 ? `Esta semana ${w.quedan === 1 ? 'queda un lugar' : `quedan ${w.quedan} lugares`}.` : 'Esta semana ya se llenó, la tuya entra en la que sigue.') : ''].filter(Boolean).join(' ')
  const lienzo = $('#muestra')
  clearTimeout(refleja.t)
  refleja.t = setTimeout(() => pintaLamina(lienzo, app.mio, app.nombre, { corta: true }), 160)
  if (!app.cuaderno) {
    const q = $('#tuya .quieta')
    if (q) {
      const x = q.getContext('2d')
      x.clearRect(0, 0, 720, 760)
      trazaDibujo(x, d, 360, 735, 640, { fina: 0.6, gruesa: 1.6 })
    }
  }
}
function marca(sel, dato, valor) {
  $$(sel).forEach((b) => {
    const si = b.dataset[dato] === valor
    b.setAttribute('aria-checked', si)
    b.tabIndex = si ? 0 : -1
  })
}

/** Un cambio desde un control. `vivo`: todavía se está arrastrando. */
function cambia(que, { ms = 380, vivo = false } = {}) {
  const d = L.sanea({ ...app.mio, ...que })
  const listo = vivo ? d : L.resuelve(d)
  app.escena?.pon(listo, { ms, rapido: vivo })
  if (!vivo) pintaPueblo(listo)
  cambiaMia(listo)
}

// ── El fantasma: cómo estaba antes, a lápiz ──
const fantasma = document.createElementNS('http://www.w3.org/2000/svg', 'path')
fantasma.id = 'fantasma'
$('#notas').append(fantasma)
let antes = null
function dibujaFantasma(d) {
  const e = app.escena
  if (!e || !d) return
  const lineas = L.dibujo(d, { meridianos: 0, nv: 48 })
  const zb = L.ALTO_BASE[d.base]
  let s = ''
  for (const l of lineas.slice(0, 2)) s += 'M' + l.pts.map(([x, y]) => e.proyecta(x, y + zb).map((v) => v.toFixed(1)).join(' ')).join('L')
  fantasma.setAttribute('d', s)
  fantasma.classList.add('ver')
}

// ── Los controles deslizables, con sus topecitos ──
const TOPES = { lados: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], marca: [0, 25, 50, 75, 100], giro: [-180, -90, 0, 90, 180], baila: [-14, 0, 14], densidad: [12, 44, 72, 90, 120], relieve: [12, 20, 30], alto: [120, 150, 190, 230] }
const ultimo = {}
function control(id, f) {
  const c = $('#' + id)
  c.addEventListener('input', () => {
    const v = +c.value
    if (!antes) {
      antes = app.mio
      dibujaFantasma(antes)
    }
    const t = TOPES[id].find((x) => (ultimo[id] ?? v) !== v && x >= Math.min(ultimo[id], v) && x <= Math.max(ultimo[id], v) && x !== ultimo[id])
    if (t !== undefined) {
      suena.tope()
      vibra(4)
    }
    ultimo[id] = v
    cambia(f(v), { ms: 170, vivo: true })
  })
  c.addEventListener('pointerdown', () => (ultimo[id] = +c.value))
  c.addEventListener('change', () => {
    antes = null
    fantasma.classList.remove('ver')
    cambia({}, { ms: 0 })
  })
}
control('lados', (x) => (x < 3 ? { lados: 0 } : { lados: x, marca: app.mio.marca || 0.35, planta: null }))
control('marca', (x) => ({ marca: x / 100 }))
control('giro', (x) => ({ giro: x }))
control('baila', (x) => ({ baila: x }))
control('densidad', (x) => ({ densidad: x }))
control('relieve', (x) => ({ relieve: x / 10 }))
control('alto', (x) => L.conAlto(app.mio, x))

// ── Como barro: la agarras de donde sea y la jalas. Lo que cambia es su línea, así que el motor cuida que se pueda imprimir ──
const foco = $('#foco')
const torno = $('#moldea')
let mano = null // de dónde la agarraste y cómo estaba
torno.onchange = () => {
  raiz.classList.toggle('moldeando', torno.checked)
  if (torno.checked) avisa('Agárrala de donde quieras y jálala.')
}
/** La línea de ahora como puntos parejos, de abajo hacia arriba. */
const enPuntos = (d, n) => {
  const m = L.silueta(d, n)
  return Array.from(m.r, (r, i) => [r, m.y[i] - m.y0])
}
foco.addEventListener('pointerdown', (e) => {
  if (!torno.checked || !app.escena || mano) return
  e.stopPropagation() // si no, además giraría
  const [x, y] = aMundo(e.clientX, e.clientY)
  mano = { id: e.pointerId, x, h: y - L.ALTO_BASE[app.mio.base], lado: x < 0 ? -1 : 1, P: enPuntos(app.mio, 26), paso: 0, foco: L.planea(app.mio).foco }
  foco.setPointerCapture(e.pointerId)
  antes = app.mio
  dibujaFantasma(antes)
})
foco.addEventListener('pointermove', (e) => {
  if (e.pointerId !== mano?.id) return
  const [x, y] = aMundo(e.clientX, e.clientY)
  const jala = (x - mano.x) * mano.lado
  const sube = Math.max(-18, Math.min(18, y - L.ALTO_BASE[app.mio.base] - mano.h)) // y con el dedo se corre tantito el lugar
  const paso = Math.round(jala / 9)
  if (paso !== mano.paso) (mano.paso = paso), suena.tope(), vibra(4)
  const linea = mano.P.map(([r, h]) => [Math.max(16, Math.min(104, r + jala * Math.exp(-(((h - mano.h - sube) / 27) ** 2)))), h, 0])
  const { foco: F } = mano
  const cabe = Math.min(...linea.filter(([, h]) => h > F.sube - 6 && h < F.sube + F.largo + 6).map(([r]) => r))
  app.escena.adelgaza(Math.max(0.25, Math.min(1, (cabe - 6) / F.radio)))
  cambia({ linea }, { ms: 0, vivo: true })
})
for (const q of ['pointerup', 'pointercancel']) foco.addEventListener(q, (e) => {
  if (e.pointerId !== mano?.id) return
  mano = null
  antes = null
  lisa = null
  app.escena.adelgaza()
  $('#ondas').value = 0
  dicenOndas()
  fantasma.classList.remove('ver')
  cambia({ linea: L.acomodada(enPuntos(app.mio, 60)) }, { ms: 260 }) // se asienta: sin escalones y con lugar para el foco
})
foco.addEventListener('click', (e) => torno.checked && (e.stopImmediatePropagation(), e.preventDefault()), true)

// ── Ondas: se le suman a la línea que traía, y se le pueden volver a quitar ──
let lisa = null // cómo era antes de las ondas
let ondeada = '' // cómo quedó con ellas: si la línea cambia por otro lado, el control vuelve a cero
const huella = () => JSON.stringify(app.mio.linea)
function dicenOndas() {
  const n = +$('#ondas').value
  $('#o-ondas').textContent = n || 'ninguna'
  $('#o-hondas').textContent = $('#hondas').value + ' mm'
  $('#hondas-si').hidden = !n
}
for (const id of ['ondas', 'hondas']) {
  const c = $('#' + id)
  c.addEventListener('input', () => {
    if (!lisa) lisa = enPuntos(app.mio, 56)
    const n = +$('#ondas').value
    const alto = lisa.at(-1)[1] || 1
    dicenOndas()
    suena.tope()
    cambia({ linea: lisa.map(([r, h]) => [Math.max(16, r + (n ? +$('#hondas').value * 0.5 * (1 - Math.cos((h / alto) * n * L.TAU)) * (r > 92 ? -1 : 1) : 0)), h, 0]) }, { ms: 150, vivo: true })
    ondeada = huella()
  })
  c.addEventListener('change', () => {
    const era = lisa
    ondeada = null // mientras el motor la revisa
    cambia({}, { ms: 0 })
    ondeada = huella()
    lisa = era
  })
}
oye('mio', () => {
  if (!lisa || ondeada === null) return
  // mientras se arrastra el control, la línea nueva llega aquí antes de apuntarla
  queueMicrotask(() => {
    if (!lisa || ondeada === null || huella() === ondeada) return
    lisa = null
    $('#ondas').value = 0
    dicenOndas()
  })
})

const toca = () => {
  suena.tope()
  vibra(5)
}
$('#texturas').onclick = (e) => {
  const t = e.target.dataset.textura
  if (!t) return
  toca()
  const d = app.mio
  cambia({ textura: t, ...(t === 'gajo' ? { densidad: 44, relieve: 2.1 } : t === 'escama' || t === 'bolita' || t === 'espiga' ? { densidad: t === 'escama' ? 60 : 72, relieve: t === 'bolita' ? 2.1 : t === 'escama' ? 1.8 : 1.5 } : t === 'panal' || t === 'rombo' ? { densidad: 60, relieve: 1.8 } : t !== 'lisa' && d.densidad < 60 ? { densidad: 90, relieve: 1.2 } : {}) }, { ms: 520 })
}
$('#zonas').onclick = (e) => e.target.dataset.zona && (toca(), cambia({ zona: e.target.dataset.zona }, { ms: 620 }))
$('#vueltas').onclick = (e) => e.target.dataset.vuelta && (toca(), cambia({ vuelta: e.target.dataset.vuelta }, { ms: 760 }))
$('#bailes').onclick = (e) => e.target.dataset.baile && (toca(), cambia({ seLadea: e.target.dataset.baile === 'lado' }, { ms: 760 }))
$('#basesOp').onclick = (e) => e.target.dataset.base && (toca(), cambia({ base: e.target.dataset.base }, { ms: 760 }))
$('#plantas').onclick = async (e) => {
  const k = e.target.closest('[data-planta]')?.dataset.planta
  if (!k) return
  toca()
  if (k === 'alguien') return empiezaDuo(app.mio)
  if (k === 'dibujar') {
    const p = await dibujaArriba(app.mio)
    if (p) {
      planta = 'dibujar'
      cambiaMia(L.resuelve({ ...app.mio, planta: p, marca: 1, lados: 0 }))
      muestra(app.mio, { ya: true })
      repon()
    }
    return
  }
  planta = k
  if (k === 'redonda') return cambia({ planta: null, lados: 0 }, { ms: 760 })
  if (k === 'lados') return cambia({ planta: null, lados: app.mio.lados || 5, marca: 0.35 }, { ms: 760 })
  cambia({ planta: L.PLANTAS[k](), marca: 1, lados: 0 }, { ms: 860 })
}
const alAzar = () => {
  const s = Math.floor(Math.random() * 1e6)
  return L.resuelve({ ...L.sazona(L.inventa(s), s), grabado: app.dibujada ? app.mio?.grabado : null })
}
// La primera que sale es la de hoy, la misma para todos. Después, la que caiga
let yaSalio = false
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-dado]') || app.ocupada) return
  toca()
  app.padre = null
  const hoy = !yaSalio && !(app.dibujada && app.mio?.grabado)
  yaSalio = true
  // lo que ya le habías grabado se queda: eso es tuyo
  const d = hoy ? laDeHoy(app.tienda) : alAzar()
  if (!app.dibujada) return void nace(d, hoy ? { texto: 'Esta es la de hoy', abajo: 'A la medianoche ya es otra.' } : {})
  app.escena?.pon(d, { ms: 1150 })
  pintaPueblo(d)
  cambiaMia(d)
})

// ── Abrir y cerrar los controles: el cuaderno se acerca y deja su lugar ──
const hoja = $('#taller')
app.abreTaller = async () => {
  if (!hoja.hidden) return
  hoja.hidden = false
  $('#ajusta').setAttribute('aria-expanded', 'true')
  raiz.classList.add('con-taller')
  traeMotor()
  acerca()
  $('#t-taller').focus({ preventScroll: true })
  suena.papel()
}
app.cierraTaller = ({ foco = false } = {}) => {
  if (hoja.hidden) return
  hoja.hidden = true
  verPiezas(false)
  $('#ajusta').setAttribute('aria-expanded', 'false')
  raiz.classList.remove('con-taller')
  app.cuaderno?.acerca(null)
  app.acomodaFoco()
  if (foco) $('#ajusta').focus({ preventScroll: true })
}
/** Deja la lámpara en medio de lo que no tapan los controles. */
function acerca() {
  if (hoja.hidden || !app.cuaderno) return
  // lo que mide, no dónde va: mientras sube todavía no está en su lugar
  // y todo lo que queda libre sirve para agarrarla
  if (app.cuaderno.lado === 'ancha') {
    Object.assign(foco.style, { left: 0, top: 0, width: innerWidth - hoja.offsetWidth + 'px', height: innerHeight + 'px' })
    return app.cuaderno.acerca({ x: (innerWidth - hoja.offsetWidth) / 2 - 20, y: innerHeight * 0.52, alto: innerHeight * 0.7 })
  }
  const libre = innerHeight - hoja.offsetHeight
  Object.assign(foco.style, { left: 0, top: 0, width: innerWidth + 'px', height: libre + 20 + 'px' })
  app.cuaderno.acerca({ x: innerWidth / 2, y: (libre + 16) / 2, alto: Math.min(libre - 34, innerWidth * 0.96) })
}
addEventListener('resize', () => setTimeout(acerca, 60))
// cada pestaña mide distinto: al cambiar, la lámpara se vuelve a acomodar en lo que queda libre
if (globalThis.ResizeObserver) new ResizeObserver(() => acerca()).observe(hoja)
$('#ajusta').onclick = () => (hoja.hidden ? app.abreTaller() : app.cierraTaller({ foco: true }))
$('#cierra-taller').onclick = () => app.cierraTaller({ foco: true })
hoja.addEventListener('keydown', (e) => e.key === 'Escape' && (e.preventDefault(), app.cierraTaller({ foco: true })))

// ── Colores: hasta cuatro, de abajo hacia arriba ──
function pintaFranjas(d) {
  const t = [0, ...d.cortes, 1]
  const n = d.colores.length
  $('#franjas').innerHTML = `<div class="barra">${d.colores.map((c, i) => `<button type="button" data-franja="${i}" aria-pressed="${i === cual}" aria-label="Color ${i + 1}, ${nombreColor(c)}" style="flex-grow:${(t[i + 1] - t[i]).toFixed(3)};--c:${app.tienda.colores.find((x) => x.id === c)?.plastico || '#999'}"></button>${i < n - 1 && !d.mezcla ? `<span class="corte" role="slider" tabindex="0" data-corte="${i}" aria-label="Dónde acaba el color ${i + 1}" aria-valuemin="3" aria-valuemax="97" aria-valuenow="${Math.round(d.cortes[i] * 100)}"></span>` : ''}`).join('')}</div>${n < 4 ? '<button type="button" class="raya chica" data-otro-color>Otro color</button>' : ''}${n > 1 ? '<button type="button" class="liga chica" data-quita-color>Quitar</button>' : ''}`
}
$('#franjas').addEventListener('click', (e) => {
  const d = app.mio
  const f = e.target.closest('[data-franja]')
  if (f) {
    cual = +f.dataset.franja
    refleja()
    return toca()
  }
  if (e.target.closest('[data-otro-color]')) {
    toca()
    const disponibles = app.tienda.colores.filter((c) => c.activo).map((c) => c.id)
    const nuevo = disponibles.find((c) => !d.colores.includes(c)) || disponibles[0]
    cual = d.colores.length
    cambia({ colores: [...d.colores, nuevo], cortes: [] }, { ms: 620 })
  }
  if (e.target.closest('[data-quita-color]')) {
    toca()
    const colores = d.colores.filter((_, i) => i !== cual)
    cual = Math.max(0, cual - 1)
    cambia({ colores, cortes: [] }, { ms: 620 })
  }
})
const mueveCorte = (i, v, vivo) => {
  const c = [...app.mio.cortes]
  c[i] = Math.min((c[i + 1] ?? 1) - 0.04, Math.max((c[i - 1] ?? 0) + 0.04, v))
  cambia({ cortes: c }, { ms: 0, vivo })
}
$('#franjas').addEventListener('pointerdown', (e) => {
  const s = e.target.closest('[data-corte]')
  if (!s) return
  e.preventDefault()
  const i = +s.dataset.corte
  const mueve = (q) => {
    const r = $('#franjas .barra').getBoundingClientRect()
    mueveCorte(i, (q.clientX - r.left) / r.width, true)
  }
  const fin = () => {
    removeEventListener('pointermove', mueve)
    removeEventListener('pointerup', fin)
    removeEventListener('pointercancel', fin)
    cambia({}, { ms: 0 })
  }
  addEventListener('pointermove', mueve)
  addEventListener('pointerup', fin)
  addEventListener('pointercancel', fin)
})
$('#franjas').addEventListener('keydown', (e) => {
  const s = e.target.closest('[data-corte]')
  const p = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[e.key]
  if (!s || !p) return
  e.preventDefault()
  const i = +s.dataset.corte
  mueveCorte(i, app.mio.cortes[i] + p)
  $(`[data-corte="${i}"]`)?.focus()
})
$('#colores').onclick = (e) => {
  const c = e.target.dataset.color
  if (!c) return
  toca()
  const colores = [...app.mio.colores]
  colores[cual] = c
  cambia({ colores }, { ms: 700 })
}
$('#mezcla').onchange = (e) => (toca(), cambia({ mezcla: e.target.checked }, { ms: 620 }))

// ── Lo demás ──
function verPiezas(si) {
  $('#ver-piezas').setAttribute('aria-pressed', si)
  $('#ver-piezas').textContent = si ? 'Volver a armarla' : 'Ver cómo se arma'
  app.escena?.abre(si)
}
$('#ver-piezas').onclick = (e) => {
  suena.papel()
  verPiezas(e.currentTarget.getAttribute('aria-pressed') !== 'true')
}

$('.lenguetas').onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  $$('.lenguetas button').forEach((x) => {
    const si = x === b
    x.setAttribute('aria-selected', si)
    x.tabIndex = si ? 0 : -1
    $('#' + x.getAttribute('aria-controls')).hidden = !si
  })
  b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calma ? 'auto' : 'smooth' })
}
$('#nombre').oninput = (e) => {
  app.nombre = e.target.value
  memoria.pon('mia', { d: app.mio, n: app.nombre })
  clearTimeout(refleja.t)
  refleja.t = setTimeout(() => pintaLamina($('#muestra'), app.mio, app.nombre, { corta: true }), 200)
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-pedir]')) return
  alaCaja(laMia())
  abrePedido()
})
$('#mandar').onclick = () => abreManda()
$('#en-cuarto').onclick = async () => (await import('./cuarto.js')).abreCuarto()

// Tu celular como lámpara: la dejas en el buró y no se apaga
let seguro = null
$('#de-buro').onclick = async () => {
  const e = await traeMotor()
  if (!e) return avisa('Tu navegador no puede prenderla en 3D.')
  app.cierraTaller()
  app.modo = 'buro'
  raiz.dataset.modo = 'buro'
  $('#buro').hidden = false
  aSolas(true)
  e.encuadra(ENCUADRE.buro(), true)
  e.velo({ fuerza: 0 })
  e.foquito(true)
  try {
    seguro = await navigator.wakeLock?.request('screen')
    document.documentElement.requestFullscreen?.().catch(() => {})
  } catch {}
}
$('#buro').onclick = () => {
  $('#buro').hidden = true
  delete raiz.dataset.modo
  app.modo = 'normal'
  seguro?.release?.()
  seguro = null
  if (document.fullscreenElement) document.exitFullscreen?.()
  aSolas(false)
  muestra(app.mio, { ya: true })
  repon()
}

// Flechas del teclado en pestañas y opciones
document.addEventListener('keydown', (e) => {
  const g = e.target.closest?.('[role=tablist], [role=radiogroup]')
  const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!g || !paso) return
  e.preventDefault()
  const b = $$('[role=tab], [role=radio]', g)
  const s = b[(b.indexOf(e.target) + paso + b.length) % b.length]
  s?.focus()
  s?.click()
})
export { denuevo, parteDe }
