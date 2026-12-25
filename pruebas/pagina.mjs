/* De punta a punta, como una persona: compra en dos toques, dibuja con el dedo, le cambia cosas, la pide, la paga y la ve en su liga.
   Corre en el modo de ejemplo, sin tocar la base. Uso: node pruebas/pagina.mjs [carpeta para las capturas] */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { LLAVE_EJEMPLO } from '../src/comun/config.js'
let pw
try { pw = createRequire(import.meta.url)('playwright') } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright') }
const carpeta = process.argv[2]
if (carpeta) mkdirSync(carpeta, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
let mal = 0
const bien = (si, que) => {
  console.log(si ? '  ✓' : '  ✗', que)
  if (!si) mal++
}
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
async function abre(ruta, tam = { width: 390, height: 844 }) {
  const c = await b.newContext({ viewport: tam, hasTouch: tam.width < 800, isMobile: tam.width < 800 })
  await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
  const p = await c.newPage()
  p.fallas = []
  p.on('pageerror', (e) => p.fallas.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && p.fallas.push(m.text()))
  await p.goto(BASE + ruta)
  await p.waitForFunction(() => window.listo, null, { timeout: 30000 })
  return p
}
const foto = async (p, n) => carpeta && p.screenshot({ path: `${carpeta}/${n}.png` })
async function dibuja(p, puntos) {
  const z = await p.evaluate(() => ({ a: demo.proyecta(0, 50), b: demo.proyecta(100, 250) }))
  const x = (r) => z.a[0] + ((z.b[0] - z.a[0]) * r) / 100
  const y = (h) => z.a[1] + ((z.b[1] - z.a[1]) * h) / 200
  await p.mouse.move(x(puntos[0][0]), y(puntos[0][1]))
  await p.mouse.down()
  for (let i = 1; i < puntos.length; i++) await p.mouse.move(x(puntos[i][0]), y(puntos[i][1]), { steps: 5 })
  await p.mouse.up()
}

console.log('Comprar una, en dos toques')
{
  const p = await abre('/?ejemplo')
  await p.click('#ver-lamparas')
  await p.waitForFunction(() => demo.app.aqui === 'mod-01' && demo.app.cuaderno.pos > 0.98, null, { timeout: 15000 })
  await p.click('#pestanas a[href="#mod-02"]')
  await p.waitForFunction(() => demo.app.aqui === 'mod-02' && Math.abs(demo.app.cuaderno.pos - 2) < 0.01, null, { timeout: 15000 })
  await p.click('#mod-02 [data-color=gris]')
  bien((await p.textContent('#mod-02 [data-cual]')) === 'Gris', 'escoge el color y dice cuál es')
  await foto(p, '0-mod-02')
  await p.click('#mod-02 [data-compra]')
  await p.waitForSelector('#pedido[open] form')
  const t = await p.textContent('#pedido')
  bien(t.includes('MOD 02') && t.includes('Gris') && t.includes('$300'), 'un toque a «La quiero» y ya está en la hoja de pedido, con su color y su precio')
  await p.fill('#f-nombre', 'Persona de Prueba')
  await p.fill('#f-telefono', '341 000 0000')
  await p.locator('input[name=forma][value=efectivo]').check({ force: true })
  await p.click('#pedido button[type=submit]')
  await p.waitForSelector('.orden.hecha .folio', { timeout: 15000 })
  bien(/^SK-\d{4}$/.test(await p.textContent('.orden.hecha .folio')), 'el segundo la pide')
  await p.waitForTimeout(900)
  await foto(p, '0-pedida')
  await p.click('#pedido [data-cierra], #pedido .cierra')
  await p.waitForFunction(() => demo.app.aqui === 'caja' && Math.abs(demo.app.cuaderno.pos - 7) < 0.01, null, { timeout: 15000 }).then(() => bien(true, 'al cerrar la hoja, el cuaderno se va a la caja en que te llega'), () => bien(false, 'al cerrar la hoja, el cuaderno se va a la caja en que te llega'))
  await foto(p, '0-caja')
  bien(!p.fallas.length, 'sin errores en la consola' + (p.fallas.length ? ': ' + p.fallas.slice(0, 3).join(' | ') : ''))
  await p.context().close()
}

console.log('Dibujar y pedir, en un celular')
{
  const p = await abre('/?ejemplo')
  await p.click('#pestanas a[href="#tuya"]')
  await p.waitForFunction(() => demo.app.aqui === 'tuya' && Math.abs(demo.app.cuaderno.pos - 6) < 0.01, null, { timeout: 15000 })
  await dibuja(p, [[58, 4], [74, 20], [90, 60], [84, 96], [60, 128], [52, 150], [66, 186]])
  await p.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
  await foto(p, '1-nacio')
  const d = await p.evaluate(() => ({ n: demo.app.mio.linea.length, alto: demo.L.altoDe(demo.app.mio), ancho: demo.L.medidas(demo.app.mio).ancho }))
  bien(d.n > 4 && d.alto > 150 && d.alto < 210, `la línea se volvió lámpara (${d.n} puntos, ${Math.round(d.alto)} mm de alto, ${Math.round(d.ancho)} de ancho)`)
  bien((await p.textContent('#t-tuya')).includes('no existía'), 'el título cambió')
  await p.waitForFunction(() => demo.app.cuaderno.puebloVa === 1, null, { timeout: 15000 })
  bien(await p.evaluate(() => document.documentElement.classList.contains('en-vivo')), 'la lámpara se para sobre la hoja y el pueblo se levanta a su alrededor')
  await p.click('#ajusta')
  await p.waitForSelector('#taller:not([hidden]) #panel')
  await p.click('#l-arriba')
  await p.click('[data-planta=gato]')
  bien(await p.evaluate(() => demo.app.mio.planta?.length > 20), 'desde arriba es un gato')
  await p.click('#l-color')
  await p.click('[data-otro-color]')
  bien((await p.evaluate(() => demo.app.mio.colores.length)) === 2, 'ya tiene dos colores')
  await p.fill('#nombre', 'La de la prueba')
  await foto(p, '2-taller')
  const precio = await p.textContent('#panel [data-pedir]')
  await p.click('#panel [data-pedir]')
  await p.waitForSelector('#pedido[open] form')
  await p.click('#pedido button[type=submit]')
  bien((await p.textContent('#error-pedido')).length > 5, 'sin datos no deja pedir y dice qué falta')
  await p.fill('#f-nombre', 'Persona de Prueba')
  await p.fill('#f-telefono', '341 000 0000')
  await foto(p, '3-pedido')
  await p.click('#pedido button[type=submit]')
  await p.waitForSelector('.orden.hecha .folio', { timeout: 15000 })
  const folio = await p.textContent('.orden.hecha .folio')
  bien(/^SK-\d{4}$/.test(folio), `quedó con folio ${folio}, ${precio.toLowerCase()}`)
  await p.waitForTimeout(1200)
  await foto(p, '4-sellado')
  await p.waitForURL(/sigue\/.*pago=prueba/, { timeout: 15000 })
  await p.waitForSelector('[data-si="1"]')
  await p.click('[data-si="1"]')
  await p.waitForSelector('.camino .aqui')
  bien((await p.textContent('.camino .aqui')) === 'Pagado', 'el pago de prueba pasó y la liga lo dice')
  await foto(p, '5-sigue')
  const e = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).pedidos.find((x) => x.partidas.some((q) => q.nombre === 'La de la prueba')), LLAVE_EJEMPLO)
  bien(e.estado === 'pagado' && e.partidas[0].piezas.length >= 2 && e.partidas[0].diseno.planta, 'en el panel está pagado, con sus piezas y su dibujo')
  bien(!p.fallas.length, 'sin errores en la consola' + (p.fallas.length ? ': ' + p.fallas.slice(0, 3).join(' | ') : ''))
  await p.context().close()
}

