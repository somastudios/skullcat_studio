/* La hoja de pedido: qué te llevas, cómo la recibes, cómo la pagas. Al final cae el sello. */
import * as L from '../../motor/index.js'
import { SHOPIFY } from '../comun/config.js'
import { SELLO } from '../comun/sello.js'
import { EJEMPLO, datos } from '../comun/datos/index.js'
import { app, modeloDe, oye } from './app.js'
import { bancos } from './banco.js'
import { cajita, yaPediste } from './cajita.js'
import { irA, repon } from './coreografia.js'
import { mini } from './lamina.js'
import { hayPedidos, recuerda, traePedidos } from './mispedidos.js'
import { fotoDe, fotoPara, nombreColor } from './modelos.js'
import { suena } from './sonido.js'
import { $, $$, calma, escapa, espera, memoria, pesos, uuid, vibra } from './util.js'
import { ligaLetras, ligaSigue } from '../comun/ligas.js'
import { cuenta, llego } from './llego.js'

const d = $('#pedido')
let caja = (memoria.lee('caja', []) || []).filter((x) => x && (x.modelo || x.codigo))
const forma = { entrega: null, nombre: '', telefono: '', correo: '', calle: '', colonia: '', cp: '', ciudad: '', estado: 'Jalisco', referencias: '', regalo: false, para: '', mensaje: '', apodo: '', forma: null, nota: '', avisos: false, ...memoria.lee('datos', {}) }
let llave = null
let enviando = false
let error = ''

const ESTADOS = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas']
const NOMBRE_FORMA = { mercadopago: 'Con Mercado Pago', transferencia: 'Transferencia', efectivo: 'Efectivo' }

/** Lo que cuesta cada renglón. Es para enseñarlo: el servidor lo vuelve a calcular. */
function renglon(x) {
  if (x.tipo === 'modelo') {
    const m = modeloDe(x.modelo)
    return m && { titulo: m.nombre, abajo: nombreColor(x.color), centavos: m.centavos, foto: fotoPara(m, x.color), diseno: m.diseno && L.sanea({ ...m.diseno, colores: [x.color] }), hay: m.existencias }
  }
  const dis = L.descifra(x.codigo)
  if (!dis) return null
  const p = L.precio(dis, app.tienda.tarifas)
  const m = L.medidas(dis)
  return { titulo: x.nombre || 'Sin nombre', abajo: `A la medida, ${Math.round(m.frente / 10)} × ${Math.round(m.alto / 10)} cm, ${[...new Set(dis.colores)].map(nombreColor).join(' y ').toLowerCase()}`, centavos: p.centavos, diseno: dis }
}
const vivos = () => caja.map((x, i) => ({ x, i, r: renglon(x) })).filter((q) => q.r)
export function cuentas() {
  const sub = vivos().reduce((s, { x, r }) => s + r.centavos * x.cantidad, 0)
  const e = app.tienda.envio
  const envio = forma.entrega === 'envio' ? (sub >= e.gratis_desde ? 0 : e.centavos) : 0
  return { sub, envio, total: sub + envio, falta: Math.max(0, e.gratis_desde - sub) }
}
const cuantasLlevas = () => caja.reduce((s, x) => s + x.cantidad, 0)
function guarda() {
  memoria.pon('caja', caja)
  const n = cuantasLlevas()
  cajita(n, { cae: !d.open })
}
export function alaCaja(x) {
  const igual = caja.find((c) => (x.tipo === 'modelo' ? c.modelo === x.modelo && c.color === x.color : c.codigo === x.codigo))
  if (igual) {
    if (x.tipo === 'modelo' && !d.open) igual.cantidad = Math.min(20, igual.cantidad)
    if (x.nombre) igual.nombre = x.nombre
  } else caja.push({ cantidad: 1, ...x })
  llave = null
  guarda()
}
guarda()

const campo = (id, texto, { tipo = 'text', ancho = '', auto = '', modo = '', max = 80, ayuda = '', pon = '' } = {}) => `<label class="campo ${ancho}" for="f-${id}"><span>${texto}</span><input id="f-${id}" name="${id}" type="${tipo}" value="${escapa(forma[id])}" maxlength="${max}"${auto ? ` autocomplete="${auto}"` : ''}${modo ? ` inputmode="${modo}"` : ''}${pon ? ` placeholder="${pon}"` : ''}>${ayuda ? `<small>${ayuda}</small>` : ''}</label>`
const opcion = (grupo, valor, titulo, abajo) => `<label class="opcion"><input type="radio" name="${grupo}" value="${valor}"${forma[grupo] === valor ? ' checked' : ''}><span><b>${titulo}</b>${abajo ? `<small>${abajo}</small>` : ''}</span></label>`

