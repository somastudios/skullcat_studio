/* Tu pedido: la lámpara va creciendo capa por capa, al paso que va la impresora de verdad */
import { ZONAS, cualGato, enSuGato, lugar, nombreGato } from '../escena/puestos.js'
import '../estilo/base.css'
import '../estilo/sigue.css'
import * as L from '../../motor/index.js'
import { datos, EJEMPLO } from '../comun/datos/index.js'
import { crea } from '../escena/index.js'
import { alumbra, buscaLetras } from './letras.js'
import { bancos } from './banco.js'
import { $, ancha, avisa, calma, duracion, escapa, manual, memoria, pesos, pide } from './util.js'
import { ligaInicio } from '../comun/ligas.js'

const token = pide.get('t')
const main = $('#contenido')
let p = null
let cual = 0
let puesto = ''
{
  let s = 7
  const a = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const r = []
  let y = 7
  for (let i = 0; i <= 90; i++) r.push(`${((i / 90) * 100).toFixed(2)}% ${(y = Math.min(15, Math.max(0, y + (a() - 0.5) * 9.3))).toFixed(1)}px`)
  document.documentElement.style.setProperty('--roto', `polygon(${r.join(',')}, 100% 100%, 0 100%)`)
}
const escena = pide.has('sin3d') ? null : crea($('#escena'), { ruta: '../', quieto: calma, manual, detalle: ancha() ? 1 : 0.6, alPintar: alumbra })

const PASOS = [
  ['nuevo', 'Pedido'],
  ['pagado', 'Pagado'],
  ['imprimiendo', 'Se imprime'],
  ['acabados', 'Se arma'],
  ['listo', 'Lista'],
  ['entregado', 'Tuya'],
]
const orden = { nuevo: 0, pagado: 1, en_cola: 1, imprimiendo: 2, acabados: 3, listo: 4, en_camino: 4, entregado: 5 }
const fecha = (t) => new Date(t.length === 10 ? t + 'T12:00:00' : t).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })

function titulo() {
  const q = p.partidas[cual]
  const una = p.partidas.reduce((s, x) => s + x.cantidad, 0) === 1
  switch (p.estado) {
    case 'nuevo':
      return p.en_revision ? ['Estamos revisando tu pago.', 'Te avisamos en cuanto quede.'] : p.forma === 'efectivo' ? ['Ya tenemos tu pedido.', `Lo pagas cuando pases por ${una ? 'ella' : 'ellas'}. Lo estamos revisando.`] : ['Falta pagarla.', 'En cuanto caiga el pago la mandamos a la cola.']
    case 'pagado':
      return ['Ya abrimos tu dibujo.', 'Lo revisamos y entra a la cola de la impresora.']
    case 'en_cola':
      return ['Está en la cola.', `${una ? 'Es la que sigue, o casi' : 'Son las que siguen, o casi'}. Cuando empiece la vas a ver crecer aquí.`]
    case 'imprimiendo':
      return q.imprimiendo ? ['Se está imprimiendo.', `Va en la capa ${q.capa.toLocaleString('es-MX')} de ${q.capas.toLocaleString('es-MX')}.`] : q.piezas && q.listas === q.piezas ? ['Esta ya salió.', 'Falta otra de tu pedido.'] : ['Se están imprimiendo.', 'Esta espera su turno.']
    case 'acabados':
      return ['Ya salió de la impresora.', 'Le ponemos su foco, la probamos prendida y sellamos la lámina.']
    case 'listo':
      return p.entrega === 'envio' ? ['Ya está lista.', 'La estamos empacando para que salga.'] : ['Ya está lista.', 'Te escribimos para ver cuándo pasas por ella.']
    case 'en_camino':
      return ['Va en camino.', p.guia ? `Con ${escapa(p.paqueteria || 'la paquetería')}, guía ${escapa(p.guia)}.` : 'La lleva la paquetería.']
    case 'entregado':
      return ['Ya es tuya.', 'Si le tomas una foto prendida, mándanosla.']
    default:
      return ['Este pedido se canceló.', 'Si fue un error, escríbenos.']
  }
}