console.log('La de hoy')
{
  const p = await abre('/?ejemplo#tuya')
  await p.waitForFunction(() => demo.app.aqui === 'tuya', null, { timeout: 15000 })
  await p.click('#tuya [data-dado]')
  await p.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
  const m = await p.evaluate(async () => ({ igual: demo.L.codifica(demo.app.mio) === demo.L.codifica(demo.L.laDe(demo.L.fechaDe(), demo.app.tienda.colores.filter((c) => c.activo).map((c) => c.id))), dice: document.querySelector('#t-tuya').textContent }))
  bien(m.igual && m.dice === 'Esta es la de hoy', 'quien no sabe qué dibujar recibe primero la de hoy')
  await p.click('#otra')
  await p.waitForFunction(() => !demo.app.dibujada && demo.app.cuaderno.puebloVa === 0, null, { timeout: 15000 })
  bien((await p.textContent('#t-tuya')) === 'Dibuja la tuya' || (await p.waitForTimeout(400), await p.textContent('#t-tuya')) === 'Dibuja la tuya', '«Dibujar otra» dobla el pueblo y deja la hoja en blanco')
  await p.context().close()
}

console.log('Recibir una lámpara apagada')
{
  const p = await abre('/?ejemplo')
  const url = await p.evaluate(async () => (await import('/src/pagina/manda.js')).ligaDe(demo.L.inventa(28), { nombre: 'Trompo', de: 'Ana', mensaje: 'Para que ya no leas a oscuras.' })).catch(() => null)
  if (url) {
    await p.goto(url)
    await p.waitForFunction(() => window.demo?.app.modo === 'regalo', null, { timeout: 30000 })
    await p.waitForTimeout(500)
    await foto(p, '6-apagada')
    bien((await p.textContent('#t-tuya')) === 'Ana te dibujó una lámpara', 'dice quién la mandó')
    bien(await p.evaluate(() => getComputedStyle(document.querySelector('#tuya-precio')).display === 'none'), 'y no se le recibe con un precio')
    bien(!(await p.content()).includes('leas a oscuras'), 'la dedicatoria no se ve hasta que hay luz')
    await p.waitForFunction(() => demo.app.alJalar, null, { timeout: 30000 })
    await p.click('#foco')
    await p.waitForFunction(() => document.querySelector('#t-tuya').textContent.includes('oscuras'), null, { timeout: 10000 })
    await p.waitForTimeout(900)
    await foto(p, '7-prendida')
    bien(true, 'al tocarla se prende y se lee')
    bien(!p.fallas.length, 'sin errores en la consola' + (p.fallas.length ? ': ' + p.fallas.slice(0, 3).join(' | ') : ''))
  } else console.log('  (solo corre con el servidor de desarrollo)')
  await p.context().close()
}

