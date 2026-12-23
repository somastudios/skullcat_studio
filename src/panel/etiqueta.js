/* La etiqueta que va abajo de la lámpara y la guía de la caja. El QR abre la historia de esa lámpara. */
import qrcode from 'qrcode-generator'
import * as L from '../../motor/index.js'
import { mini } from '../pagina/lamina.js'
import { ligaSigue } from '../comun/ligas.js'

export function etiqueta(p, x, sitio) {
  const liga = ligaSigue(p.token, { raiz: sitio, mas: '&qr' })
  const qr = qrcode(0, 'M')
  qr.addData(liga)
  qr.make()
  const n = qr.getModuleCount()
  let s = ''
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (qr.isDark(i, j)) s += `M${j} ${i}h1v1h-1z`
  const c = Object.assign(document.createElement('canvas'), { width: 300, height: 340 })
  const d = x.codigo && L.descifra(x.codigo)
  if (d) mini(c, d, { gruesa: 2.4, meridianos: 18 })
  const t = (v) => String(v ?? '').replace(/[&<>]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[k])
  const w = window.open('', '_blank', 'width=720,height=560')
  if (!w) return
  const D = p.direccion
  w.document.write(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Etiqueta ${p.folio}</title><style>
@page{size:100mm 60mm;margin:0}*{box-sizing:border-box}body{margin:0;font:12px/1.25 Georgia,serif;color:#000}
.e{width:100mm;height:60mm;padding:5mm;display:grid;grid-template-columns:28mm 1fr 25mm;gap:4mm;align-items:center;page-break-after:always;overflow:hidden}
img{width:28mm}svg{width:25mm;height:25mm}h1{font-size:19px;margin:0 0 1mm}p{margin:0 0 1mm}.d{display:block;grid-template-columns:none}.d h1{font-size:22px}small{font-size:9px}
@media screen{body{background:#ddd;padding:20px}.e{background:#fff;margin:0 auto 16px;box-shadow:0 2px 10px #0004}}</style>
<div class="e"><img src="${c.toDataURL()}" alt=""><div><h1>${t(x.nombre)}</h1><p>${p.folio}</p><p>Dibujada el ${new Date(p.creado_en).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}. Hecha en Ciudad Guzmán.</p><small>Usa foco LED. Skullcat Studio</small></div><svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><path d="${s}"/></svg></div>
${D ? `<div class="e d"><p>Para</p><h1>${t(p.regalo?.para || p.cliente.nombre)}</h1><p>${t(D.calle)}, ${t(D.colonia)}</p><p>${t(D.cp)} ${t(D.ciudad)}, ${t(D.estado)}</p><p>Tel. ${t(p.cliente.telefono)}</p>${D.referencias ? `<p>${t(D.referencias)}</p>` : ''}<small>De Skullcat Studio, ${p.folio}. Frágil, es una lámpara.</small></div>` : ''}
<script>onload=()=>setTimeout(print,250)</${'script'}></html>`)
  w.document.close()
}
