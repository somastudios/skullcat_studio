/* Mercado Pago avisa que algo pasó con un pago. Del aviso solo se usa el número: lo demás se le pregunta a ellos. */
import { contesta, rpc } from '../_comun/base.ts'
import { ESTADO, firmaBuena, pago } from '../_comun/mercadopago.ts'

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return contesta({ bien: true })
  const u = new URL(req.url)
  const b = await req.json().catch(() => ({}))
  const tipo = u.searchParams.get('type') || u.searchParams.get('topic') || b?.type
  const id = String(u.searchParams.get('data.id') || u.searchParams.get('id') || b?.data?.id || '')
  if (tipo !== 'payment' || !/^\d{1,30}$/.test(id)) return contesta({ bien: true, sin_uso: true })
  try {
    const c = await rpc('lee_clave', { p_forma: 'mercadopago' })
    if (!c?.clave) return contesta({ error: 'sin clave' }, 409)
    if (c.firma && !(await firmaBuena(req, id, c.firma))) return contesta({ error: 'firma' }, 401)
    const p = await pago(c.clave, id)
    const pedido = +p.external_reference
    const estado = ESTADO[p.status]
    if (!Number.isSafeInteger(pedido) || pedido <= 0 || !estado || p.currency_id !== 'MXN') return contesta({ bien: true, sin_uso: true })
    const devuelto = Math.round((p.transaction_amount_refunded || 0) * 100)
    const r = await rpc('registra_pago', {
      p_pedido: pedido, p_forma: 'mercadopago', p_proveedor_id: id, p_estado: estado, p_centavos: Math.round(p.transaction_amount * 100) - (estado === 'aprobado' ? devuelto : 0), p_modo: p.live_mode === false ? 'prueba' : c.modo,
      p_evento: `${id}:${p.status}:${devuelto}`,
      // lo justo para aclarar algo después, sin datos de quien pagó
      p_cuerpo: { status: p.status, status_detail: p.status_detail, transaction_amount: p.transaction_amount, date_approved: p.date_approved, live_mode: p.live_mode },
    })
    return contesta({ bien: true, resultado: r })
  } catch (e) {
    console.error('aviso', id, (e as Error).message)
    return contesta({ error: 'inténtalo de nuevo' }, 500) // Mercado Pago lo vuelve a mandar
  }
})
