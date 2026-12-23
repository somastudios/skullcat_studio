/* Mercado Pago avisa que algo pasó con un pago. Del aviso solo se usa el número: lo demás se le pregunta a ellos. */
import { avisa, despues, pesos } from '../_comun/avisos.ts'
import { contesta, lee, rpc } from '../_comun/base.ts'
import { apunta, firmaBuena, pago } from '../_comun/mercadopago.ts'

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
    const r = await apunta(await pago(c.clave, id), id, c.modo)
    if (!r) return contesta({ bien: true, sin_uso: true })
    if (r.resultado === 'aprobado' && !r.devuelto)
      await despues((async () => {
        const [p] = await lee('pedidos', `id=eq.${r.pedido}&select=folio,cliente:clientes(nombre),partidas(nombre)`)
        await avisa({ titulo: `Cayó un pedido, ${pesos(r.centavos)}`, texto: `${p.partidas[0]?.nombre}, de ${p.cliente.nombre.split(' ')[0]}. Ya está pagado.`, liga: `#/pedidos/${r.pedido}`, cual: p.folio })
      })())
    return contesta({ bien: true, resultado: r.resultado })
  } catch (e) {
    console.error('aviso', id, (e as Error).message)
    return contesta({ error: 'inténtalo de nuevo' }, 500) // Mercado Pago lo vuelve a mandar
  }
})
