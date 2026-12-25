/* Dos clics y se está imprimiendo: un pedido, la que mandaron por mensaje, una del catálogo y una de la repisa. Y bajar sus archivos.
   Uso: node pruebas/dosclics.mjs [carpeta]     Con el sitio abierto en BASE, o en http://localhost:5173 */
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as L from '../motor/index.js'

const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = process.env.BASE || 'http://localhost:5173'
const fotos = process.argv[2]
if (fotos) mkdirSync(fotos, { recursive: true })
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const b = await chromium.launch()
const errores = []
const panel = async (w, h, ruta) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, acceptDownloads: true })
  await c.grantPermissions(['clipboard-read', 'clipboard-write'])
  const p = await c.newPage()
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/WebGL|GPU|THREE/.test(m.text()) && errores.push(m.text().slice(0, 160)))
  await p.goto(`${BASE}/studio/?ejemplo${ruta}`)
  await p.waitForSelector('main > *')
  return p
}
const hoja = (p) => p.locator('dialog[open]')
const foto = (p, n) => fotos && p.screenshot({ path: `${fotos}/${n}.png` })
const sale = async (p) => { await p.goto(`${BASE}/studio/?ejemplo#/cola`); await p.getByRole('button', { name: 'Ya salió' }).first().click(); await p.waitForFunction(() => !document.querySelector('.ahora')) }
/** El segundo clic. Si el rollo no está puesto, antes se dice en qué ranura quedó. */
const arranca = async (p) => { const r = hoja(p).getByRole('button', { name: 'Ranura 4' }); if (await r.count()) await r.click(); await hoja(p).getByRole('button', { name: 'La cama está limpia, imprímela' }).click() }
const viva = (p) => p.locator('.ahora h2').innerText({ timeout: 8000 })
const LIGA = `https://ejemplo.mx/l/?d=${L.codifica(L.sanea({ ...L.PRIMERA, base: 'patas' }))}&n=La+de+Rena&p=Rena`
const pega = async (p, t) => { await p.evaluate((x) => navigator.clipboard.writeText(x), t); await p.locator('#lo-que-sea').focus(); await p.keyboard.press('Control+V') }

