/* La repisa, pública o privada, volver a tu pedido y el precio de las que dibuja la gente, como lo haría una persona.
   Uso: node pruebas/repisa.mjs [caso]     Necesita el servidor de desarrollo corriendo. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
const solo = process.argv[2]
let mal = 0
const dice = []
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

async function celular([width, height] = [390, 844], antes) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900, reducedMotion: 'reduce' })
  await c.addInitScript(() => localStorage.setItem('sk-sin-apertura', '1'))
  if (antes) await antes(c)
  const p = await c.newPage()
  p.fallas = []
  p.on('pageerror', (e) => p.fallas.push(e.message))
  p.abre = async (ruta = '/?ejemplo') => {
    await p.goto(BASE + ruta)
    await p.waitForFunction(() => window.listo && (location.search.includes('sin3d') || demo.app.cuaderno?.lista) && !document.querySelector('#nota-demo').hidden, null, { timeout: 40000 })
  }
  p.repisa = async () => {
    await p.evaluate(() => document.querySelector('#repisa').scrollIntoView({ behavior: 'instant' }))
    await p.waitForFunction(() => document.querySelector('#repisa.lista'), null, { timeout: 15000 })
  }
  p.dibuja = async () => {
    await p.evaluate(() => demo.irA('tuya', { ya: true }))
    await p.click('#tuya [data-dado]')
    await p.waitForFunction(() => demo.app.dibujada && !demo.app.ocupada, null, { timeout: 40000 })
  }
  return p
}
const lamparas = (p, tabla = '#repisa-queridas') => p.locator(`${tabla} .papelito b`).allTextContents()

const CASOS = {
  async publica(bien) {
    const p = await celular()
    await p.abre()
    await p.dibuja()
    await p.click('#ajusta')
    await p.waitForSelector('html.con-taller', { timeout: 8000 })
    bien((await p.getAttribute('[data-ve=privada]', 'aria-checked')) === 'true' && (await p.textContent('#quien-dice')).includes('Nomás la ves tú'), 'la que dibujas nace privada')
    await p.click('[data-ve=publica]')
    await p.waitForSelector('#publica[open]')
    await p.fill('#p-nombre', 'La pendeja')
    await p.click('#publica .sello')
    await p.waitForFunction(() => document.querySelector('#publica .error').textContent, null, { timeout: 8000 })
    bien((await p.textContent('#publica .error')).includes('no se puede poner'), 'una grosería no llega a la repisa')
    await p.fill('#p-nombre', 'La de mi buró')
    await p.fill('#p-apodo', 'Toro')
    await p.click('#publica .sello')
    await p.waitForFunction(() => demo.app.repisa.tablas.some((t) => t.lugares.some((q) => q.l?.n === 'La de mi buró' && q.ve && q.luz === 1 && q.clara)), null, { timeout: 20000 })
    bien((await lamparas(p, '#repisa-nuevas'))[0] === 'La de mi buró', 'al hacerla pública la página te lleva y la ves prendida, la primera de las nuevas')
    bien((await p.textContent('#a-la-repisa')) === 'Dibujar otra', 'ya no te pide poner la misma')
    await p.locator('#repisa-nuevas .papelito').first().click()
    await p.waitForSelector('#de-repisa[open]')
    bien((await p.textContent('#de-repisa .dice p')).startsWith('Es la tuya') && !(await p.locator('#de-repisa [data-r=reporta]').count()), 'su tarjeta sabe que es tuya')
    await p.click('#de-repisa [data-r=guarda]')
    await p.waitForFunction(() => !document.querySelector('#de-repisa').open && demo.app.repisa.tablas.length && !demo.app.repisa.tablas.some((t) => t.lugares.some((q) => q.l?.n === 'La de mi buró')), null, { timeout: 15000 })
    bien((await p.getAttribute('[data-ve=privada]', 'aria-checked')) === 'true', 'y la vuelves a guardar cuando quieras')
    return p
  },
  async prende(bien) {
    const p = await celular()
    await p.abre('/?ejemplo&sin3d')
    await p.repisa()
    const L = p.locator('#repisa-queridas .lugar:has(.prende)').nth(1)
    const cuenta = async () => parseInt(await L.locator('small').textContent()) || 0
    const antes = await cuenta()
    await L.locator('.prende').click()
    await p.waitForTimeout(700)
    bien((await cuenta()) === antes + 1 && (await L.locator('.prende').getAttribute('aria-pressed')) === 'true', 'al tocar una lámpara se prende y se cuenta')
    await p.abre('/?ejemplo&sin3d')
    await p.repisa()
    const nombre = await p.evaluate(() => { const m = JSON.parse(localStorage['sk-gustos']); return demo.app.repisa.tablas[0].lugares.filter((q) => q.l && q.luz === 1).map((q) => m.includes(q.l.id)) })
    bien(nombre.length === 1 && nombre[0], 'al regresar sigue prendida, y solo esa')
    // con el teclado
    await p.locator('#repisa-queridas .prende[aria-pressed=true]').focus()
    await p.keyboard.press('Enter')
    await p.waitForTimeout(700)
    bien((await p.locator('#repisa-queridas .prende[aria-pressed=true]').count()) === 0, 'con el teclado se apaga')
    const [quieta, gira] = await p.evaluate(async () => {
      const L = () => demo.app.repisa.tablas[0].lugares.filter((q) => q.oscura).map((q) => q.oscura)
      const antes = L()
      dispatchEvent(new Event('resize')) // la barra del navegador que se esconde
      return [antes.length > 0 && L().every((c, i) => c === antes[i]), antes.length]
    })
    bien(quieta, `cuando se esconde la barra del navegador no se vuelve a armar nada (${gira} a la vista)`)
    await p.locator('#repisa-queridas .papelito').nth(1).click()
    await p.waitForSelector('#de-repisa[open]')
    await p.click('#de-repisa [data-r=quiero]')
    await p.waitForSelector('#pedido[open] form')
    bien((await p.locator('.quien').count()) === 0, 'si pides la de otra persona no te pregunta quién la puede ver: eso ya lo decidió quien la dibujó')
    await p.evaluate(() => scrollTo(0, 0))
    bien(await p.waitForFunction(() => !demo.app.repisa.tablas.flatMap((t) => t.lugares).some((q) => q.c.width || q.oscura || q.anima), null, { timeout: 8000 }).then(() => true, () => false), 'fuera de la vista suelta toda su memoria')
    return p
  },
  async vacia(bien) {
    const p = await celular([320, 568])
    await p.abre('/?ejemplo&sin3d')
    await p.evaluate(() => { const k = Object.keys(localStorage).find((k) => k.startsWith('skullcat-ejemplo')); const B = JSON.parse(localStorage[k]); B.disenos = B.disenos.filter((d) => d.del_estudio); localStorage[k] = JSON.stringify(B) })
    await p.abre('/?ejemplo&sin3d')
    const alto = () => p.evaluate(() => Math.round(document.querySelector('#repisa').offsetHeight))
    const antes = await alto()
    await p.repisa()
    const crece = (await alto()) - antes
    bien(Math.abs(crece) < 30, `su lugar ya estaba apartado: al llegar crece ${crece} pixeles`)
    bien((await p.textContent('#repisa-dice')).includes('la primera puede ser la tuya') && (await p.locator('.libre').count()) === 1, 'vacía invita a poner la primera')
    bien(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a 320 pixeles no empuja la página')
    await p.click('.aqui-va')
    await p.waitForTimeout(900)
    bien((await p.evaluate(() => demo.app.aqui)) === 'tuya', 'y te lleva a dibujarla')
    return p
  },
  async regresa(bien) {
    const p = await celular()
    await p.abre()
    await p.dibuja()
    await p.evaluate(() => document.querySelector('#tuya [data-pedir]').click())
    await p.waitForSelector('#pedido[open] form')
    bien(await p.locator('.quien [value=publica]').isChecked(), 'al pedir la que dibujaste escoges quién la ve')
    await p.fill('#f-nombre', 'Persona de prueba')
    await p.fill('#f-telefono', '341 000 1234')
    await p.fill('#f-apodo', 'Toro')
    await p.locator('label.opcion:has([value=efectivo])').click()
    await p.click('#pedido form button[type=submit]')
    await p.waitForSelector('.orden.hecha', { timeout: 10000 })
    const folio = (await p.textContent('.folio')).trim()
    await p.abre()
    await p.waitForFunction(() => !document.querySelector('#abre-caja').hidden, null, { timeout: 12000 })
    bien((await p.getAttribute('#abre-caja', 'aria-label')).includes(folio) && (await p.textContent('#caja-dice')).includes(folio), 'te sales, regresas, y la página te dice cómo va')
    await p.click('#abre-caja')
    await p.waitForSelector('.mis-pedidos a', { timeout: 8000 })
    bien((await p.textContent('.mis-pedidos')).includes(folio), 'en la cajita está tu pedido')
    await p.fill('#b-folio', folio)
    await p.fill('#b-tel', '341 000 9999')
    await p.click('.busca-pedido button')
    await p.waitForFunction(() => document.querySelector('.busca-pedido .error').textContent, null, { timeout: 8000 })
    bien((await p.textContent('.busca-pedido .error')).startsWith('No encontramos'), 'con el WhatsApp de otra persona no lo encuentra')
    await p.fill('#b-folio', folio.replace(/\D+0*/, ''))
    await p.fill('#b-tel', '+52 341 000 1234')
    await p.click('.busca-pedido button')
    await p.waitForSelector('[data-ensena]', { timeout: 15000 })
    bien(p.url().includes('/sigue/'), 'con su folio y su WhatsApp sí, y abre su página')
    await p.click('[data-ensena]')
    await p.waitForFunction(() => document.querySelector('[data-ensena]')?.textContent === 'Hacerla pública', null, { timeout: 8000 })
    bien((await p.textContent('.su-luz')).includes('privada'), 'desde ahí cambia quién la ve')
    return p
  },
  async gato(bien) {
    const p = await celular()
    await p.abre()
    await p.click('#pestanas a[href="#gato"]')
    await p.waitForFunction(() => demo.app.ciudad?.lista?.length >= 5, null, { timeout: 40000 })
    await p.waitForTimeout(2500)
    const foto = (await p.screenshot({ clip: { x: 0, y: 120, width: 390, height: 340 } })).toString('base64')
    const claro = await p.evaluate(async (f) => {
      const im = await createImageBitmap(new Blob([Uint8Array.from(atob(f), (c) => c.charCodeAt(0))], { type: 'image/png' }))
      const c = new OffscreenCanvas(im.width, im.height).getContext('2d')
      c.drawImage(im, 0, 0)
      const d = c.getImageData(0, 0, im.width, im.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (d[i] > 36) n++
      return n / (d.length / 4)
    }, foto)
    bien(claro > 0.2, `tocando su pestaña sin haber bajado nunca, el gato de luces se ve (${Math.round(claro * 100)} % del cuadro)`)
    bien((await p.textContent('#gato-van')).includes('de 729'), 'y dice cuántas luces van')
    // con la repisa ya asomada, el cráneo sigue completo: empieza en el mismo renglón que antes
    const empieza = async () => {
      const f = (await p.screenshot()).toString('base64')
      return p.evaluate(async (f) => {
        const im = await createImageBitmap(new Blob([Uint8Array.from(atob(f), (c) => c.charCodeAt(0))], { type: 'image/png' }))
        const c = new OffscreenCanvas(im.width, im.height).getContext('2d')
        c.drawImage(im, 0, 0)
        const d = c.getImageData(Math.round(im.width * 0.6), 0, 1, im.height).data
        for (let y = 40; y < im.height; y++) if (d[y * 4] > 30) return y
        return -1
      }, f)
    }
    const baja = (f) => p.evaluate((f) => scrollTo({ top: document.querySelector('#repisa').getBoundingClientRect().top + scrollY - innerHeight * f, behavior: 'instant' }), f)
    await baja(0.95)
    await p.waitForFunction(() => document.querySelector('#repisa.lista'), null, { timeout: 15000 })
    await p.waitForTimeout(900)
    const entero = await empieza()
    await baja(0.4)
    await p.waitForTimeout(900)
    const asomada = await empieza()
    bien(entero > 40 && Math.abs(asomada - entero) < 3, `la repisa sube sin borrarle la punta al cráneo (${entero} y ${asomada})`)
    return p
  },
  async pestanas(bien) {
    for (const tam of [[320, 568], [390, 844], [412, 915], [768, 1024], [1440, 900]]) {
      const p = await celular(tam, (c) => c.addInitScript(() => localStorage.setItem('sk-caja', JSON.stringify([{ tipo: 'modelo', modelo: 'mod-01', color: 'rosa', cantidad: 2 }]))))
      await p.abre('/?ejemplo&sin3d')
      const r = await p.evaluate(() => {
        const V = [...document.querySelectorAll('#pestanas > a, #pestanas > button, #numeros > a')].filter((e) => e.getClientRects().length).map((e) => [e.id || e.hash, e.getBoundingClientRect()])
        const choca = V.flatMap(([a, x], i) => V.slice(i + 1).filter(([, y]) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1.5 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1.5).map(([b]) => a + ' con ' + b))
        return { choca, fuera: V.filter(([, c]) => c.left < -1 || c.right > innerWidth + 1).map(([a]) => a), caja: V.some(([a]) => a === 'abre-caja'), n: document.querySelector('#abre-caja text')?.textContent }
      })
      bien(r.caja && r.n === '2' && !r.choca.length && !r.fuera.length, `${tam.join('×')}: con algo en la caja ninguna pestaña tapa a otra${r.choca.length ? ': ' + r.choca : ''}${r.fuera.length ? ', se sale ' + r.fuera : ''}`)
      if (p.fallas.length) bien(false, 'errores: ' + p.fallas)
      await p.context().close()
    }
  },
  async precio(bien) {
    const p = await celular([1280, 800])
    await p.goto(BASE + '/studio/?ejemplo#/lamparas')
    await p.click('.de-la-gente', { timeout: 20000 })
    const campo = p.locator('.tamanos input').first()
    await campo.fill('480')
    await campo.press('Enter')
    await p.waitForSelector('.toast', { timeout: 8000 })
    await p.abre('/?ejemplo&sin3d')
    bien((await p.evaluate(() => demo.app.tienda.tarifas.tamanos[0].centavos)) === 48000, 'el estudio cambia lo que cuestan las dibujadas, y la página ya lo trae')
    await p.goto(BASE + '/studio/?ejemplo#/gato')
    await p.waitForSelector('.modelos button', { timeout: 20000 })
    bien(/En la repisa hay \d+ lámparas/.test(await p.textContent('.tope p')), 'y desde el gato ve lo que la gente puso en la repisa')
    return p
  },
}
const uno = async ([k, f]) => {
  const bien = (si, que) => (dice.push([k, si, que]), si || mal++)
  try {
    const p = await f(bien)
    if (p?.fallas.length) bien(false, 'errores en la página: ' + p.fallas.join(' | '))
    await p?.context().close()
  } catch (e) {
    bien(false, 'tronó: ' + e.message.split('\n')[0])
  }
}
const cola = Object.entries(CASOS).filter(([k]) => !solo || k === solo)
await Promise.all([1, 2, 3].map(async () => { while (cola.length) await uno(cola.shift()) }))
await b.close()
for (const k of Object.keys(CASOS)) {
  const suyos = dice.filter((d) => d[0] === k)
  if (suyos.length) console.log(`\n${k}\n` + suyos.map(([, si, que]) => `  ${si ? '✓' : '✗'} ${que}`).join('\n'))
}
console.log(mal ? `\n${mal} fallaron.` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
