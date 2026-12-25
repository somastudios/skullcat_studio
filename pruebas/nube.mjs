/* El modo de verdad en un navegador: la página y el panel hablando con la nube, no con el ejemplo.
   La nube es la de mentiras (Postgres con las migraciones y las funciones de verdad), así que no toca nada real.
   Quien administra entra con su código, pone su clave de Mercado Pago, y alguien paga con tarjeta.
   Uso: node --no-warnings pruebas/nube.mjs [carpeta para las capturas] */
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { levanta } from '../herramientas/nube_de_prueba.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2]
if (carpeta) mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)

const N = await levanta()
globalThis.fetch = N.fetch // las funciones llaman a la base y a Mercado Pago con el fetch de aquí
await N.db.query(`insert into public.ajustes (clave, publico, valor) values ('arranque', false, $1)`, [JSON.stringify({ hash: createHash('sha256').update('GATO-1').digest('hex') })])
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const fallas = []
const PASAN = ['apikey', 'authorization', 'content-type', 'accept', 'prefer', 'origin', 'x-client-info', 'range']
async function ventana(tam) {
  const c = await b.newContext({ viewport: tam })
  await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
  await c.route(/supabase\.co|mp\.ejemplo/, async (ruta) => {
    const q = ruta.request()
    if (q.url().startsWith('https://mp.ejemplo')) {
      // la persona paga en Mercado Pago: ellos avisan al servidor y luego la regresan
      const pref = N.mp.cobros.at(-1)
      await N.mp.avisa({ id: 7000 + N.mp.cobros.length, status: 'approved', currency_id: 'MXN', external_reference: pref.external_reference, transaction_amount: pref.items[0].unit_price, transaction_amount_refunded: 0, live_mode: false })
      return ruta.fulfill({ status: 302, headers: { location: pref.back_urls.success + '&collection_status=approved' } })
    }
    try {
      const todas = await q.allHeaders()
      const h = Object.fromEntries(PASAN.filter((k) => todas[k]).map((k) => [k, todas[k]]))
      const r = await N.fetch(q.url(), { method: q.method(), headers: h, body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method()) ? undefined : q.postDataBuffer() })
      const cuerpo = Buffer.from(await r.arrayBuffer())
      await ruta.fulfill({ status: r.status, headers: { ...Object.fromEntries(r.headers), 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: cuerpo })
    } catch (e) {
      fallas.push('nube: ' + e.message)
      await ruta.abort()
    }
  })
  const p = await c.newPage()
  p.on('pageerror', (e) => fallas.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/WebSocket|Failed to load|ERR_|status of 4/.test(m.text()) && fallas.push(m.text().slice(0, 220)))
  return p
}
const foto = (p, n) => carpeta && p.screenshot({ path: `${carpeta}/${n}.png` })
const T = { timeout: 20000 }

async function pide(p, forma, nombre, tel, liga = '') {
  await p.goto(BASE + '/' + liga)
  await p.waitForFunction(() => window.listo && demo.app.tienda.cobros.length, null, T)
  await p.evaluate(() => document.querySelector('#mod-02 [data-compra]').click())
  await p.waitForSelector('#pedido[open] form', T)
  await p.fill('#f-nombre', nombre)
  await p.fill('#f-telefono', tel)
  await p.locator(`input[name=forma][value=${forma}]`).check({ force: true })
  await p.click('#pedido button[type=submit]')
}

const P = await ventana({ width: 900, height: 700 })
const E = await ventana({ width: 1180, height: 760 })
console.log('La página, con la nube')
await pide(P, 'efectivo', 'Ana Prueba', '341 111 2233', '?de=instagram')
await P.waitForSelector('.orden.hecha .folio', T)
bien((await P.textContent('.orden.hecha .folio')) === 'SK-0001', 'el primer pedido de verdad es el SK-0001')

console.log('Quien administra entra por primera vez')
await E.goto(BASE + '/panel/#arranque')
await E.waitForSelector('.entrada', T)
const pon = (e, v) => E.getByLabel(e, { exact: false }).first().fill(v)
await pon('Código de arranque', 'nada')
await pon('Tu nombre', 'Estudio')
await pon('Correo', 'estudio@ejemplo.mx')
await pon('Contraseña nueva', 'una-larga-2026')
await E.click('.entrada .b.pri')
await E.waitForSelector('.entrada .mal', T)
bien((await E.textContent('.entrada .mal')).includes('Ese código no es'), 'con un código equivocado lo dice')
await pon('Código de arranque', 'gato-1')
await E.click('.entrada .b.pri')
await E.waitForSelector('.tarea', T)
bien((await E.textContent('.tareas')).includes('Ana Prueba'), 'entra, y ya hay un pedido esperando')
await foto(E, '1-hoy')
await E.click('.tarea:has-text("Ana Prueba") .b')
await E.waitForSelector('.hoja-imprime', T)
bien(/Conectar la impresora/.test(await E.textContent('.hoja-imprime')), 'un clic abre la hoja de impresión, y como todavía no conecta la impresora se lo ofrece')
await E.click('.hoja-imprime >> text=Ya la puse yo')
await E.waitForSelector('.ahora h2', T)
bien(/MOD 02/.test(await E.textContent('.ahora h2')), 'el segundo la apunta: ya se está imprimiendo')
// y la que alguien mandó por mensaje, sin pedido de por medio
await E.fill('#lo-que-sea', (await import('../motor/index.js')).codifica((await import('../motor/index.js')).PRIMERA))
await E.click('.lo-que-sea .b')
await E.click('.hoja-imprime >> text=Ponerla en la cola')
await E.waitForFunction(() => /Sin pedido/.test(document.querySelector('.grupo')?.parentElement?.textContent || ''), null, T)
bien(true, 'y una que mandaron por mensaje se forma sin pedido')

