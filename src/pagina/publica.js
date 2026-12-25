/* Pública o privada: lo decide quien la dibujó. Nace privada. Al hacerla pública sale en la repisa, y si alguien la paga prende su luz en el Skullcat. */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/index.js'
import { app, di, oye } from './app.js'
import { irA } from './coreografia.js'
import { mini } from './lamina.js'
import { suena } from './sonido.js'
import { $, $$, avisa, escapa, memoria, raiz, vibra } from './util.js'

const d = $('#publica')
/** Las que ya hizo públicas desde aquí: código → { id, llave }. La llave es lo único que la puede volver a guardar. */
const mias = () => memoria.lee('publicas', {}) || {}
const codigo = () => L.codifica(app.mio)
export const publicada = (c = codigo()) => mias()[c] || null

function repinta() {
  const si = Boolean(app.mio && publicada())
  $$('[data-ve]').forEach((b) => {
    const suya = (b.dataset.ve === 'publica') === si
    b.setAttribute('aria-checked', suya)
    b.tabIndex = suya ? 0 : -1
  })
  $('#quien-dice').innerHTML = si ? 'Está en <a href="#repisa">la repisa</a>, la ven todos.' : 'Nomás la ves tú.'
}
oye('mio', () => setTimeout(repinta))

app.publicala = () => {
  if (!app.dibujada) return irA('tuya')
  if (publicada()) return avisa('Esta ya está en la repisa.')
  d.innerHTML = `<button class="cierra" type="button" aria-label="Cerrar" data-cierra>×</button><form class="ensena" novalidate>
    <canvas width="240" height="280" aria-hidden="true"></canvas>
    <div><h2 id="t-publica" tabindex="-1" autofocus>Ponla en la repisa</h2>
    <p>La ven todos, y a quien le guste le prende la luz. Si alguien se la lleva, además prende su lugar en el Skullcat.</p>
    <div class="campos"><label class="campo entero" for="p-nombre"><span>Cómo se llama</span><input id="p-nombre" name="nombre" maxlength="24" autocomplete="off" value="${escapa(app.nombre || '')}" placeholder="La de mi buró"></label>
    <label class="campo entero" for="p-apodo"><span>Tu apodo</span><input id="p-apodo" name="apodo" maxlength="20" autocomplete="nickname" value="${escapa(memoria.lee('apodo', '') || '')}"><small>Si lo dejas vacío, sale sin nombre.</small></label></div>
    <p class="error" role="alert"></p>
    <div class="fila"><button class="sello" type="submit">Hacerla pública</button><button class="raya" type="button" data-cierra>Mejor no</button></div></div></form>`
  mini($('canvas', d), app.mio, { gruesa: 2.2, fina: 0.8, meridianos: 20 })
  d.showModal()
  suena.papel()
}
d.addEventListener('click', (e) => {
  if (e.target === d || e.target.closest('[data-cierra]')) d.close()
})
d.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = e.target
  const b = $('.sello', f)
  const [nombre, apodo] = [f.nombre.value.trim(), f.apodo.value.trim()]
  b.disabled = true
  b.textContent = 'Poniéndola…'
  try {
    const c = codigo()
    const r = await datos.publica({ codigo: c, nombre, autor: apodo, padre: app.padre || null })
    memoria.pon('publicas', { ...mias(), [c]: { id: r.id, llave: r.llave } })
    memoria.pon('ve', 'publica')
    if (apodo) memoria.pon('apodo', apodo)
    if (nombre && nombre !== app.nombre) {
      app.nombre = nombre
      $('#nombre').value = nombre
      memoria.pon('mia', { d: app.mio, n: nombre })
    }
    d.close()
    repinta()
    di('publicada', r)
    suena.sello()
    vibra([20, 30, 40])
    if (raiz.classList.contains('con-taller')) app.cierraTaller()
    avisa('Ya está en la repisa.')
  } catch (x) {
    $('.error', f).textContent = x.message
    b.disabled = false
    b.textContent = 'Hacerla pública'
  }
})

/** La vuelve a guardar. Regresa si se pudo. */
async function guardala(c = codigo()) {
  const x = publicada(c)
  if (!x) return false
  try {
    await datos.esconde(x.id, x.llave)
    const quedan = { ...mias() }
    delete quedan[c]
    memoria.pon('publicas', quedan)
    memoria.pon('ve', 'privada')
    di('publicada', null)
    repinta()
    avisa('Guardada, ya nadie más la ve.')
    return true
  } catch (e) {
    avisa(e.message)
    return false
  }
}
app.guardala = guardala
document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-ve]')?.dataset.ve
  if (!v || (v === 'publica') === Boolean(publicada())) return
  suena.tope()
  if (v === 'publica') app.publicala()
  else guardala()
})
repinta()
