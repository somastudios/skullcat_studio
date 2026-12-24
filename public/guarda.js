/* La página se queda en el aparato: la segunda vez abre al instante, y también sin internet.
   · Lo que lleva su huella en el nombre (assets/) no cambia nunca: sale directo de aquí.
   · Letras, imágenes y las hojas del cuaderno: sale lo que hay y se revisa por atrás si llegó algo nuevo.
   · La página en sí se le pregunta primero a la red, con un tope. Así lo que se publica se ve luego luego.
     Y la nueva reemplaza a la guardada solo cuando ya bajaron todos los archivos que nombra: si la red se corta a la mitad,
     sin internet sigue abriendo la de antes, completa.
   El panel, el seguimiento de pedidos, los videos y todo lo que no es de este sitio pasan de largo. */
const CAJON = 'skullcat-1'
const CUANTAS = 90 // fotos e imágenes
const TOPE = 1200 // milisegundos: si la red no contesta en eso, sale la guardada
const raiz = new URL('./', self.location).pathname
const SUELTAS = /\/(img|fotos)\//
const DE_HOJA = /\/(assets|fuentes|img|fotos|cuaderno)\//

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('skullcat-') && k !== CAJON) await caches.delete(k)
  await self.clients.claim()
})()))

const saca = (que) => caches.match(que, { cacheName: CAJON, ignoreSearch: true })
async function mete(que, r) {
  if (!r.ok || r.type !== 'basic') return
  const c = await caches.open(CAJON)
  await c.put(que, r)
  if (!SUELTAS.test(que)) return
  const hay = (await c.keys()).filter((k) => SUELTAS.test(k.url))
  for (const k of hay.slice(0, Math.max(0, hay.length - CUANTAS))) await c.delete(k)
}

// ── Una hoja con todo lo suyo ──
const nombra = (texto) => [...texto.matchAll(/(?:assets\/|\.\/)([\w-]+-[\w-]{8}\.(?:js|css))\b/g)].map((m) => new URL(`assets/${m[1]}`, self.location).href)
/** Lo que nombra una hoja y lo que nombran sus archivos. Lo que falte lo baja, y si algo no llega, truena. */
async function completa(texto, c) {
  const van = new Set()
  let faltan = new Set(nombra(texto))
  while (faltan.size) {
    const textos = await Promise.all([...faltan].map(async (u) => {
      van.add(u)
      let r = await c.match(u)
      if (!r) {
        r = await fetch(u)
        if (!r.ok) throw new Error(`No llegó ${u}`)
        await c.put(u, r.clone())
      }
      return u.endsWith('.js') ? r.text() : ''
    }))
    faltan = new Set(textos.flatMap(nombra).filter((u) => !van.has(u)))
  }
  return van
}
async function meteHoja(donde, r) {
  if (!r.ok || r.type !== 'basic') return
  const c = await caches.open(CAJON)
  const texto = await r.clone().text()
  const era = await c.match(donde)
  if (era && (await era.text()) === texto) return
  await completa(texto, c)
  await c.put(donde, r)
  // fuera lo de versiones viejas: se queda solo lo que nombra alguna hoja guardada
  const claves = await c.keys()
  const van = new Set()
  for (const k of claves) if (!DE_HOJA.test(k.url)) for (const u of await completa(await (await c.match(k)).text(), c)) van.add(u)
  for (const k of claves) if (/\/assets\//.test(k.url) && !van.has(k.url)) await c.delete(k)
}

async function fijo(e) {
  const ya = await saca(e.request)
  if (ya) return ya
  const r = await fetch(e.request)
  e.waitUntil(mete(e.request.url, r.clone()))
  return r
}
async function casiFijo(e) {
  const ya = await saca(e.request)
  const nuevo = fetch(e.request).then((r) => (e.waitUntil(mete(e.request.url, r.clone())), r))
  if (!ya) return nuevo
  e.waitUntil(nuevo.catch(() => {}))
  return ya
}
async function hoja(e, donde) {
  // «no-cache» es preguntarle al servidor si cambió: sin eso, el navegador contesta diez minutos con la que ya tenía
  const red = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
  // desde ya se avisa que esto tarda: si la red llega después del tope, el aviso ya no se puede dar
  e.waitUntil(red.then((r) => meteHoja(donde, r.clone())).catch(() => {}))
  const tope = new Promise((_, no) => setTimeout(no, TOPE))
  try {
    return await Promise.race([red, tope])
  } catch {
    return (await saca(donde)) || red
  }
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(raiz)) return
  const ruta = u.pathname.slice(raiz.length)
  // los videos se piden por pedazos: guardados, hay teléfonos que ya no los abren. Y la mesa del final pesa más que todo lo demás junto
  if (/\.mp4$|^cuaderno\/mesa\//.test(ruta)) return
  if (ruta.startsWith('assets/')) e.respondWith(fijo(e))
  else if (/^(fuentes|img|fotos|cuaderno)\//.test(ruta)) e.respondWith(casiFijo(e))
  else if (e.request.mode === 'navigate' && /^(index\.html|letras\/(index\.html)?)?$/.test(ruta)) e.respondWith(hoja(e, u.origin + u.pathname))
})
// La primera visita bajó todo antes de que esto existiera: la página manda la lista de lo que ya tiene
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.guarda)) return
  e.waitUntil((async () => {
    const c = await caches.open(CAJON)
    for (const u of e.data.guarda.slice(0, CUANTAS)) {
      if (!u.startsWith(self.location.origin + raiz) || (await c.match(u))) continue
      await fetch(u, DE_HOJA.test(u) ? {} : { cache: 'no-cache' }).then((r) => (DE_HOJA.test(u) ? mete(u, r) : meteHoja(u, r))).catch(() => {})
    }
    e.source?.postMessage({ guardada: true })
  })())
})