console.log('Pone su clave')
await E.goto(BASE + '/panel/#/cobros')
await E.waitForSelector('.forma', T)
await pon('Access Token', N.mp.clave)
await pon('Clave secreta', N.mp.firma)
await E.click('.forma .b.pri')
await E.waitForSelector('text=termina en', T)
bien(!(await E.content()).includes(N.mp.clave), 'la clave ya no está en ningún lado de la pantalla')
await E.click('.forma .b:has-text("Probar")')
await E.waitForFunction(() => document.body.textContent.includes('ya puede cobrar'), null, T)
bien(true, 'la prueba contesta: «es la cuenta TESTUSER7 y ya puede cobrar»')
await E.locator('.forma .interruptor').first().click()
await E.waitForFunction(() => document.querySelector('.forma.viva h2')?.textContent === 'Mercado Pago', null, T)
await foto(E, '2-cobros')

console.log('Alguien paga con tarjeta')
await pide(P, 'mercadopago', 'Beto Prueba', '341 111 4455')
await P.waitForURL(/sigue\/.*collection_status=approved/, T)
await P.waitForFunction(() => document.querySelector('.camino .aqui')?.textContent === 'Pagado', null, T)
bien(true, 'pagó, regresó a su página y ya dice «Pagado»')
await foto(P, '3-pagado')
await E.goto(BASE + '/panel/#/hoy')
await E.reload()
await E.waitForFunction(() => /Beto Prueba ya pagó/.test(document.body.textContent), null, T)
bien(true, 'en el panel: «Beto Prueba ya pagó»')
const v = (await N.db.query(`select estado, (select sum(centavos) from public.pagos where pedido_id = p.id and estado = 'aprobado')::int as pagado, total_centavos as total from public.pedidos p order by id desc limit 1`)).rows[0]
bien(v.estado === 'pagado' && v.pagado === v.total, `y en la base también: $${v.pagado / 100} de $${v.total / 100}`)
console.log('De dónde llegó y la copia de todo')
await P.goto(BASE + '/')
for (let i = 0; i < 60 && !(await N.db.query(`select 1 from public.visitas where paso = 'entra'`)).rows.length; i++) await P.waitForTimeout(500)
await E.goto(BASE + '/panel/#/dinero')
await E.waitForFunction(() => /Instagram/.test(document.querySelector('.llegan table')?.textContent || ''), null, T)
const ig = await E.evaluate(() => [...document.querySelectorAll('.llegan tbody tr')].find((x) => x.textContent.includes('Instagram')).innerText.replace(/\s+/g, ' '))
bien((await N.db.query(`select llego from public.pedidos order by id`)).rows.every((x) => x.llego === 'instagram'), 'los dos pedidos cuentan para Instagram, aunque el segundo entró sin la liga')
const contado = (await N.db.query(`select de, paso, n from public.visitas order by de, paso`)).rows.map((x) => `${x.de} ${x.paso} ${x.n}`).join(', ')
bien(/Instagram 1 0 2/.test(ig), `en el panel: ${ig}. La base contó: ${contado}`)
await E.click('.llegan .b:has-text("Otra liga")')
await E.getByLabel('¿Dónde la vas a poner?').fill('Café de la Plaza')
await E.click('.pregunta .b.pri')
await E.waitForSelector('.liga-qr svg', T)
bien((await N.db.query(`select nombre from public.ligas where clave = 'cafe-de-la-plaza'`)).rows[0]?.nombre === 'Café de la Plaza', 'una liga para un café, con su código QR')
await foto(E, '4-liga')
await E.goto(BASE + '/panel/#/ajustes/respaldo')
await E.reload()
await E.waitForSelector('.hoja-a .b.pri', T)
const [baja] = await Promise.all([E.waitForEvent('download', T), E.click('.hoja-a .b.pri')])
const copia = JSON.parse(readFileSync(await baja.path(), 'utf8'))
bien(copia.tablas.pedidos.length === 2 && copia.tablas.clientes.length === 2 && !JSON.stringify(copia).includes(N.mp.clave), `baja la copia completa: ${baja.suggestedFilename()}`)
const todo = [...new Set([...fallas, ...N.registro()])]
bien(!todo.length, 'nada tronó' + (todo.length ? ': ' + todo.slice(0, 4).join(' | ') : ''))
await b.close()
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
