/* La página habla con Supabase sin librería: unas cuantas llamadas y ya */
import { NUBE } from '../config.js'
import { raizDe } from '../ligas.js'

class Fallo extends Error {}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

async function pide(ruta, cuerpo, { intentos = 1, ms = 15000, sigue = false } = {}) {
  for (let i = 1; ; i++) {
    const c = new AbortController()
    const t = setTimeout(() => c.abort(), ms)
    let r
    try {
      r = await fetch(NUBE.url + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NUBE.llave }, body: JSON.stringify(cuerpo ?? {}), signal: c.signal, keepalive: sigue })
    } catch {
      clearTimeout(t)
      if (i < intentos) {
        await espera(500 * i)
        continue
      }
      throw new Fallo('No hay conexión, inténtalo de nuevo en un momento.')
    }
    clearTimeout(t)
    const d = await r.json().catch(() => null)
    if (r.ok) return d
    // lo que la base dice con código P0… está escrito para la persona; lo demás, no
    const texto = d?.code?.startsWith?.('P04') || d?.para_ti ? d.message || d.error : null
    if (!texto && r.status >= 500 && i < intentos) {
      await espera(600 * i)
      continue
    }
    throw new Fallo(texto || 'Algo falló de nuestro lado, inténtalo de nuevo en un momento.')
  }
}
const rpc = (f, a, o) => pide('/rest/v1/rpc/' + f, a, o)
const servidor = (accion, a, o) => pide('/functions/v1/tienda', { accion, ...a }, o)
/** La raíz del sitio, para que Mercado Pago sepa a dónde regresar. */
const sitio = () => raizDe()

export const pagina = {
  tienda: () => rpc('tienda', {}, { intentos: 2 }),
  async gato() { // de mil en mil: con el segundo Skullcat ya no caben en una
    const luces = []
    for (let l; !l || l.length === 1000;) luces.push(...(l = await rpc('gato', { p_desde: luces.at(-1)?.p || 0, p_limite: 1000 }, { intentos: 2 })))
    return luces
  },
  lampara: (id) => rpc('lampara', { p_id: id }, { intentos: 2 }),
  gusta: (id, visitante) => rpc('me_gusta', { p_id: id, p_visitante: visitante }),
  reporta: (id, visitante, motivo) => rpc('reportar', { p_id: id, p_visitante: visitante, p_motivo: motivo }),
  sigue: (token) => rpc('seguir', { p_token: token }, { intentos: 2 }),
  pasa: (paso, de) => rpc('pasa', { p_paso: paso, p_de: de }, { sigue: true }), // llega aunque la persona ya se haya ido a otra página
  publica: (x) => servidor('publicar', x),
  esconde: (id, llave) => rpc('esconde', { p_id: id, p_llave: llave }),
  repisa: (orden = 'gustos', salta = 0, limite = 24) => rpc('repisa', { p_orden: orden, p_salta: salta, p_limite: limite }, { intentos: 2 }),
  ensena: (token, partida, si, llave = null) => rpc('ensena', { p_token: token, p_partida: partida, p_si: si, p_llave: llave }),
  busca: (folio, telefono) => rpc('busca_pedido', { p_folio: folio, p_telefono: telefono }),
  // la llave hace que un reintento sea el mismo pedido
  pide: (x) => servidor('pedir', { ...x, sitio: sitio() }, { intentos: 3, ms: 25000 }),
  paga: (token) => servidor('pagar', { token, sitio: sitio() }, { ms: 25000 }),
  async comprobante(token, archivo) {
    const { url, ruta } = await servidor('comprobante', { token, tipo: archivo.type || 'image/jpeg' })
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': archivo.type || 'image/jpeg' }, body: archivo }).catch(() => null)
    if (!r?.ok) throw new Fallo('No se pudo subir la foto, inténtalo de nuevo.')
    return servidor('comprobante_listo', { token, ruta })
  },
}
