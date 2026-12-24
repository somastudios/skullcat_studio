/* El gato de luz: poner la tuya, acercarte a la de alguien, dar una vuelta */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/index.js'
import { TOTAL, ZONAS, lugar } from '../escena/puestos.js'
import { app, di, oye } from './app.js'
import { repon } from './coreografia.js'
import { abreManda } from './manda.js'
import { parteDe } from './modelos.js'
import { abrePedido, alaCaja } from './pedido.js'
import { suena } from './sonido.js'
import { $, avisa, calma, escapa, espera, memoria, raiz, vibra, visitante } from './util.js'

const seccion = $('#gato')
const etiqueta = $('#etiqueta-gato')
const ficha = $('#ficha-gato')
let luces = []
let viendo = null // la lámpara que se está viendo de cerca
let paseo = false
let vuelo = 0
const mios = () => memoria.lee('gustos', []) || []

export async function cargaGato() {
  let g
  try {
    g = await datos.gato()
  } catch {
    $('#gato-van').textContent = 'No se pudo traer al gato, inténtalo más tarde.'
    return
  }
  luces = g.map((x) => ({ id: x.id, puesto: x.p, nombre: x.n, autor: x.a, codigo: x.c, gustos: x.g, estudio: x.e }))
  cuenta()
  // se leen de a poco, para no trabar el scroll
  const c = app.ciudad
  for (let i = 0; i < luces.length; i += 24) {
    const tanda = luces.slice(i, i + 24).map((l) => ({ ...l, diseno: L.descifra(l.codigo) })).filter((l) => l.diseno)
    c?.pon(tanda)
    await espera(16)
  }
  if (c && !viendo) c.parate(siguiente(), { ya: true })
  app.escena?.estrena() // sus lamparitas también, antes de que llegues
}
const siguiente = () => Math.max(0, ...luces.map((l) => l.puesto)) + 1
function cuenta() {
  const n = luces.length
  $('#gato-van').textContent = n >= TOTAL ? `El gato ya está completo, van ${n.toLocaleString('es-MX')}.` : `Van ${n} de ${TOTAL}, las primeras son nuestras. Dibuja la tuya y prende la que sigue, no tienes que comprarla.`
}

oye('vuelo', (p) => {
  vuelo = p
  seccion.classList.toggle('completo', p > 0.9)
  if (p < 0.85) etiqueta.hidden = true
})
oye('llega', (id) => {
  if (id !== 'gato' && (viendo || paseo)) regresa()
})

