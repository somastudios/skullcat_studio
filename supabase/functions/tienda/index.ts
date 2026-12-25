/* Lo que la página pide y no se le puede creer: el precio, la forma y el pago se vuelven a calcular aquí. */
import * as L from '../../../motor/index.js'
import { NO_EN_LA_REPISA, reparo } from '../../../src/comun/palabras.js'
import { ajustes, atiende, Aviso, base, lee, NUBE, origen, rpc } from '../_comun/base.ts'
import { avisa, despues, pesos } from '../_comun/avisos.ts'
import { cobro } from '../_comun/mercadopago.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const uuid = (t: unknown, que: string) => (UUID.test(String(t)) ? String(t) : (() => { throw new Aviso(que) })())
const corto = (t: unknown, n: number) => String(t ?? '').trim().slice(0, n)
const limpio = (t: unknown, n: number) => {
  const v = corto(t, n)
  const mal = reparo(v)
  if (mal) throw new Aviso(mal)
  return v
}

/** Los colores que se venden hoy. De paso, el motor aprende los que agregó el estudio. */
async function colores() {
  const l = await lee('colores', 'select=id,numero,nombre,plastico,luz,orilla,activo')
  L.agregaColores(l)
  return new Set(l.filter((c: { activo: boolean }) => c.activo).map((c: { id: string }) => c.id))
}

async function pedir(x: any, req: Request) {
  const llave = uuid(x.llave, 'Falta la llave del pedido')
  if (!Array.isArray(x.partidas) || !x.partidas.length || x.partidas.length > 12) throw new Aviso('Un pedido lleva de 1 a 12 lámparas distintas')
  const [A, hay] = await Promise.all([ajustes('tarifas', 'costos', 'impresora'), colores()])
  L.ponTopes(A.impresora)
  const ids = [...new Set(x.partidas.filter((q: any) => q?.tipo === 'modelo').map((q: any) => corto(q.modelo_id, 60)))] as string[]
  const M = ids.length ? await lee('modelos', `id=in.(${ids.map((i) => `"${i.replace(/["\\]/g, '')}"`).join(',')})&activo=is.true&select=id,nombre,codigo,diseno,colores,gramos,minutos`) : []
  const partidas = x.partidas.map((q: any) => {
    const cantidad = Math.floor(+q?.cantidad || 1)
    if (q?.tipo === 'modelo') {
      const m = M.find((k: any) => k.id === q.modelo_id)
      if (!m) throw new Aviso('Esa lámpara ya no está a la venta', 409)
      const color = corto(q.color ?? q.colores?.[0], 40)
      if (!m.colores.includes(color)) throw new Aviso(`${m.nombre} no viene en ese color`)
      const d = m.diseno && L.sanea({ ...m.diseno, colores: [color] })
      const k = d ? L.partida(d, A.costos) : { gramos: +m.gramos || 0, minutos: m.minutos || 0, costo: 0, piezas: [{ nombre: 'Pantalla', colores: [color], gramos: +m.gramos || 0, minutos: m.minutos || 0, capas: 0 }] }
      return { tipo: 'modelo', modelo_id: m.id, colores: [color], cantidad, codigo: d ? L.codifica(d) : m.codigo, diseno: d || null, ...k }
    }
    const d = L.descifra(corto(q?.codigo, 1200))
    if (!d) throw new Aviso('Esa lámpara no se pudo calcular, vuelve a abrirla en el taller')
    for (const c of d.colores) if (!hay.has(c)) throw new Aviso(`Ya no tenemos ${L.colorDe(c).nombre.toLowerCase()}, escoge otro color`, 409)
    const feo = d.grabado?.dice && reparo(d.grabado.dice)
    if (feo && q.publica === true) throw new Aviso(NO_EN_LA_REPISA)
    return { tipo: 'medida', publica: q.publica === true, diseno_id: UUID.test(q.diseno_id) ? q.diseno_id : null, nombre: limpio(q.nombre, 24), codigo: L.codifica(d), diseno: feo ? { ...d, sin_ensenar: true } : d, colores: d.colores, cantidad, precio: L.precio(d, A.tarifas).centavos, ...L.partida(d, A.costos) }
  })
  const D = x.direccion || {}
  const r = x.regalo ? { para: limpio(x.regalo.para, 40), mensaje: limpio(x.regalo.mensaje, 140) } : null
  const p = await rpc('crea_pedido', {
    p_origen: await origen(req),
    p: {
      llave, entrega: x.entrega === 'envio' ? 'envio' : 'recoger', forma: ['mercadopago', 'transferencia', 'efectivo'].includes(x.forma) ? x.forma : null,
      cliente: { nombre: corto(x.cliente?.nombre, 80), telefono: corto(x.cliente?.telefono, 24), correo: corto(x.cliente?.correo, 120), avisos: x.cliente?.avisos === true },
      direccion: { calle: corto(D.calle, 160), colonia: corto(D.colonia, 80), cp: corto(D.cp, 5), ciudad: corto(D.ciudad, 80), estado: corto(D.estado, 40), referencias: corto(D.referencias, 200) },
      regalo: r, nota: corto(x.nota, 500), llego: corto(x.llego, 40), apodo: limpio(x.apodo, 20), partidas,
    },
  })
  // se avisa cuando hay algo que hacer: en efectivo ya se puede empezar; lo demás avisa cuando cae el pago
  if (p.forma === 'efectivo') await despues(avisa({ titulo: `Cayó un pedido, ${pesos(p.total)}`, texto: `${partidas[0].nombre || M.find((m: any) => m.id === partidas[0].modelo_id)?.nombre}, de ${corto(x.cliente?.nombre, 80).split(' ')[0]}. Paga cuando pase por ella.`, liga: `#/pedidos/${p.id}`, cual: p.folio }))
  // si Mercado Pago no contesta, el pedido ya está guardado y se paga desde su página
  const pagar_ = p.forma === 'mercadopago' ? await pagar({ token: p.token, sitio: x.sitio }, req).catch((e) => (console.error('cobro', (e as Error).message), null)) : null
  return { ...p, cobro: pagar_ }
}

