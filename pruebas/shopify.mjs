// Cobrar con Shopify, contra una tienda de mentiras: la página arma el carrito, le pega el dibujo a cada lámpara y manda a pagar.
//   node pruebas/shopify.mjs
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import * as L from '../motor/index.js'
const { chromium } = createRequire(import.meta.url)('playwright')
let fallas = 0
const bien = (si, que, mas = '') => { console.log(si ? '  ✓' : '  ✗', que + (si || !mas ? '' : ': ' + mas)); fallas += !si }

const TIENDA = 'https://tienda-de-prueba.example'
const S = await createServer({ logLevel: 'error', server: { port: 5181, strictPort: true, hmr: false }, define: { 'import.meta.env.VITE_SHOPIFY': JSON.stringify(TIENDA) } })
await S.listen()
const b = await chromium.launch()
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
const p = await c.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(e.message))

// ── La tienda de mentiras ──
let precioMedida = 65000
let truena = false
const carritos = []
const variante = (sku, centavos, hay = true) => ({ id: 'gid://shopify/ProductVariant/' + sku, sku, availableForSale: hay, price: { amount: (centavos / 100).toFixed(1) } })
await c.route(TIENDA + '/**', (r) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
  if (r.request().url().includes('/pagar')) return r.fulfill({ contentType: 'text/html', body: '<h1>Pago de Shopify</h1>' })
  const { query, variables } = r.request().postDataJSON()
  const data = query.includes('cartCreate')
    ? (carritos.push(variables.carrito), { cartCreate: truena ? { cart: null, userErrors: [{ field: null, message: 'no' }] } : { cart: { id: 'x', checkoutUrl: TIENDA + '/pagar/1' }, userErrors: [] } })
    : { products: { nodes: [{ variants: { nodes: [variante('MOD-01-ROSA', 34500), variante('mod-01-azul ', 34500), variante('MOD-02-PURPURA', 41000, false)] } }, { variants: { nodes: [variante('MEDIDA', precioMedida)] } }] } }
  r.fulfill({ headers: cors, json: { data } })
})

console.log('Cobrar con Shopify')
await p.goto('http://localhost:5181/?ejemplo&sin3d')
await p.waitForFunction(() => window.listo)
await p.waitForFunction(() => demo.app.tienda.modelos.find((m) => m.id === 'mod-01').centavos === 34500, null, { timeout: 8000 }).catch(() => {})
const T = await p.evaluate(() => demo.app.tienda.modelos.map((m) => [m.id, m.centavos, m.existencias]))
bien(T.find((m) => m[0] === 'mod-01')[1] === 34500, 'la página enseña el precio que Shopify va a cobrar', JSON.stringify(T[0]))
bien(T.find((m) => m[0] === 'mod-02')[2] === 0, 'lo que allá se acabó aquí sale agotado')

/** Con esto en el carrito, abre el pedido. */
const abre = async (caja) => {
  await p.evaluate((q) => localStorage.setItem('sk-caja', JSON.stringify(q)), caja)
  await p.reload()
  await p.waitForFunction(() => window.listo)
  await p.click('#abre-caja')
  await p.waitForSelector('#pedido .orden')
}
await abre([{ tipo: 'modelo', modelo: 'mod-01', color: 'rosa', cantidad: 1 }])
bien((await p.locator('#pedido #f-calle, #pedido #f-nombre, #pedido [name=forma]').count()) === 0, 'no pregunta lo que Shopify va a preguntar')
await p.click('#pedido button[type=submit]')
await p.waitForURL(TIENDA + '/pagar/1', { timeout: 8000 }).catch(() => {})
bien(p.url() === TIENDA + '/pagar/1', 'manda a pagar allá', p.url())
bien(carritos[0]?.lines[0].merchandiseId.endsWith('MOD-01-ROSA') && carritos[0].lines[0].quantity === 1, 'con la lámpara y el color que escogió', JSON.stringify(carritos[0]))

// la que se dibuja
await p.goto('http://localhost:5181/?ejemplo&sin3d')
await p.waitForFunction(() => window.listo)
const [mio, tarifas] = await p.evaluate(() => [demo.app.mio, demo.app.tienda.tarifas])
const mia = { codigo: L.codifica(mio), centavos: L.precio(mio, tarifas).centavos }
precioMedida = mia.centavos
await abre([{ tipo: 'medida', codigo: mia.codigo, nombre: 'La de mi buró', cantidad: 2 }])
await p.fill('#f-apodo', 'Toro')
truena = true
await p.click('#pedido button[type=submit]')
await p.waitForFunction(() => document.querySelector('#error-pedido')?.textContent, null, { timeout: 8000 }).catch(() => {})
bien(/Shopify no aceptó/.test(await p.textContent('#error-pedido')), 'si Shopify no la acepta, lo dice y no se pierde nada')
truena = false
await p.click('#pedido button[type=submit]')
await p.waitForURL(TIENDA + '/pagar/1', { timeout: 8000 }).catch(() => {})
const u = carritos.at(-1)
bien(u.lines[0].merchandiseId.endsWith('MEDIDA') && u.lines[0].quantity === 2, 'la dibujada se cobra con su variante', JSON.stringify(u.lines))
bien(u.lines[0].attributes.find((a) => a.key === '_diseno')?.value === mia.codigo && u.lines[0].attributes.find((a) => a.key === 'Nombre')?.value === 'La de mi buró', 'el dibujo y su nombre viajan en el pedido')
bien(u.attributes.find((a) => a.key === '_apodo')?.value === 'Toro' && u.attributes.some((a) => a.key === '_pedido'), 'también su apodo para el gato de luces')
bien(!errores.length, 'sin errores', errores.join(' | '))
await b.close()
await S.close()
console.log(fallas ? `\n${fallas} fallas` : '\nTodo pasó.')
process.exit(fallas ? 1 : 0)
