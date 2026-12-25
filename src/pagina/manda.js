/* Mandársela a alguien: llega apagada y quien la recibe la prende.
   Y hacerla entre dos: uno la dibuja de lado, el otro desde arriba, y nadie ve la otra mitad hasta el final. */
import * as L from '../../motor/index.js'
import { datos, EJEMPLO } from '../comun/datos/index.js'
import { app, cambiaMia, di, oye } from './app.js'
import { dibujaArriba } from './arriba.js'
import { PUEBLO, irA, luz } from './coreografia.js'
import { aTinta, borra, denuevo, dice, nace, titulo, yaTocaron } from './dibujo.js'
import { mini, pintaLamina } from './lamina.js'
import { suena } from './sonido.js'
import { $, archivo, avisa, comparte, escapa, espera, guarda, memoria, pesos, pide, raiz } from './util.js'
import { muestra, traeMotor } from './vivo.js'

const d = $('#manda')
const raizUrl = () => location.href.split(/[?#]/)[0].replace(/index\.html$/, '')
const limpio = (t, n) => String(t || '').replace(/[<>]/g, '').trim().slice(0, n)

export function ligaDe(dis, { nombre = '', de = '', mensaje = '', autores = '' } = {}) {
  const q = new URLSearchParams({ d: L.codifica(dis) })
  if (nombre) q.set('n', nombre)
  if (de) q.set('p', de)
  if (mensaje) q.set('m', mensaje)
  if (autores) q.set('a', autores)
  if (EJEMPLO) q.set('ejemplo', '')
  return `${raizUrl()}l/?${q}`
}

/** La hoja para mandarla. */
export function abreManda(dis = app.mio, { nombre = app.nombre, autores = app.autores } = {}) {
  const de = memoria.lee('apodo', '')
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <h2 id="t-manda" tabindex="-1" autofocus>Mándala apagada.</h2>
  <p>Quien la reciba la va a prender. Lo que escribas se lee hasta que hay luz.</p>
  <div class="dos"><canvas id="manda-dibujo" width="360" height="380" aria-hidden="true"></canvas>
  <form class="campos" novalidate>
    <label class="campo entero" for="m-de"><span>¿De parte de quién?</span><input id="m-de" maxlength="20" autocomplete="given-name" value="${escapa(de)}"></label>
    <label class="campo entero" for="m-mensaje"><span>Qué le quieres decir</span><textarea id="m-mensaje" maxlength="140" rows="3" placeholder="Para que ya no leas a oscuras."></textarea></label>
    <div class="fila entero"><button class="sello" type="submit">Mandarla</button><button class="raya" type="button" id="m-lamina">Guardar su lámina</button></div>
    <p class="chico entero" id="m-dice" role="status"></p>
  </form></div>`
  mini($('#manda-dibujo'), dis, { gruesa: 2.4, fina: 0.8, meridianos: 20 })
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    const quien = limpio($('#m-de').value, 20)
    memoria.pon('apodo', quien)
    const url = ligaDe(dis, { nombre: limpio(nombre, 24), de: quien, mensaje: limpio($('#m-mensaje').value, 140), autores })
    const r = await comparte({ titulo: 'Te dibujaron una lámpara', texto: quien ? `${quien} te dibujó una lámpara. Está apagada, préndela.` : 'Te dibujaron una lámpara. Está apagada, préndela.', url })
    if (r === 'copiada') $('#m-dice').textContent = 'Liga copiada, pégala donde quieras mandarla.'
    if (r === 'no') $('#m-dice').innerHTML = `Copia esta liga: <a href="${escapa(url)}">${escapa(url)}</a>`
  }
  $('#m-lamina').onclick = async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 })
    await pintaLamina(c, dis, nombre, { autores })
    c.toBlob((b) => guarda(`lamina-${archivo(nombre)}.png`, b), 'image/png')
  }
  d.showModal()
}

// ── Entre dos ──
/** Empieza. Si ya hay una lámpara en el taller, esa es la primera mitad; si no, se dibuja. */
export function empiezaDuo(dis = null) {
  if (dis) return mandaMitad(dis)
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <h2 id="t-manda" tabindex="-1" autofocus>Una lámpara entre dos.</h2>
  <p>Tú la dibujas de lado. Le mandas una liga a alguien y esa persona la dibuja desde arriba, sin ver lo que hiciste.</p>
  <p>La lámpara sale de las dos.</p>
  <div class="fila"><button class="sello" type="button" id="duo-va">Dibujar mi mitad</button></div>`
  d.showModal()
  $('#duo-va').onclick = () => {
    d.close()
    if (app.dibujada) denuevo()
    app.duo = true
    raiz.dataset.duo = ''
    titulo('Tú la dibujas de lado', 'Una línea de abajo hacia arriba, y se la mandas.')
    irA('tuya')
  }
}
document.addEventListener('click', (e) => e.target.closest('[data-duo]') && empiezaDuo())
function mandaMitad(dis) {
  const de = memoria.lee('apodo', '')
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <h2 id="t-manda" tabindex="-1" autofocus>Tu mitad ya está.</h2>
  <p>Mándasela a quien quieras que dibuje la otra. No va a ver la tuya hasta que termine.</p>
  <form class="campos" novalidate><label class="campo entero" for="m-de"><span>¿Cómo te llamas?</span><input id="m-de" maxlength="20" autocomplete="given-name" value="${escapa(de)}"></label>
  <div class="fila entero"><button class="sello" type="submit">Mandar mi mitad</button><button class="raya" type="button" id="duo-yo">Dibujarla yo</button></div><p class="chico entero" id="m-dice" role="status"></p></form>`
  if (!d.open) d.showModal()
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    const quien = limpio($('#m-de').value, 20)
    memoria.pon('apodo', quien)
    const q = new URLSearchParams({ duo: L.codifica(dis) })
    if (quien) q.set('p', quien)
    if (EJEMPLO) q.set('ejemplo', '')
    const url = `${raizUrl()}l/?${q}`
    const r = await comparte({ titulo: 'Falta tu mitad', texto: `${quien || 'Alguien'} dibujó media lámpara. Te toca la otra mitad.`, url })
    if (r === 'copiada') $('#m-dice').textContent = 'Liga copiada, pégala donde quieras mandarla.'
    if (r === 'no') $('#m-dice').innerHTML = `Copia esta liga: <a href="${escapa(url)}">${escapa(url)}</a>`
  }
  $('#duo-yo').onclick = () => {
    d.close()
    completa(dis, 'ti')
  }
}
oye('mitad', (dis) => {
  delete raiz.dataset.duo
  app.duo = false
  denuevo({ sube: false })
  yaTocaron()
  dice('esta es tu mitad')
  mandaMitad(dis)
})

async function completa(dis, de) {
  app.ocupada = true
  const p = await dibujaArriba(dis, { dice: de && de !== 'ti' ? `${de} ya la dibujó de lado. Te toca desde arriba.` : 'Ahora dibújala desde arriba.', boton: 'Juntar las dos' })
  app.ocupada = false
  if (!p) {
    denuevo({ sube: false })
    return
  }
  const junta = L.resuelve({ ...dis, planta: p, marca: 1, lados: 0 })
  await nace(junta, { texto: de && de !== 'ti' ? `${de} y tú la hicieron` : 'Salió de las dos líneas', abajo: 'Ninguno de los dos vio la mitad del otro.' })
  if (de && de !== 'ti') {
    app.autores = de + ' y alguien más'
    const pie = $('#pie-despues')
    pie.classList.add('con-mas')
    pie.insertAdjacentHTML('beforeend', `<button class="raya" type="button" id="regresa">Que ${escapa(de)} la vea</button>`)
    $('#regresa').onclick = () => {
      app.autores = `${de} y ${memoria.lee('apodo', '') || 'tú'}`
      abreManda(app.mio, { autores: app.autores })
    }
  }
}

// ── Cuando llega una ──
/** Si la liga trae una lámpara, la página abre a oscuras con ella apagada. Regresa true si la hubo. */
export async function recibe() {
  const duo = pide.get('duo')
  if (duo) {
    const dis = L.descifra(duo)
    if (!dis || !(await traeMotor())) return false
    yaTocaron()
    completa(L.resuelve(dis), limpio(pide.get('p'), 20))
    return true
  }
  let dis = pide.get('d') ? L.descifra(pide.get('d')) : null
  const x = { nombre: limpio(pide.get('n'), 24), de: limpio(pide.get('p'), 20), mensaje: limpio(pide.get('m'), 140), autores: limpio(pide.get('a'), 44) }
  const id = pide.get('l')
  if (!dis && id) {
    const l = await datos.lampara(id).catch(() => null)
    if (l) {
      dis = L.descifra(l.codigo)
      Object.assign(x, { nombre: l.nombre, de: l.autor, mensaje: l.dedicatoria })
      app.padre = l.id
    }
  }
  if (!dis) {
    if (pide.has('d') || id) avisa('Esa lámpara ya no se puede abrir.')
    return false
  }
  dis = L.resuelve(dis)
  app.codigoPadre = app.padre ? L.codifica(dis) : null
  yaTocaron()
  app.modo = 'regalo'
  raiz.dataset.modo = 'regalo'
  app.nombre = x.nombre
  app.autores = x.autores
  $('#nombre').value = x.nombre
  $('#pie-antes').hidden = true
  $('#pista').style.opacity = 0
  $('#zona').classList.add('hecha')
  borra()
  irA('tuya', { ya: true })
  app.apagado = true
  app.cuaderno?.prende(PUEBLO, false, { ya: true })
  titulo(x.autores ? `${x.autores} hicieron una lámpara` : x.de ? `${x.de} te dibujó una lámpara` : 'Te dibujaron una lámpara', 'Está apagada. Tócala.')
  document.body.style.overflow = 'hidden'
  const e = await muestra(dis, { ya: true })
  app.alJalar = prende
  if (!e) {
    // sin el motor (no hubo señal, o no hay tarjeta de video) la lámpara va a tinta, y ya prendida: no se deja a nadie frente a un regalo que no abre
    if (app.cuaderno) aTinta(dis)
    prende()
  }

  async function prende() {
    if (app.modo !== 'regalo') return
    app.modo = 'normal'
    raiz.dataset.modo = 'regalo-prendido'
    app.dibujada = true
    luz(true)
    suena.clic()
    cambiaMia(dis)
    await espera(520)
    app.cuaderno?.pueblo(true)
    const firma = [x.nombre && `Se llama ${x.nombre}.`, x.de && `De parte de ${x.de}.`].filter(Boolean).join(' ')
    titulo(x.mensaje || x.nombre || 'Ya hay luz', x.mensaje || !x.nombre ? firma : x.de ? `De parte de ${x.de}.` : '', { recado: !!x.mensaje })
    const pie = document.createElement('div')
    pie.id = 'pie-regalo'
    pie.className = 'fila'
    pie.innerHTML = '<button class="sello" type="button" data-pedir>La quiero por ' + pesos(L.precio(app.mio, app.tienda.tarifas).centavos) + '</button><button class="raya" type="button" id="hacer-mia">Dibujar la mía</button>'
    $('#pie-regalo')?.remove()
    $('#tuya .pie').append(pie)
    $('#tuya .pie').classList.add('de-regalo')
    document.body.style.overflow = ''
    delete raiz.dataset.modo
    $('#hacer-mia').onclick = () => {
      pie.remove()
      $('#tuya .pie').classList.remove('de-regalo')
      denuevo()
    }
  }
  di('regalo', dis)
  return true
}