/** Solo de las que dibujó quien pidió: qué pasa con ella y cómo cambiarlo. */
function quienLaVe(q) {
  if (q.publica === null || q.publica === undefined || p.estado === 'cancelado') return ''
  const dice = !q.publica ? 'Tu lámpara es privada, nomás tú la ves. ' : q.luz ? '' : 'Tu lámpara es pública, al pagarla prende su luz en el Skullcat. '
  return `<p class="su-luz${q.luz ? ' sigue' : ' apagada'}">${dice}<button class="liga" type="button" data-ensena="${q.publica ? '' : '1'}">${q.publica ? 'Hacerla privada' : 'Hacerla pública'}</button></p>`
}

function pinta() {
  const [t, s] = titulo()
  const k = orden[p.estado] ?? -1
  const falta = p.total - p.pagado
  const pagable = p.estado === 'nuevo' && !p.en_revision && falta > 0
  document.title = `${t} Pedido ${p.folio}`
  $('#folio').textContent = p.folio
  const html = `<div class="dice"><h1 class="alumbrada">${t}</h1><p>${s}</p>
    ${p.partidas.length > 1 ? `<div class="cuales" role="group" aria-label="Lámparas de tu pedido">${p.partidas.map((q, i) => `<button type="button" data-cual="${i}" aria-pressed="${i === cual}">${escapa(q.nombre)}${q.cantidad > 1 ? ` × ${q.cantidad}` : ''}</button>`).join('')}</div>` : ''}</div>
    <div class="hoja"><h2>${escapa(p.partidas[cual].nombre)}</h2>
      <ol class="camino">${PASOS.map(([, n], i) => `<li${i < k || p.estado === 'entregado' ? ' class="hecho"' : i === k ? ' class="aqui" aria-current="step"' : ''}>${i === 4 && p.estado === 'en_camino' ? 'En camino' : n}</li>`).join('')}</ol>
      ${pagable && p.forma === 'mercadopago' ? `<button class="sello grande" type="button" id="pagar">Pagar ${pesos(falta)}</button>` : ''}
      ${pagable && p.forma === 'transferencia' ? `<p>Transfiere <b>${pesos(falta)}</b> y mándanos la foto del comprobante.</p>${bancos(p)}<label class="sello grande boton" for="comprobante">Subir el comprobante<input type="file" id="comprobante" accept="image/*,application/pdf"></label>` : ''}
      <dl class="cuenta"><dt>${p.pagado >= p.total ? 'Pagaste' : 'Total'}</dt><dd>${pesos(p.total)}</dd>${p.pagado && p.pagado < p.total ? `<dt>Falta</dt><dd>${pesos(falta)}</dd>` : ''}${p.prometido && !['entregado', 'cancelado', 'en_camino'].includes(p.estado) ? `<dt>A más tardar</dt><dd>${fecha(p.prometido)}</dd>` : ''}</dl>
      <div class="fila"><button class="raya" type="button" id="compartir">Compartir cómo va</button><a class="liga" href="${ligaInicio(`?de=${pide.has('qr') ? 'etiqueta' : 'seguimiento'}${EJEMPLO ? '&ejemplo' : ''}`)}">Hacer otra</a></div>
      ${p.partidas[cual].luz ? `<p class="su-luz">Tu lámpara prendió <b>la luz ${enSuGato(p.partidas[cual].luz)} del ${nombreGato(cualGato(p.partidas[cual].luz))}</b>, es parte ${`de ${ZONAS[lugar(p.partidas[cual].luz).zona]}`.replace('de el ', 'del ')}. <a href="${ligaInicio(`?gato=${cualGato(p.partidas[cual].luz)}${EJEMPLO ? '&ejemplo' : ''}#gato`)}">Verla en el gato</a></p>` : ''}
      ${quienLaVe(p.partidas[cual])}
      ${EJEMPLO ? '<p class="chico">Esto es un ejemplo: no se cobra ni se imprime nada.</p>' : ''}</div>`
  if (html === puesto) return
  puesto = html
  main.innerHTML = html
  buscaLetras()
  ponLampara()
}