console.log('Las letras chicas y de dónde llegó')
{
  const p = await abre('/?ejemplo&de=cafe-de-ejemplo')
  await p.waitForFunction(() => window.listo)
  bien(!p.url().includes('de=') && p.url().includes('ejemplo'), 'la marca no se queda en la dirección')
  await p.evaluate(() => document.querySelector('#mod-05 [data-compra]').click())
  await p.waitForSelector('#pedido[open] form')
  bien(!(await p.isChecked('[name=avisos]')), 'avisar de lámparas nuevas viene apagado')
  await p.locator('[name=avisos]').check({ force: true })
  await p.fill('#f-nombre', 'Persona del café')
  await p.fill('#f-telefono', '341 555 0101')
  await p.locator('input[name=forma][value=efectivo]').check({ force: true })
  await p.click('#pedido button[type=submit]')
  await p.waitForSelector('.orden.hecha')
  const g = await p.evaluate((k) => {
    const B = JSON.parse(localStorage.getItem(k))
    const x = B.pedidos[0]
    return { llego: x.llego, avisos: B.clientes.find((c) => c.id === x.cliente_id).avisos, dir: B.visitas.filter((v) => v.de === 'cafe-de-ejemplo' && v.paso === 'abre').length }
  }, LLAVE_EJEMPLO)
  bien(g.llego === 'cafe-de-ejemplo' && g.avisos && g.dir > 0, 'el pedido dice de qué lugar llegó, y que sí quiere avisos')
  await p.goto(`${BASE}/letras/${process.env.INDICE || ''}?ejemplo#cambios`)
  await p.waitForFunction(() => document.querySelector('[data-contacto]').textContent.includes('WhatsApp'))
  const t = await p.textContent('main')
  bien(['Aviso de privacidad', 'derechos ARCO', 'tú escoges', 'Mercado Pago', '$150'].every((x) => t.includes(x)), 'la hoja trae privacidad, cambios y lo que cuesta el envío hoy')
  bien(!p.fallas.length, 'sin errores en la consola' + (p.fallas.length ? ': ' + p.fallas.slice(0, 3).join(' | ') : ''))
  await p.context().close()
}

console.log('Entre dos')
{
  const p = await abre('/?ejemplo')
  const duo = await p.evaluate(() => demo.L.codifica(demo.L.PRIMERA))
  await p.goto(`${BASE}/?duo=${duo}&p=Ana&ejemplo`)
  await p.waitForSelector('#arriba.viva', { timeout: 30000 })
  await p.waitForTimeout(1600)
  bien((await p.textContent('#arriba-dice')).includes('Ana ya la dibujó de lado'), 'le toca dibujarla desde arriba')
  const { width, height } = p.viewportSize()
  const [cx, cy] = [width / 2, height / 2]
  await p.mouse.move(cx + 120, cy)
  await p.mouse.down()
  for (let i = 1; i <= 40; i++) {
    const u = (i / 40) * Math.PI * 2
    const r = 95 + 30 * Math.cos(u * 5)
    await p.mouse.move(cx + r * Math.cos(u), cy + r * Math.sin(u))
  }
  await p.mouse.up()
  await p.waitForSelector('#arriba-listo:not([hidden])')
  await p.waitForTimeout(1300)
  await foto(p, '8-desde-arriba')
  await p.click('#arriba-listo')
  await p.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 60000 })
  await foto(p, '9-entre-dos')
  bien((await p.textContent('#t-tuya')).includes('Ana y tú'), 'la lámpara salió de las dos mitades')
  bien(!p.fallas.length, 'sin errores en la consola' + (p.fallas.length ? ': ' + p.fallas.slice(0, 3).join(' | ') : ''))
  await p.context().close()
}
await b.close()
console.log(mal ? `\n${mal} cosas fallaron.` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