// ── Poner la mía ──
$('#poner-mia').onclick = () => {
  const d = $('#manda')
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <h2 id="t-manda" tabindex="-1" autofocus>Tu lámpara va a prender una luz.</h2>
  <p>Cualquiera va a poder verla, darle me gusta y partir de ella para hacer otra.</p>
  <form class="campos" novalidate>
    <label class="campo" for="g-nombre"><span>¿Cómo se llama?</span><input id="g-nombre" maxlength="24" autocomplete="off" value="${escapa(app.nombre)}" placeholder="La de mi buró"></label>
    <label class="campo" for="g-autor"><span>Tu apodo</span><input id="g-autor" maxlength="20" autocomplete="nickname" value="${escapa(memoria.lee('apodo', ''))}"><small>Es lo único tuyo que se ve.</small></label>
    <label class="campo entero" for="g-dedica"><span>Una dedicatoria, si quieres</span><input id="g-dedica" maxlength="140" autocomplete="off"></label>
    <p class="error entero" id="g-error" role="alert"></p>
    <div class="fila entero"><button class="sello" type="submit">Prenderla</button></div>
  </form>`
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    const b = $('button[type=submit]', d)
    b.disabled = true
    b.textContent = 'Subiéndola…'
    const x = { codigo: L.codifica(app.mio), nombre: $('#g-nombre').value.trim(), autor: $('#g-autor').value.trim(), dedicatoria: $('#g-dedica').value.trim(), padre: app.padre }
    memoria.pon('apodo', x.autor)
    try {
      const r = await datos.publica(x)
      d.close()
      await prende({ id: r.id, puesto: r.puesto, nombre: x.nombre, autor: x.autor, codigo: x.codigo, gustos: 0, diseno: app.mio })
    } catch (q) {
      b.disabled = false
      b.textContent = 'Prenderla'
      $('#g-error').textContent = q.message
    }
  }
  d.showModal()
}

/** Tu luz se prende en su lugar, de cerca, y la cámara se aleja hasta que se ve de qué es parte. */
async function prende(l) {
  luces.push(l)
  cuenta()
  const c = app.ciudad
  const { zona } = lugar(l.puesto)
  if (!c) return avisa(`Te tocó ${ZONAS[zona]}.`)
  app.modo = 'gato'
  seccion.classList.add('de-cerca')
  c.vuela(0.0, { seg: 1.2 })
  c.parate(l.puesto)
  app.escena.pon(l.diseno, { ms: 0 })
  await espera(1300)
  app.escena.foquito(false)
  await espera(360)
  app.escena.foquito(true)
  suena.clic()
  suena.luz(l.puesto)
  vibra([10, 30, 20])
  c.pon([l])
  c.parate(l.puesto)
  await espera(1100)
  c.vuela(1, { seg: 3.4 })
  await espera(3000)
  rotulo(l, `Te tocó ${ZONAS[zona]}.`)
  seccion.classList.remove('de-cerca')
  app.modo = 'normal'
  di('publicada', l)
}

function rotulo(l, texto) {
  const p = app.ciudad.dondePuesto(l.puesto)
  etiqueta.innerHTML = `<b>${escapa(texto)}</b>`
  etiqueta.hidden = false
  etiqueta.classList.add('fija')
  etiqueta.style.transform = `translate(${p[0]}px, ${p[1]}px)`
}

// ── Asomarse: con el mouse encima sale el nombre; al tocarla te acercas ──
const quieto = () => app.ciudad && vuelo > 0.9 && !viendo && !paseo && app.modo === 'normal'
const dentro = (e) => !e.target.closest('button, a, .gato-dice, #ficha-gato')
seccion.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || !quieto() || !dentro(e)) return
  const r = app.ciudad.cerca(e.clientX, e.clientY, 26)
  seccion.style.cursor = r ? 'pointer' : ''
  if (!r) return etiqueta.classList.contains('fija') || (etiqueta.hidden = true)
  etiqueta.classList.remove('fija')
  etiqueta.hidden = false
  etiqueta.innerHTML = `<b>${escapa(r.l.nombre || 'Sin nombre')}</b>${r.l.autor ? `<span>de ${escapa(r.l.autor)}</span>` : ''}`
  etiqueta.style.transform = `translate(${r.x}px, ${r.y}px)`
})
seccion.addEventListener('click', (e) => {
  if (!quieto() || !dentro(e)) return
  const r = app.ciudad.cerca(e.clientX, e.clientY, 40)
  if (r) acerca(r.l)
})

async function acerca(l) {
  const c = app.ciudad
  viendo = l
  app.modo = 'gato'
  etiqueta.hidden = true
  seccion.classList.add('de-cerca')
  c.parate(l.puesto)
  app.escena.pon(l.diseno, { ms: 0 })
  c.vuela(0.035, { seg: calma ? 0.01 : 1.7 })
  suena.papel()
  $('#salir-gato').hidden = false
  await espera(900)
  if (viendo === l) muestraFicha(l)
}
async function muestraFicha(l) {
  const pinta = (x) => {
    const puesto = mios().includes(l.id)
    ficha.innerHTML = `<h3 class="alumbrada2">${escapa(l.nombre || 'Sin nombre')}</h3>
      <p>${l.estudio ? 'Del estudio.' : `${l.autor ? `De ${escapa(l.autor)}` : 'De alguien que no dijo quién'}, prende ${ZONAS[lugar(l.puesto).zona]}.`}${x?.padre ? ` Salió de «${escapa(x.padre.nombre || 'otra')}».` : ''}${x?.hijas ? ` De ella ${x.hijas === 1 ? 'salió una' : `salieron ${x.hijas}`}.` : ''}</p>
      ${x?.dedicatoria ? `<p class="dedica">${escapa(x.dedicatoria)}</p>` : ''}
      <div class="fila"><button class="sello" type="button" data-g="pedir">Pedirla</button><button class="raya" type="button" data-g="parte">Partir de esta</button></div>
      <div class="fila chicos"><button class="liga" type="button" data-g="gusta" aria-pressed="${puesto}">${puesto ? 'Me gusta' : 'Dar me gusta'}${l.gustos ? `, ${l.gustos}` : ''}</button><button class="liga" type="button" data-g="manda">Mandarla</button><button class="liga" type="button" data-g="otra">Ver otra</button>${l.estudio ? '' : '<button class="liga" type="button" data-g="reporta">Reportar</button>'}</div>`
    ficha.hidden = false
  }
  pinta()
  const x = await datos.lampara(l.id).catch(() => null)
  if (viendo === l && x) pinta(x)
}
ficha.addEventListener('click', async (e) => {
  const q = e.target.closest('[data-g]')?.dataset.g
  const l = viendo
  if (!q || !l) return
  if (q === 'pedir') {
    alaCaja({ tipo: 'medida', codigo: l.codigo, nombre: l.nombre, diseno_id: l.id })
    abrePedido()
  }
  if (q === 'parte') {
    regresa({ ya: true })
    parteDe(L.resuelve(l.diseno), { padre: l.id })
  }
  if (q === 'manda') abreManda(l.diseno, { nombre: l.nombre })
  if (q === 'otra') {
    const otras = luces.filter((o) => o !== l && app.ciudad.lampara(o.puesto))
    const s = app.ciudad.lampara(otras[Math.floor(Math.random() * otras.length)].puesto)
    ficha.hidden = true
    saltaA(s)
  }
  if (q === 'gusta') {
    const b = e.target
    b.disabled = true
    try {
      const r = await datos.gusta(l.id, visitante())
      l.gustos = r.gustos
      const lista = mios().filter((i) => i !== l.id)
      memoria.pon('gustos', r.puesto ? [...lista, l.id] : lista)
      app.ciudad.refresca()
      if (r.puesto) {
        suena.luz(l.gustos)
        app.escena.pulso(1.5)
        setTimeout(() => app.escena.pulso(1), 260)
      }
      b.setAttribute('aria-pressed', r.puesto)
      b.textContent = `${r.puesto ? 'Me gusta' : 'Dar me gusta'}${l.gustos ? `, ${l.gustos}` : ''}`
    } catch (x) {
      avisa(x.message)
    }
    b.disabled = false
  }
  if (q === 'reporta') {
    e.target.parentElement.innerHTML = '<span>¿Qué tiene?</span><button class="liga" type="button" data-r="grosero">Es grosera</button><button class="liga" type="button" data-r="datos">Trae datos de alguien</button><button class="liga" type="button" data-r="copia">Es una copia</button>'
  }
})
ficha.addEventListener('click', async (e) => {
  const m = e.target.closest('[data-r]')?.dataset.r
  if (!m || !viendo) return
  await datos.reporta(viendo.id, visitante(), m).catch(() => {})
  avisa('Gracias, la vamos a revisar.')
  muestraFicha(viendo)
})

/** De una a otra: sube un poco, cruza y baja. */
async function saltaA(l) {
  const c = app.ciudad
  viendo = l
  c.vuela(0.3, { seg: calma ? 0.01 : 1 })
  await espera(650)
  c.parate(l.puesto)
  await espera(620)
  if (viendo !== l) return
  app.escena.pon(l.diseno, { ms: 0 })
  c.vuela(0.035, { seg: calma ? 0.01 : 1.3 })
  await espera(900)
  if (viendo === l) muestraFicha(l)
}

// ── Dar una vuelta: la cámara camina sola entre las lámparas ──
$('#recorrer').onclick = async () => {
  if (!app.ciudad || paseo) return
  paseo = true
  app.modo = 'gato'
  seccion.classList.add('de-cerca')
  raiz.dataset.paseo = ''
  $('#salir-gato').hidden = false
  const c = app.ciudad
  let l = c.lista[Math.floor(Math.random() * c.lista.length)]
  const vistas = new Set()
  c.parate(l.puesto)
  c.vuela(0.17, { seg: 2.6 })
  while (paseo) {
    vistas.add(l)
    c.parate(l.puesto)
    app.escena.pon(l.diseno, { ms: 0 })
    await espera(1500)
    if (!paseo) return
    const p = c.donde(l)
    etiqueta.classList.add('fija')
    etiqueta.innerHTML = `<b>${escapa(l.nombre || 'Sin nombre')}</b>${l.autor ? `<span>de ${escapa(l.autor)}</span>` : ''}`
    etiqueta.style.transform = `translate(${p[0]}px, ${p[1]}px)`
    etiqueta.hidden = false
    await espera(1700)
    etiqueta.hidden = true
    // la vecina más cercana que no hayamos visto
    if (vistas.size >= c.lista.length) vistas.clear()
    const de = l
    l = c.lista.filter((o) => !vistas.has(o) && o !== de).sort((a, b) => Math.hypot(a.x - de.x, a.z - de.z) - Math.hypot(b.x - de.x, b.z - de.z))[0] || c.lista[0]
    app.escena.despierta()
  }
}
function regresa({ ya = false } = {}) {
  paseo = false
  viendo = null
  delete raiz.dataset.paseo
  ficha.hidden = true
  etiqueta.hidden = true
  $('#salir-gato').hidden = true
  seccion.classList.remove('de-cerca')
  const c = app.ciudad
  if (!c) return
  app.modo = 'normal'
  if (ya) {
    c.parate(siguiente(), { ya: true })
    return repon({ ya: true })
  }
  c.vuela(1, { seg: 1.8 })
  setTimeout(() => {
    if (viendo || paseo) return
    c.parate(siguiente())
    app.escena.pon(app.mio, { ms: 0 })
    repon()
  }, calma ? 0 : 1500)
}
$('#salir-gato').onclick = () => regresa()
addEventListener('keydown', (e) => e.key === 'Escape' && (viendo || paseo) && !document.querySelector('dialog[open]') && regresa())