/** En celular la lámpara va entre lo que se lee arriba y la hoja de abajo, del tamaño que quepa: ninguna letra la toca. */
function enMedio(d) {
  const x = 0.02
  const alto = $('#escena').clientHeight
  const de = $('.dice', main).getBoundingClientRect().bottom + scrollY + 22
  const a = $('.hoja', main).getBoundingClientRect().top + scrollY - 6
  const [[, arriba], [, abajo]] = escena.supone({ x }, [[0, L.medidas(d).alto], [0, 0]])
  const zoom = Math.max(0.3, Math.min(0.9, (a - de) / (abajo - arriba)))
  return { x, y: 0.5 - ((de + a) / 2 - ((arriba + abajo) / 2 - alto / 2) * zoom) / alto, zoom }
}

let dibujada = ''
function ponLampara() {
  const q = p.partidas[cual]
  if (!escena || !q.codigo) return
  const d = L.descifra(q.codigo)
  if (!d) return
  const k = orden[p.estado] ?? 0
  // antes de imprimirse se ve completa, en tinta: es lo que pidieron. Al empezar, se ve por dónde va
  const avance = p.estado === 'cancelado' ? 0 : p.estado === 'imprimiendo' && q.capas && q.listas < q.piezas ? Math.max(0.02, q.capa / q.capas) : 1
  escena.encuadra(ancha() ? (innerWidth < 1200 ? { x: -0.25, y: 0, zoom: 0.84 } : { x: -0.16, y: 0, zoom: 1.02 }) : enMedio(d), !dibujada)
  escena.velo(ancha() ? { izquierda: 0.001, fuerza: 0 } : { arriba: 0.3, fuerza: 0.7 })
  if (dibujada !== q.codigo) escena.pon(L.resuelve(d), { ms: dibujada ? 900 : 0 })
  // Mientras no está lista es un dibujo sobre papel; cuando ya se puede prender, se prende
  const noche = k >= 3
  document.documentElement.dataset.luz = noche ? 'noche' : 'dia'
  escena.luz(noche, { ya: !dibujada })
  if (!dibujada && avance > 0 && avance < 1) escena.imprime(0, { ya: true })
  escena.imprime(avance, { ya: calma, segundos: 2.6 })
  dibujada = q.codigo
}

async function trae() {
  try {
    const q = await datos.sigue(token)
    if (!q) return (main.innerHTML = '<div class="dice"><h1>Ese pedido no está.</h1><p>Revisa que la liga esté completa.</p><div class="fila"><a class="sello" href="' + ligaInicio() + '">Ir al inicio</a></div></div>')
    p = q
    if (cual >= p.partidas.length) cual = 0
    const va = p.partidas.findIndex((x) => x.imprimiendo)
    if (!puesto && va > 0) cual = va
    pinta()
  } catch (e) {
    if (!p) main.innerHTML = `<div class="dice"><h1>No se pudo abrir.</h1><p>${escapa(e.message)}</p><div class="fila"><button class="sello" type="button" onclick="location.reload()">Intentar otra vez</button></div></div>`
  }
}
main.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cual]')
  if (b) {
    cual = +b.dataset.cual
    pinta()
  }
  if (e.target.dataset.ensena !== undefined) {
    const q = p.partidas[cual]
    const si = !!e.target.dataset.ensena
    e.target.disabled = true
    try {
      const mias = memoria.lee('publicas', {}) || {}
      await datos.ensena(token, q.id, si, mias[q.codigo]?.llave || null)
      if (!si && mias[q.codigo]) {
        delete mias[q.codigo]
        memoria.pon('publicas', mias)
      }
      avisa(si ? 'Ya la pueden ver todos.' : 'Guardada, ya nadie más la ve.')
      await trae()
    } catch (x) {
      avisa(x.message)
      e.target.disabled = false
    }
  }
  if (e.target.id === 'pagar') {
    e.target.disabled = true
    e.target.textContent = 'Abriendo el pago…'
    try {
      location.href = (await datos.paga(token)).url
    } catch (x) {
      avisa(x.message)
      e.target.disabled = false
      e.target.textContent = `Pagar ${pesos(p.total - p.pagado)}`
    }
  }
  if (e.target.id === 'compartir') {
    const url = `${location.origin}${location.pathname}?t=${token}${EJEMPLO ? '&ejemplo' : ''}`
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Mi lámpara', text: 'Mira cómo va mi lámpara.', url })
      else {
        await navigator.clipboard.writeText(url)
        avisa('Liga copiada.')
      }
    } catch {}
  }
})
main.addEventListener('change', async (e) => {
  if (e.target.id !== 'comprobante' || !e.target.files[0]) return
  if (e.target.files[0].size > 8e6) return avisa('Esa foto pesa mucho, mándala de menos de 8 MB.')
  e.target.parentElement.firstChild.textContent = 'Subiéndolo…'
  try {
    await datos.comprobante(token, e.target.files[0])
    avisa('Ya nos llegó, lo estamos revisando.')
    trae()
  } catch (x) {
    avisa(x.message)
    puesto = ''
    pinta()
  }
})