function pinta() {
  const V = vivos()
  const T = app.tienda
  const c = cuentas()
  const recoger = T.envio.recoger !== false
  if (!forma.entrega || (forma.entrega === 'recoger' && !recoger)) forma.entrega = recoger ? 'recoger' : 'envio'
  const mias = V.filter(({ x }) => x.tipo !== 'modelo' && !x.ajena) // las que dibujaste tú: de esas decides quién las ve
  const formas = T.cobros.filter((k) => k.forma !== 'efectivo' || forma.entrega === 'recoger')
  if (!formas.some((k) => k.forma === forma.forma)) forma.forma = formas[0]?.forma || null
  if (!V.length) {
    d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button><div class="orden vacia"><h2 id="t-pedido" tabindex="-1" autofocus>${ya.length || hayPedidos() ? 'Lo que ya pediste' : 'No llevas nada todavía.'}</h2>${misPedidos()}
      ${ya.length || hayPedidos() ? '' : '<p>Escoge una de las nuestras o dibuja la tuya.</p><div class="fila"><a class="sello" href="#tuya" data-cierra>Dibujar la mía</a><a class="raya" href="#mod-01" data-cierra>Ver las lámparas</a></div>'}${buscador()}</div>`
    return
  }
  const renglones = `<ul class="renglones">${V.map(({ x, i, r }) => `<li><canvas data-mini="${i}" width="120" height="140" aria-hidden="true"></canvas>
      <div><h3>${escapa(r.titulo)}</h3><p>${escapa(r.abajo)}</p>
      <div class="cuantas" role="group" aria-label="Cuántas ${escapa(r.titulo)}"><button type="button" data-menos="${i}" aria-label="${x.cantidad > 1 ? 'Una menos' : 'Quitar'}">−</button><output>${x.cantidad}</output><button type="button" data-mas="${i}" aria-label="Una más"${r.hay !== null && r.hay !== undefined && x.cantidad >= r.hay ? ' disabled' : ''}>+</button></div></div>
      <p class="precio">${pesos(r.centavos * x.cantidad)}</p></li>`).join('')}</ul>`
  forma.ve ||= memoria.lee('ve') || 'publica' // si en el taller ya dijo que privada, se respeta
  const apodo = mias.length ? `<fieldset class="quien"><legend>¿Quién ${mias.length > 1 ? 'las' : 'la'} puede ver?</legend><div class="opciones2">
      ${opcion('ve', 'publica', 'Todos', `Sale en la repisa, y al pagarla prende su luz en el Skullcat.`)}
      ${opcion('ve', 'privada', 'Nomás yo', 'No sale en ningún lado. Lo puedes cambiar después.')}
    </div>${forma.ve === 'publica' ? `<div class="campos">${campo('apodo', 'Tu apodo', { max: 20, ancho: 'entero', ayuda: 'Con este nombre sale. Si lo dejas vacío, sale sin nombre.' })}</div>` : ''}</fieldset>` : ''
  const regalo = `<label class="interruptor"><input type="checkbox" role="switch" name="regalo"${forma.regalo ? ' checked' : ''}><span>Es un regalo</span></label>
    <div class="campos" id="regalo"${forma.regalo ? '' : ' hidden'}>${campo('para', '¿Para quién es?', { max: 40 })}<label class="campo entero" for="f-mensaje"><span>Qué le ponemos en la lámina</span><textarea id="f-mensaje" name="mensaje" maxlength="140" rows="2">${escapa(forma.mensaje)}</textarea><small>La caja va sin precio.</small></label></div>`
  d.innerHTML = SHOPIFY ? `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <form class="orden" novalidate>
    <h2 id="t-pedido" tabindex="-1" autofocus>Tu pedido</h2>
    ${renglones}
    ${apodo}
    ${regalo}
    <dl class="cuenta"><dt class="total">Lámparas</dt><dd class="total">${pesos(c.sub)}</dd></dl>
    <p class="error" role="alert" id="error-pedido">${escapa(error)}</p>
    <button class="sello grande" type="submit">${enviando ? 'Abriendo el pago…' : 'Ir a pagar'}</button>
    <p class="chico">Ahí pones tu dirección y escoges cómo pagar. Prepararla toma de ${T.tiempos.min} a ${T.tiempos.max} días hábiles. Lo demás está en <a href="${ligaLetras()}" target="_blank">las letras chicas</a>.</p>
  </form>` : `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <form class="orden" novalidate>
    <h2 id="t-pedido" tabindex="-1" autofocus>Tu pedido</h2>
    ${yaTienes()}${renglones}
    <fieldset><legend>¿Cómo la recibes?</legend><p class="tarda">Prepararla toma de ${T.tiempos.min} a ${T.tiempos.max} días hábiles${forma.entrega === 'envio' ? ', después sigue la paquetería' : ''}.</p><div class="opciones2">
      ${recoger ? opcion('entrega', 'recoger', 'Paso por ella', escapa(T.envio.donde)) : ''}
      ${opcion('entrega', 'envio', 'Mándenmela', c.sub >= T.envio.gratis_desde ? 'Gratis, a todo México' : `${pesos(T.envio.centavos)}, a todo México. Te faltan ${pesos(c.falta)} para que sea gratis.`)}
    </div></fieldset>
    <div class="campos">${campo('nombre', 'Tu nombre', { auto: 'name' })}${campo('telefono', 'Tu WhatsApp', { tipo: 'tel', auto: 'tel-national', modo: 'numeric', max: 16, ayuda: 'Por aquí te avisamos cuando esté lista.' })}</div>
    ${apodo}
    <label class="interruptor"><input type="checkbox" role="switch" name="avisos"${forma.avisos ? ' checked' : ''}><span>Avísenme cuando haya lámparas nuevas</span></label>
    <div class="campos"${forma.entrega === 'envio' ? '' : ' hidden'} id="direccion">${campo('calle', 'Calle y número', { auto: 'street-address', ancho: 'entero' })}${campo('colonia', 'Colonia', { auto: 'address-level3' })}${campo('cp', 'Código postal', { auto: 'postal-code', modo: 'numeric', max: 5 })}${campo('ciudad', 'Ciudad', { auto: 'address-level2' })}<label class="campo" for="f-estado"><span>Estado</span><select id="f-estado" name="estado" autocomplete="address-level1">${ESTADOS.map((e) => `<option${e === forma.estado ? ' selected' : ''}>${e}</option>`).join('')}</select></label>${campo('referencias', 'Cómo reconocer la casa', { ancho: 'entero', max: 120 })}</div>
    ${regalo}
    <fieldset><legend>¿Cómo pagas?</legend><div class="opciones2">${formas.map((k) => opcion('forma', k.forma, NOMBRE_FORMA[k.forma], escapa(k.dice || '') + (k.modo === 'prueba' && k.forma === 'mercadopago' ? '. Está en modo de prueba, no cobra nada.' : ''))).join('') || '<p>Todavía no hay cómo pagar aquí, escríbenos por Instagram.</p>'}</div></fieldset>
    <dl class="cuenta"><dt>Lámparas</dt><dd>${pesos(c.sub)}</dd>${forma.entrega === 'envio' ? `<dt>Envío</dt><dd>${c.envio ? pesos(c.envio) : 'gratis'}</dd>` : ''}<dt class="total">Total</dt><dd class="total">${pesos(c.total)}</dd></dl>
    <p class="error" role="alert" id="error-pedido">${escapa(error)}</p>
    <button class="sello grande" type="submit"${formas.length ? '' : ' disabled'}>${enviando ? 'Mandándolo…' : forma.forma === 'mercadopago' ? 'Pedir y pagar' : 'Hacer el pedido'}</button>
    ${T.demo ? '<p class="chico">Esto es un ejemplo: no se cobra ni se imprime nada.</p>' : ''}
    <p class="chico">Skullcat Studio guarda tus datos para hacer, cobrar y entregar tu pedido. Lo demás está en <a href="${ligaLetras()}" target="_blank">las letras chicas</a>.</p>
  </form>`
  V.forEach(({ i, r }) => {
    const lienzo = $(`[data-mini="${i}"]`, d)
    if (r.diseno) mini(lienzo, r.diseno)
    else if (r.foto) {
      const im = new Image()
      im.onload = () => lienzo.getContext('2d').drawImage(im, 0, 0, 120, 140)
      im.src = fotoDe(r.foto)
    }
  })
}
function lee() {
  const f = $('form', d)
  if (!f) return
  for (const [k, v] of new FormData(f)) if (k in forma) forma[k] = v
  forma.regalo = !!f.regalo?.checked
  forma.avisos = !!f.avisos?.checked
  const { apodo, nombre, telefono, correo, calle, colonia, cp, ciudad, estado, referencias, entrega } = forma
  memoria.pon('datos', { apodo, nombre, telefono, correo, calle, colonia, cp, ciudad, estado, referencias, entrega })
}
const repinta = () => {
  lee()
  const foco = document.activeElement?.id
  const y = d.scrollTop
  pinta()
  d.scrollTop = y
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true })
}

export function abrePedido() {
  error = ''
  llave ||= uuid()
  pinta()
  if (!d.open) d.showModal()
  d.scrollTop = 0
  if (caja.length) cuenta('abre')
  else preguntaPedidos()
  suena.papel()
}
$('#abre-caja').onclick = abrePedido

// ── Lo que ya pediste: la página se acuerda, y desde otro celular se busca ──
let ya = [] // { folio, token, p, va }
let buscando = ''
export async function preguntaPedidos() {
  if (!hayPedidos()) return
  ya = await traePedidos()
  const v = ya.find((x) => x.va.vivo)
  yaPediste(v ? { corto: v.va.corto, dice: `${v.folio}, ${v.va.dice.toLowerCase()}` } : null)
  if (v) {
    $('#caja-dice').textContent = `Tu pedido ${v.folio}: ${v.va.dice[0].toLowerCase()}${v.va.dice.slice(1)}.`
    const b = $('#caja .fila .sello')
    b.textContent = 'Ver cómo va'
    b.href = ligaSigue(v.token, { mas: EJEMPLO ? '&ejemplo' : '' })
    b.dataset.fuera = ''
  }
  if (d.open && $('.orden.vacia', d)) pinta()
}
const misPedidos = () => (ya.length ? `<ul class="mis-pedidos">${ya.map((x) => `<li><a href="${escapa(ligaSigue(x.token, { mas: EJEMPLO ? '&ejemplo' : '' }))}"><b>${escapa(x.folio)}</b><span>${escapa(x.p ? x.p.partidas.map((q) => q.nombre).join(', ') : '')}</span><i style="--va:${x.va.cuanto}"></i><small>${escapa(x.va.dice)}</small></a></li>`).join('')}</ul>` : hayPedidos() ? '<p>Preguntando cómo va…</p>' : '')
/** Con algo en la caja, lo que ya pediste va en un renglón. */
const yaTienes = () => { const V = ya.filter((x) => x.va.vivo && x.p); return V.length ? `<p class="ya-tienes">${V.map((x) => `<a href="${escapa(ligaSigue(x.token, { mas: EJEMPLO ? '&ejemplo' : '' }))}">${escapa(x.folio)}</a>, ${escapa(x.va.dice[0].toLowerCase() + x.va.dice.slice(1))}`).join('<br>')}</p>` : '' }
const buscador = () => `<form class="busca-pedido" novalidate><h3>¿Pediste desde otro lado?</h3><div class="campos"><label class="campo" for="b-folio"><span>Tu folio</span><input id="b-folio" name="folio" autocomplete="off" maxlength="10" placeholder="SK-0021"></label><label class="campo" for="b-tel"><span>Tu WhatsApp</span><input id="b-tel" name="tel" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="16"></label></div><p class="error" role="alert">${escapa(buscando)}</p><button class="raya" type="submit">Buscar mi pedido</button></form>`
d.addEventListener('submit', async (e) => {
  if (!e.target.matches('.busca-pedido')) return
  e.preventDefault()
  e.stopImmediatePropagation()
  const f = e.target
  const dice = (t) => ($('.error', f).textContent = buscando = t)
  if (!f.folio.value.trim()) return dice('Falta tu folio, viene en tu liga y en la caja.')
  if (f.tel.value.replace(/\D/g, '').slice(-10).length !== 10) return dice('Tu WhatsApp debe tener 10 dígitos.')
  const b = $('button', f)
  b.disabled = true
  dice('')
  try {
    const token = await datos.busca(f.folio.value, f.tel.value)
    if (token) return void (location.href = ligaSigue(token, { mas: EJEMPLO ? '&ejemplo' : '' }))
    dice('No encontramos ese pedido, revisa tu folio y tu WhatsApp.')
  } catch (x) {
    dice(x.message)
  }
  b.disabled = false
}, true)
$('#ver-pedido').onclick = () => (caja.length ? abreLista() : abrePedido())
function abreLista() { // con algo en la caja, lo que ya pediste se ve aparte
  const lleva = caja
  caja = []
  abrePedido()
  caja = lleva
}
// si la hoja se abrió antes de que llegaran los datos, se corrige sola: precios, formas de pago y lo que queda
oye('tienda', () => d.open && $('form', d) && !enviando && repinta())
d.addEventListener('close', () => {
  lee()
  cajita(cuantasLlevas(), { cae: true }) // hasta que se cierra la hoja se ve caer
  if ($('.orden.hecha', d)) return irA('caja') // ya la pediste: el cuaderno se va a la hoja de la caja en que te llega
  repon()
})
// en cuanto corriges, deja de regañarte
d.addEventListener('input', (e) => {
  if (!e.target.matches('[aria-invalid]')) return
  e.target.removeAttribute('aria-invalid')
  $('#error-pedido').textContent = error = ''
})
d.addEventListener('change', (e) => {
  if (['entrega', 'forma', 'regalo', 've'].includes(e.target.name)) {
    suena.tope()
    repinta()
  } else lee()
})
d.addEventListener('click', (e) => {
  const mas = e.target.closest('[data-mas]')
  const menos = e.target.closest('[data-menos]')
  if (mas) caja[+mas.dataset.mas].cantidad = Math.min(20, caja[+mas.dataset.mas].cantidad + 1)
  if (menos) {
    const x = caja[+menos.dataset.menos]
    if (--x.cantidad < 1) caja.splice(+menos.dataset.menos, 1)
  }
  if (mas || menos) {
    llave = uuid()
    guarda()
    suena.tope()
    repinta()
  }
})

function revisa() {
  if (SHOPIFY) return // lo demás lo pregunta Shopify al pagar
  if (forma.nombre.trim().length < 2) return ['nombre', 'Falta tu nombre.']
  if (forma.telefono.replace(/\D/g, '').slice(-10).length !== 10) return ['telefono', 'Tu WhatsApp debe tener 10 dígitos.']
  if (forma.entrega === 'envio') {
    if (forma.calle.trim().length < 4) return ['calle', 'Falta la calle y el número.']
    if (!/^\d{5}$/.test(forma.cp.trim())) return ['cp', 'El código postal tiene 5 números.']
    if (forma.ciudad.trim().length < 2) return ['ciudad', 'Falta la ciudad.']
  }
  if (!forma.forma) return [null, 'Escoge cómo pagar.']
}
d.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (enviando) return
  lee()
  const mal = revisa()
  $$('[aria-invalid]', d).forEach((x) => x.removeAttribute('aria-invalid'))
  if (mal) {
    $('#error-pedido').textContent = mal[1]
    const c = mal[0] && $('#f-' + mal[0])
    if (c) {
      c.setAttribute('aria-invalid', 'true')
      c.focus()
    }
    return vibra([20, 40, 20])
  }
  enviando = true
  error = ''
  const boton = $('button[type=submit]', d)
  boton.textContent = SHOPIFY ? 'Abriendo el pago…' : 'Mandándolo…'
  boton.disabled = true
  try {
    if (SHOPIFY) {
      const { aPagar } = await import('../comun/datos/shopify.js')
      cuenta('pide')
      return void (location.href = await aPagar({
        llave, llego, apodo: forma.apodo.trim(), regalo: forma.regalo ? { para: forma.para.trim(), mensaje: forma.mensaje.trim() } : null,
        partidas: vivos().map(({ x, r }) => ({ tipo: x.tipo, modelo_id: x.modelo, color: x.color, codigo: x.codigo, publica: x.tipo !== 'modelo' && !x.ajena && forma.ve === 'publica', cantidad: x.cantidad, titulo: r.titulo, centavos: r.centavos })),
      }))
    }
    const r = await datos.pide({
      llave,
      llego,
      cliente: { nombre: forma.nombre.trim(), telefono: forma.telefono, avisos: forma.avisos },
      entrega: forma.entrega,
      direccion: forma.entrega === 'envio' ? { calle: forma.calle.trim(), colonia: forma.colonia.trim(), cp: forma.cp.trim(), ciudad: forma.ciudad.trim(), estado: forma.estado, referencias: forma.referencias.trim() } : null,
      regalo: forma.regalo ? { para: forma.para.trim(), mensaje: forma.mensaje.trim() } : null,
      forma: forma.forma,
      apodo: forma.apodo.trim(),
      partidas: vivos().map(({ x }) => (x.tipo === 'modelo' ? { tipo: 'modelo', modelo_id: x.modelo, color: x.color, cantidad: x.cantidad } : { tipo: 'medida', publica: !x.ajena && forma.ve === 'publica', codigo: x.codigo, nombre: x.nombre, cantidad: x.cantidad, diseno_id: x.diseno_id || null })),
    })
    enviando = false
    if (forma.ve === 'privada') for (const { x } of vivos()) if (x.tipo !== 'modelo' && !x.ajena) app.guardala?.(x.codigo) // la había puesto en la repisa y cambió de opinión
    await listo(r)
  } catch (x) {
    enviando = false
    error = x.message || 'No se pudo mandar tu pedido, revisa tu conexión e inténtalo de nuevo.'
    repinta()
    $('#error-pedido')?.scrollIntoView({ block: 'center' })
  }
})

/** Cae el sello. */
async function listo(r) {
  const liga = ligaSigue(r.token)
  const primera = vivos()[0]
  const llevas = vivos().map(({ x, r }) => (x.cantidad > 1 ? `${x.cantidad} × ` : '') + r.titulo + (x.tipo === 'modelo' && r.abajo ? ` en ${r.abajo.toLowerCase()}` : '')).join(' y ')
  recuerda(r)
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button>
  <div class="orden hecha"><p class="folio">${escapa(r.folio)}</p><h2 id="t-pedido" tabindex="-1">Quedó tu pedido</h2><p class="que-llevas">${escapa(llevas)}</p>
    <canvas id="orden-dibujo" width="420" height="440" aria-hidden="true"></canvas>
    <svg class="estampa" viewBox="0 0 400 345" aria-hidden="true"><path d="${SELLO}" fill-rule="evenodd"/></svg>
    <div class="que-sigue">${queSigue(r, liga)}<p class="chico">Si cierras la página no se pierde: la cajita de arriba te dice cómo va. Desde otro celular lo buscas con tu folio, ${escapa(r.folio)}.</p></div></div>`
  if (primera?.r.diseno) mini($('#orden-dibujo'), primera.r.diseno, { gruesa: 2.4, fina: 0.8, meridianos: 22 })
  d.scrollTop = 0
  caja = []
  llave = null
  guarda()
  preguntaPedidos()
  await espera(520)
  $('.estampa', d)?.classList.add('cae')
  setTimeout(() => {
    suena.sello()
    vibra([30, 20, 60])
    d.classList.add('tiembla')
    setTimeout(() => d.classList.remove('tiembla'), 340)
  }, calma ? 0 : 190)
  $('#t-pedido').focus({ preventScroll: true })
  if (r.cobro?.url) {
    await espera(1500)
    location.href = r.cobro.url
  }
}
function queSigue(r, liga) {
  const ver = `<a class="${r.forma === 'mercadopago' ? 'raya' : 'sello'}" href="${escapa(liga)}">Ver cómo va</a>`
  if (r.forma === 'mercadopago') return `<p>${r.cobro?.url ? 'Te estamos llevando a pagar.' : 'Mercado Pago no contestó. Tu pedido está guardado, puedes pagarlo desde su página.'}</p><div class="fila">${r.cobro?.url ? `<a class="sello" href="${escapa(r.cobro.url)}">Ir a pagar ${pesos(r.total)}</a>` : ''}${ver}</div>`
  if (r.forma === 'transferencia') return `<p>Haz la transferencia por <b>${pesos(r.total)}</b> y mándanos la foto desde la página de tu pedido.</p>${bancos(r)}<div class="fila">${ver}</div>`
  return `<p>Pagas ${pesos(r.total)} cuando pases por ella. Te escribimos por WhatsApp en cuanto esté lista.</p><div class="fila">${ver}</div>`
}
