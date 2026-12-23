/* La de hoy: la lámpara que el taller inventa cada día. A la medianoche se vuelve la que sigue, aunque la estés viendo. */
import * as L from '../../motor/index.js'
import { app } from './app.js'
import { mini } from './lamina.js'
import { abrePedido, alaCaja } from './pedido.js'
import { $, escapa, pesos } from './util.js'

const DIA = 864e5
const activos = (t) => t.colores.filter((c) => c.activo).map((c) => c.id)
export function modeloDeHoy(t) {
  const f = L.fechaDe()
  const d = L.laDe(f, activos(t))
  return { id: 'hoy', hoy: f, nombre: 'La de hoy', dice: 'El taller inventa una cada día. Mañana ya es otra.', codigo: L.codifica(d), diseno: d, centavos: L.precio(d, t.tarifas).centavos, colores: [], fotos: [], existencias: null }
}
export const nombreDeHoy = () => `La del ${L.diaDe(L.fechaDe())}`

export const hojaDeHoy = (m) => `<article class="ficha hoy${app.aqui === 'hoy' ? ' va' : ''}" id="hoy" data-escena="hoy" aria-labelledby="t-hoy"><div class="texto">
      <div class="linea"><h2 id="t-hoy">${escapa(m.nombre)}</h2><p class="precio">${pesos(m.centavos)}</p></div>
      <p class="dice">${escapa(m.dice)} <span class="reloj" id="reloj"></span></p>
      <div class="eleccion idas" aria-hidden="true"><p>las que ya se fueron</p><div></div></div>
      <div class="fila"><button class="sello" type="button" data-hoy>Pedirla</button><button class="raya" type="button" data-parte="hoy">Partir de esta</button></div>
    </div></article>`

/** Lo que falta para la medianoche en Ciudad Guzmán. */
function falta() {
  const [h, m, s] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format().split(':').map(Number)
  return 1440 - h * 60 - m - (s > 0 ? 1 : 0)
}
function reloj() {
  const e = $('#reloj')
  if (!e) return
  const m = falta()
  e.textContent = m > 59 ? `Le quedan ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}.` : m > 0 ? `Le ${m === 1 ? 'queda un minuto' : `quedan ${m} minutos`}.` : 'Ya casi se va.'
}
/** Las de los días pasados, nomás su dibujo. Se hacen en un rato libre. */
export function pintaIdas() {
  reloj()
  ;(globalThis.requestIdleCallback || setTimeout)(() => {
    const donde = $('.idas div')
    if (!donde || donde.childElementCount) return
    for (let i = 1; i <= 5; i++) {
      const f = L.fechaDe(Date.now() - i * DIA)
      const c = Object.assign(document.createElement('canvas'), { width: 132, height: 156 })
      mini(c, L.laDe(f, activos(app.tienda)), { fina: 1, gruesa: 3.4, meridianos: 11 })
      const s = document.createElement('span')
      s.innerHTML = `<i style="mask-image:url(${c.toDataURL()});-webkit-mask-image:url(${c.toDataURL()})"></i>${+f.slice(8)}`
      donde.append(s)
    }
  })
}
/** Revisa si ya cambió el día. */
export function cuidaElDia(cambia) {
  let hoy = L.fechaDe()
  setInterval(() => {
    reloj()
    const f = L.fechaDe()
    if (f !== hoy) (hoy = f), cambia()
  }, 10000)
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-hoy]')) return
  const m = app.modelos.find((x) => x.hoy)
  alaCaja({ tipo: 'medida', codigo: m.codigo, nombre: nombreDeHoy() })
  abrePedido()
})
