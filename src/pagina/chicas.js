/* Las letras chicas. La hoja ya está completa sin esto: aquí solo se cambian los datos por los que puso el estudio. */
import '../estilo/base.css'
import '../estilo/chicas.css'
import { datos } from '../comun/datos/index.js'
import { $, $$, escapa, pesos } from './util.js'

{
  let s = 11
  const a = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const r = []
  let y = 7
  for (let i = 0; i <= 60; i++) r.push(`${((i / 60) * 100).toFixed(2)}% ${(y = Math.min(15, Math.max(0, y + (a() - 0.5) * 9.3))).toFixed(1)}px`)
  document.documentElement.style.setProperty('--roto', `polygon(${r.join(',')}, 100% 100%, 0 100%)`)
}
const pon = (s, html) => $$(s).forEach((x) => {
  x.innerHTML = html
  x.hidden = false
})
datos.tienda().then((t) => {
  const { negocio: n, envio: e, tiempos, textos } = t
  pon('[data-min]', tiempos.min)
  pon('[data-max]', tiempos.max)
  pon('[data-domicilio]', escapa(n.domicilio || n.ciudad))
  pon('[data-envio]', `El envío cuesta ${pesos(e.centavos)}, a todo México${e.gratis_desde < 1e8 ? `, y es gratis desde ${pesos(e.gratis_desde)}` : ''}.`)
  if (e.recoger !== false) pon('[data-recoger]', `También puedes pasar por ella. ${escapa(e.donde)}`)
  const formas = [
    n.whatsapp && `<a href="https://wa.me/52${escapa(n.whatsapp)}" target="_blank" rel="noopener">por WhatsApp</a>`,
    n.correo && `<a href="mailto:${escapa(n.correo)}">a ${escapa(n.correo)}</a>`,
  ].filter(Boolean)
  if (formas.length) pon('[data-contacto]', formas.join(' o '))
  if (textos.cambios?.trim()) pon('[data-cambios]', textos.cambios.trim().split(/\n+/).map((p) => `<p>${escapa(p)}</p>`).join(''))
}, () => {})
// si alguien llegó con #cambios, el foco también llega
const cual = location.hash && $(location.hash)
if (cual) cual.querySelector('h2')?.setAttribute('tabindex', '-1')