// El pago de mentiras del modo de ejemplo
async function pagoDePrueba() {
  main.innerHTML = `<div class="hoja prueba"><h1>Pago de prueba</h1><p>Aquí se abriría Mercado Pago. Esto es un ejemplo y no cobra nada.</p><div class="fila"><button class="sello" type="button" data-si="1">Pagar</button><button class="raya" type="button" data-si="">Que lo rechace</button></div></div>`
  await new Promise((r) => main.addEventListener('click', async function f(e) {
    const b = e.target.closest('[data-si]')
    if (!b) return
    main.removeEventListener('click', f)
    await datos.pagoDePrueba(token, !!b.dataset.si)
    avisa(b.dataset.si ? 'Tu pago pasó.' : 'Tu pago no pasó, inténtalo otra vez.')
    r()
  }))
  history.replaceState(null, '', `?t=${token}&ejemplo`)
}
;(async () => {
  if (EJEMPLO && pide.get('pago') === 'prueba') await pagoDePrueba()
  await trae()
  // Al regresar de pagar. Lo que diga la liga solo sirve para platicar: el pedido cambia cuando avisa el banco.
  const dijo = pide.get('collection_status') || pide.get('status')
  if (pide.get('pago') === '1' && p?.estado === 'nuevo') avisa(dijo === 'approved' ? 'Tu pago pasó, en un momento se ve aquí.' : /pending|in_process/.test(dijo || '') ? 'Tu pago todavía no cae, aquí lo vas a ver en cuanto pase.' : 'Tu pago no pasó, puedes intentarlo otra vez.', 6000)
  // Mientras se imprime, pregunta cada rato; con la pestaña escondida, no.
  const cada = () => setTimeout(async () => {
    if (!document.hidden) await trae()
    if (!['entregado', 'cancelado'].includes(p?.estado)) cada()
  }, p?.estado === 'imprimiendo' ? 15000 : p?.estado === 'nuevo' ? (performance.now() < 90000 && pide.get('pago') ? 2500 : 8000) : 45000)
  cada()
  window.listo = true
})()
addEventListener('resize', () => {
  escena?.mide()
  if (p) {
    dibujada && ponLampara()
  }
})
addEventListener('pointermove', (e) => e.pointerType === 'mouse' && escena?.asoma((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2), { passive: true })
let agarre = null
$('#escena').addEventListener('pointerdown', (e) => (agarre = e.clientX))
addEventListener('pointermove', (e) => {
  if (agarre === null) return
  escena?.gira((e.clientX - agarre) * 0.011)
  agarre = e.clientX
})
addEventListener('pointerup', () => (agarre = null))
void duracion
window.demo = { escena, L, trae }
