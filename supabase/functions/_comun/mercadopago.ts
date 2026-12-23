/* Mercado Pago: crear el cobro, leer un pago y revisar que un aviso sí venga de ellos.
   Nombres de campos y firma según su SDK oficial (mercadopago 3.7). */
import { Aviso, rpc } from './base.ts'

const API = Deno.env.get('MP_API') || 'https://api.mercadopago.com'
async function llama(clave: string, ruta: string, cuerpo?: unknown, llave?: string) {
  let r: Response
  try {
    r = await fetch(API + ruta, {
      method: cuerpo ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json', ...(llave ? { 'X-Idempotency-Key': llave } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(12000),
    })
  } catch {
    throw new Aviso('Mercado Pago no contestó, inténtalo de nuevo.', 502)
  }
  const d = await r.json().catch(() => null)
  if (r.status === 401 || r.status === 403) throw Object.assign(new Aviso('Mercado Pago no aceptó la clave.', 502), { clave: true })
  if (!r.ok) {
    console.error('mercadopago', ruta, r.status, d?.message)
    throw new Aviso('Mercado Pago no pudo con ese pago, inténtalo de nuevo.', 502)
  }
  return d
}

export const cobro = (clave: string, x: { folio: string; id: number; centavos: number; titulo: string; regreso: string; aviso: string; hasta?: string }) =>
  llama(clave, '/checkout/preferences', {
    items: [{ id: x.folio, title: x.titulo, quantity: 1, currency_id: 'MXN', unit_price: x.centavos / 100 }],
    external_reference: String(x.id),
    back_urls: { success: x.regreso, pending: x.regreso, failure: x.regreso },
    ...(x.regreso.startsWith('https:') ? { auto_return: 'approved' } : {}),
    notification_url: x.aviso,
    statement_descriptor: 'SKULLCAT',
    ...(x.hasta ? { expires: true, expiration_date_to: x.hasta } : {}),
  }, `${x.folio}-${x.centavos}-${Math.floor(Date.now() / 6e5)}`)

export const pago = (clave: string, id: string) => llama(clave, '/v1/payments/' + encodeURIComponent(id))
export const cuenta = (clave: string) => llama(clave, '/users/me')
/** Regresa dinero a quien pagó. La llave evita devolver dos veces si se aprieta dos veces. */
export const regresa = (clave: string, id: string, centavos: number, llave: string) => llama(clave, `/v1/payments/${encodeURIComponent(id)}/refunds`, { amount: centavos / 100 }, llave)

export const ESTADO: Record<string, string> = {
  approved: 'aprobado', authorized: 'pendiente', pending: 'pendiente', in_process: 'pendiente', in_mediation: 'pendiente', rejected: 'rechazado', cancelled: 'rechazado', refunded: 'devuelto', charged_back: 'devuelto',
}

/** Lo que dice Mercado Pago de un pago, apuntado en el pedido. Lo usan el aviso y las devoluciones. */
export async function apunta(p: any, id: string, modo: string) {
  const pedido = +p.external_reference
  const estado = ESTADO[p.status]
  if (!Number.isSafeInteger(pedido) || pedido <= 0 || !estado || p.currency_id !== 'MXN') return null
  const devuelto = Math.round((p.transaction_amount_refunded || 0) * 100)
  const centavos = Math.round(p.transaction_amount * 100) - (estado === 'aprobado' ? devuelto : 0)
  const resultado = await rpc('registra_pago', {
    p_pedido: pedido, p_forma: 'mercadopago', p_proveedor_id: id, p_estado: estado, p_centavos: centavos, p_modo: p.live_mode === false ? 'prueba' : modo,
    p_evento: `${id}:${p.status}:${devuelto}`,
    // lo justo para aclarar algo después, sin datos de quien pagó
    p_cuerpo: { status: p.status, status_detail: p.status_detail, transaction_amount: p.transaction_amount, date_approved: p.date_approved, live_mode: p.live_mode },
  })
  return { resultado, pedido, centavos, devuelto }
}

/** El aviso trae x-signature: «ts=…,v1=…». Se vuelve a calcular y se compara sin dar pistas de cuánto acertó. */
export async function firmaBuena(req: Request, id: string, secreto: string) {
  const p = Object.fromEntries((req.headers.get('x-signature') || '').split(',').map((q) => q.split('=').map((t) => t.trim())))
  if (!p.ts || !p.v1) return false
  const pedido = req.headers.get('x-request-id')
  const texto = [id && `id:${id.toLowerCase()}`, pedido && `request-id:${pedido}`, `ts:${p.ts}`].filter(Boolean).join(';') + ';'
  const t = new TextEncoder()
  const k = await crypto.subtle.importKey('raw', t.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const h = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, t.encode(texto)))].map((b) => b.toString(16).padStart(2, '0')).join('')
  let mal = h.length ^ p.v1.length
  for (let i = 0; i < h.length; i++) mal |= h.charCodeAt(i) ^ (p.v1.charCodeAt(i) || 0)
  return mal === 0
}
