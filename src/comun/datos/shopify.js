/* Cobrar con Shopify: la página sigue siendo esta, y Shopify pone el carrito, el pago, el envío y los correos.
   Se prende con un solo dato, el dominio de la tienda (SHOPIFY en config.js). Cada lámpara se encuentra por su SKU:
   las del estudio son MOD-01-ROSA, y la que dibuja la gente es MEDIDA, con una variante por cada precio. */
import { SHOPIFY } from '../config.js'

const VERSION = '2026-10' // Shopify guarda cada una un año: hay que subirla antes de octubre de 2027
const RAIZ = SHOPIFY.includes('://') ? SHOPIFY : `https://${SHOPIFY}`

async function pide(query, variables) {
  const r = await fetch(`${RAIZ}/api/${VERSION}/graphql.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) }).catch(() => null)
  const q = r?.ok ? await r.json().catch(() => null) : null
  if (!q?.data) throw new Error('No se pudo abrir el pago, inténtalo de nuevo en un momento.')
  return q.data
}

const VARIANTES = `query Variantes($pais: CountryCode!) @inContext(country: $pais) {
  products(first: 50) { nodes { variants(first: 50) { nodes { id sku availableForSale price { amount } } } } }
}`
const CARRITO = `mutation Carrito($carrito: CartInput!) {
  cartCreate(input: $carrito) { cart { id checkoutUrl } userErrors { field message } }
}`

let tabla = null
/** Lo que se vende allá, por SKU. */
const variantes = () =>
  (tabla ??= pide(VARIANTES, { pais: 'MX' }).then(
    (d) => new Map(d.products.nodes.flatMap((p) => p.variants.nodes).filter((v) => v.sku).map((v) => [v.sku.trim().toUpperCase(), { id: v.id, centavos: Math.round(+v.price.amount * 100), hay: v.availableForSale }])),
    (e) => {
      tabla = null
      throw e
    }
  ))
export const skuDe = (modelo, color) => `${modelo}-${color}`.toUpperCase()

/** Lo que enseña la página es lo que Shopify va a cobrar. Si no contesta, se queda el precio de aquí y el de allá se ve al pagar. */
export async function conPrecios(t) {
  const V = await variantes().catch(() => null)
  if (!V) return t
  return {
    ...t,
    modelos: t.modelos.map((m) => {
      const suyas = m.colores.map((c) => V.get(skuDe(m.id, c.id || c))).filter(Boolean)
      return suyas.length ? { ...m, centavos: Math.min(...suyas.map((v) => v.centavos)), existencias: suyas.some((v) => v.hay) ? m.existencias : 0 } : m
    }),
  }
}

/** Arma el carrito y regresa la liga para pagarlo. El dibujo de cada lámpara viaja pegado a su renglón. */
export async function aPagar({ partidas, regalo, apodo, llave, llego }) {
  const V = await variantes()
  const lines = partidas.map((x) => {
    const v = x.tipo === 'modelo' ? V.get(skuDe(x.modelo_id, x.color)) : [...V].find(([sku, v]) => sku.startsWith('MEDIDA') && v.centavos === x.centavos)?.[1]
    if (!v) throw new Error(`${x.titulo} todavía no se puede pagar aquí, escríbenos por Instagram.`)
    if (!v.hay) throw new Error(`Ya no queda ${x.titulo}, quítala para seguir.`)
    // lo que empieza con guion bajo no lo ve quien compra, solo el estudio
    return { merchandiseId: v.id, quantity: x.cantidad, attributes: x.tipo === 'modelo' ? [] : [{ key: 'Nombre', value: x.titulo }, { key: '_diseno', value: x.codigo }, { key: '_publica', value: x.publica ? 'si' : 'no' }] }
  })
  const datos = { _pedido: llave, _llego: llego, _apodo: apodo, 'Es para': regalo?.para, 'En la lámina': regalo?.mensaje }
  const { cartCreate: r } = await pide(CARRITO, { carrito: { lines, buyerIdentity: { countryCode: 'MX' }, attributes: Object.entries(datos).filter(([, v]) => v).map(([key, value]) => ({ key, value: String(value) })) } })
  // contesta 200 aunque algo haya salido mal
  if (!r.cart?.checkoutUrl || r.userErrors.length) throw new Error('Shopify no aceptó el carrito, inténtalo de nuevo o escríbenos.')
  return r.cart.checkoutUrl
}
