/* Los datos para transferir, con todo lo copiable a un toque */
import { avisa, escapa } from './util.js'

export const bancos = (r) => (r.banco?.clabe ? `<dl class="banco"><dt>Banco</dt><dd>${escapa(r.banco.banco)}</dd><dt>CLABE</dt><dd><button type="button" class="copiable" data-copia="${escapa(r.banco.clabe)}">${escapa(r.banco.clabe)}</button></dd><dt>A nombre de</dt><dd>${escapa(r.banco.titular)}</dd><dt>Concepto</dt><dd><button type="button" class="copiable" data-copia="${escapa(r.folio)}">${escapa(r.folio)}</button></dd></dl>` : '')
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copia]')
  if (!b) return
  try {
    await navigator.clipboard.writeText(b.dataset.copia)
    avisa('Copiado.')
  } catch {
    avisa('No se pudo copiar, cópialo a mano.')
  }
})