try {
  console.log('Un pedido que acaba de caer')
  const p = await panel(390, 844, '#/cola')
  await sale(p)
  await p.goto(`${BASE}/studio/?ejemplo#/hoy`)
  const t = p.locator('.tarea', { hasText: 'Revisa Medusa' })
  await t.getByRole('button', { name: 'Imprimir' }).click()
  const uno = await hoja(p).innerText()
  await p.waitForTimeout(450)
  await foto(p, 'pedido')
  bien(/Medusa/.test(uno) && /Pantalla, \d h/.test(uno) && /sigue la base/.test(uno), 'el primer clic abre la hoja: qué sale, cuánto tarda y qué sigue')
  bien(await hoja(p).locator('.chip[aria-pressed=true]').innerText().then((x) => /Púrpura/.test(x)), 'ya viene escogido el rollo de su color')
  bien(await hoja(p).getByRole('button', { name: /cama está limpia/ }).isDisabled(), 'como ese no está puesto, primero pregunta en qué ranura quedó')
  await hoja(p).getByRole('button', { name: 'Ranura 3' }).click()
  await hoja(p).getByRole('button', { name: 'La cama está limpia, imprímela' }).click()
  bien(/Medusa/.test(await viva(p)), 'y el segundo la pone a imprimir')
  bien(/Púrpura/.test(await p.locator('.ranuras > div > button').nth(2).innerText()), 'y el rollo queda apuntado en su ranura')

  console.log('La que mandaron por mensaje')
  await pega(p, LIGA)
  await hoja(p).waitFor()
  bien(/trae Medusa/.test(await hoja(p).innerText()) && !(await hoja(p).getByRole('button', { name: /cama está limpia/ }).count()), 'si la impresora está ocupada no deja arrancar encima')
  await p.waitForTimeout(450)
  await foto(p, 'ocupada')
  await hoja(p).getByRole('button', { name: 'Ponerla en la cola' }).click()
  await p.locator('.grupo li', { hasText: 'La de Rena' }).first().waitFor()
  bien((await p.locator('.grupo li', { hasText: 'La de Rena' }).allInnerTexts()).join().match(/Sin pedido/g)?.length === 2, 'se forma con su pantalla y su base, sin inventar un pedido')
  await p.locator('.grupo li', { hasText: 'La de Rena' }).filter({ hasText: 'Base' }).getByRole('button', { name: /Quitar/ }).click()
  await p.waitForFunction(() => [...document.querySelectorAll('.grupo li')].filter((x) => /La de Rena/.test(x.innerText)).length === 1)
  bien(true, 'y una suelta se puede quitar de la cola')
  await sale(p)
  await pega(p, LIGA)
  await arranca(p)
  bien(/La de Rena/.test(await viva(p)), 'pegar la liga y un clic: ya se está imprimiendo')
  await p.locator('#lo-que-sea').fill('hola')
  await p.getByRole('button', { name: 'Abrir', exact: true }).click()
  bien(/no es de una lámpara/.test(await p.locator('#lqs-mal').innerText()), 'si lo que pegas no es una lámpara, lo dice')
  await p.locator('#lo-que-sea').fill('sk-0005')
  await p.getByRole('button', { name: 'Abrir', exact: true }).click()
  await hoja(p).waitFor()
  bien(/SK-0005/.test(await hoja(p).innerText()), 'también abre un pedido por su folio')

  console.log('Del catálogo y de la repisa')
  const g = await panel(1280, 860, '#/cola')
  await sale(g)
  await g.goto(`${BASE}/studio/?ejemplo#/lamparas`)
  await g.locator('.modelos .tarjeta', { hasText: 'MOD 02' }).click()
  await hoja(g).getByRole('button', { name: 'Imprimir una' }).click()
  await g.locator('.hoja-imprime').waitFor()
  await g.waitForTimeout(450)
  await foto(g, 'catalogo')

  console.log('Bajar los archivos')
  await g.locator('.bajas summary').click()
  const baja = async (que) => { const [d] = await Promise.all([g.waitForEvent('download', { timeout: 30000 }), g.locator('.bajas').getByRole('button', { name: que, exact: true }).click()]); return { n: d.suggestedFilename(), b: readFileSync(await d.path()) } }
  const f = await baja('Para la impresora')
  const texto = f.b.toString('utf8')
  bien(f.n === 'mod-02-pantalla.gcode' && texto.startsWith('; HEADER_BLOCK_START') && /M6211 A1/.test(texto) && f.b.length > 5e6, `el de la impresora, listo para la USB: ${f.n}, ${(f.b.length / 1e6).toFixed(0)} MB`)
  const s = await baja('STL')
  bien(s.n === 'mod-02-pantalla.stl' && s.b.length === 84 + s.b.readUInt32LE(80) * 50, `el STL, con ${s.b.readUInt32LE(80).toLocaleString('es-MX')} triángulos`)
  const m = await baja('3MF')
  bien(m.n === 'mod-02.3mf' && m.b.subarray(0, 2).toString() === 'PK', 'el 3MF')
  const z = await baja('Todo junto')
  bien(z.n === 'mod-02.zip' && /hoja-de-taller/.test(z.b.toString('latin1')), 'y todo junto, con su hoja de taller')
  await hoja(g).locator('.selector button').nth(1).click()
  const sb = await baja('STL')
  bien(sb.n === 'mod-02-base.stl', 'si escoges la base, baja la base')
  await hoja(g).locator('.selector button').nth(0).click()
  await arranca(g)
  bien(/MOD 02/.test(await viva(g)), 'una del catálogo también sale con dos clics')
  await sale(g)
  await g.goto(`${BASE}/studio/?ejemplo#/gato`)
  await g.getByRole('radio', { name: 'Todas' }).click()
  await g.locator('.modelos .tarjeta', { hasText: 'El hongo de la sala' }).click()
  await hoja(g).getByRole('button', { name: 'Imprimir', exact: true }).click()
  await arranca(g)
  bien(/El hongo/.test(await viva(g)), 'y una de la repisa')

  console.log('Sin conectar la impresora')
  await sale(g)
  await g.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('skullcat-ejemplo')); const B = JSON.parse(localStorage[k]); B.puentes = []; localStorage[k] = JSON.stringify(B) })
  await g.reload()
  await g.locator('#lo-que-sea').waitFor()
  await pega(g, LIGA)
  await hoja(g).waitFor()
  const sin = await hoja(g).innerText()
  await g.waitForTimeout(450)
  await foto(g, 'sin-conectar')
  bien(/Conectar la impresora/.test(sin) && /Bajarla para la USB/.test(sin) && /Ya la puse yo/.test(sin), 'ofrece conectarla, bajar el archivo o apuntar que la pusiste tú')
  await hoja(g).getByRole('button', { name: 'Conectar la impresora' }).click()
  await g.locator('.pasos-p').waitFor()
  await foto(g, 'conectar')
  bien(/Solo LAN/.test(await g.locator('.hoja-a').innerText()), 'y ahí mismo están los tres pasos')

  console.log('En cualquier pantalla')
  for (const w of [320, 390, 768, 1440]) {
    const q = await panel(w, 800, '#/cola')
    await pega(q, LIGA)
    await hoja(q).waitFor()
    await q.locator('.bajas summary').click()
    await q.waitForTimeout(400)
    const cabe = await q.evaluate(() => { const d = document.querySelector('dialog[open]'); return document.documentElement.scrollWidth <= innerWidth && d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll('button')].every((x) => x.getBoundingClientRect().height >= 40) })
    if (w === 320) await foto(q, 'angosto')
    bien(cabe, `a ${w} px nada se sale y todo se puede tocar`)
    await q.context().close()
  }
  bien(!errores.length, `sin errores${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`)
} catch (e) {
  bien(false, e.message.split('\n').slice(0, 3).join(' '))
} finally {
  await b.close()
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