/** A dónde regresa quien paga: solo a la misma página desde la que llamó. */
function regreso(sitio: unknown, req: Request, token: string) {
  const o = req.headers.get('origin') || ''
  const s = corto(sitio, 200)
  if (!o || !(s === o || s.startsWith(o + '/'))) throw new Aviso('No supimos a dónde regresarte')
  return `${s.replace(/[^/]*$/, '')}sigue/?t=${token}&pago=1`
}
async function pagar(x: any, req: Request) {
  const token = uuid(x.token, 'Ese pedido no existe')
  await rpc('frena', { p_clave: 'pagar:' + token, p_tope: 20, p_segundos: 3600 })
  const [p] = await lee('pedidos', `token=eq.${token}&select=id,folio,estado,forma,total_centavos,creado_en,pagos(centavos,estado)`)
  if (!p) throw new Aviso('Ese pedido no existe', 404)
  if (p.estado === 'cancelado') throw new Aviso('Ese pedido se canceló', 409)
  if (p.forma !== 'mercadopago') throw new Aviso('Ese pedido se paga de otra forma', 409)
  const [c, A] = await Promise.all([rpc('lee_clave', { p_forma: 'mercadopago' }), ajustes('cobro')])
  if (!c?.clave || !c.activo) throw new Aviso('Por ahora no se puede pagar con tarjeta, escríbenos.', 409)
  const pagado = p.pagos.filter((g: any) => g.estado === 'aprobado').reduce((s: number, g: any) => s + g.centavos, 0)
  const anticipo = Math.ceil((p.total_centavos * (A.cobro?.anticipo_pct ?? 100)) / 100)
  const falta = pagado < anticipo ? anticipo - pagado : p.total_centavos - pagado
  if (falta <= 0) throw new Aviso('Ese pedido ya está pagado', 409)
  const horas = A.cobro?.horas_apartado
  const r = await cobro(c.clave, {
    id: p.id, folio: p.folio, centavos: falta, titulo: `${falta < p.total_centavos - pagado ? 'Anticipo del pedido' : 'Pedido'} ${p.folio}, Skullcat Studio`,
    regreso: regreso(x.sitio, req, token), aviso: `${NUBE}/functions/v1/aviso-pago`,
    hasta: horas && p.estado === 'nuevo' ? new Date(new Date(p.creado_en).getTime() + horas * 36e5).toISOString() : undefined,
  })
  const url = c.modo === 'real' ? r.init_point : r.sandbox_init_point || r.init_point
  if (!url) throw new Aviso('Mercado Pago no pudo abrir el cobro', 502)
  return { url }
}

const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' }
async function comprobante(x: any) {
  const token = uuid(x.token, 'Ese pedido no existe')
  const ext = TIPOS[x.tipo]
  if (!ext) throw new Aviso('Manda una foto o un PDF')
  await rpc('frena', { p_clave: 'comprobante:' + token, p_tope: 8, p_segundos: 3600 })
  const s = await rpc('seguir', { p_token: token })
  if (!s || s.estado !== 'nuevo' || s.forma !== 'transferencia') throw new Aviso('Ese pedido no espera un comprobante', 409)
  const ruta = `${token}/${crypto.randomUUID()}.${ext}`
  const r = await base(`/storage/v1/object/upload/sign/comprobantes/${ruta}`, { method: 'POST', body: '{}' })
  return { url: `${NUBE}/storage/v1${r.url}`, ruta }
}
async function comprobante_listo(x: any) {
  const token = uuid(x.token, 'Ese pedido no existe')
  const ruta = corto(x.ruta, 200)
  if (!ruta.startsWith(token + '/') || ruta.includes('..')) throw new Aviso('Ese archivo no es de este pedido')
  const hay = await base(`/storage/v1/object/info/comprobantes/${ruta}`).catch(() => null)
  if (!hay) throw new Aviso('La foto no llegó completa, súbela de nuevo', 409)
  await rpc('deja_comprobante', { p_token: token, p_ruta: ruta })
  await despues((async () => {
    const [p] = await lee('pedidos', `token=eq.${token}&select=id,folio,total_centavos,cliente:clientes(nombre)`)
    await avisa({ titulo: `${p.cliente.nombre.split(' ')[0]} mandó su comprobante`, texto: `${pesos(p.total_centavos)} por transferencia, ${p.folio}. Revisa que haya caído.`, liga: `#/pedidos/${p.id}`, cual: p.folio })
  })())
  return { bien: true }
}

async function publicar(x: any, req: Request) {
  const [A] = await Promise.all([ajustes('impresora'), colores()])
  L.ponTopes(A.impresora)
  const d = L.descifra(corto(x.codigo, 1200))
  if (!d) throw new Aviso('Esa lámpara no se pudo leer')
  if (d.grabado?.dice && reparo(d.grabado.dice)) throw new Aviso(NO_EN_LA_REPISA)
  const nombre = limpio(x.nombre, 24)
  return rpc('publica', { p_origen: await origen(req), p: { codigo: L.codifica(d), diseno: d, nombre, autor: limpio(x.autor, 20), dedicatoria: limpio(x.dedicatoria, 140), padre: UUID.test(x.padre) ? x.padre : null} })
}

atiende({ pedir, pagar, comprobante, comprobante_listo, publicar })
