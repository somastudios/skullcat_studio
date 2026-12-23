/* La página se queda en el aparato: la segunda vez abre al instante, y también sin internet.
   · Lo que lleva su huella en el nombre (assets/) no cambia nunca: sale directo de aquí.
   · Letras e imágenes: sale lo que hay y se revisa por atrás si llegó algo nuevo.
   · La página en sí se le pregunta primero a la red, con un tope. Así lo que se publica se ve luego luego.
   El panel, el seguimiento de pedidos, los videos y todo lo que no es de este sitio pasan de largo. */
const CAJON = 'skullcat-1'
const CUANTAS = 90
const raiz = new URL('./', self.location).pathname

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('skullcat-') && k !== CAJON) await caches.delete(k)
  await self.clients.claim()
})()))

async function mete(que, r) {
  if (!r.ok || r.type !== 'basic') return
  const c = await caches.open(CAJON)
  await c.put(que, r)
  const hay = await c.keys()
  for (const k of hay.slice(0, Math.max(0, hay.length - CUANTAS))) await c.delete(k)
}
const saca = (que) => caches.match(que, { cacheName: CAJON, ignoreSearch: true })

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
  const red = fetch(e.request).then((r) => (e.waitUntil(mete(donde, r.clone())), r))
  const tope = new Promise((_, no) => setTimeout(no, 3000))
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
  if (ruta.startsWith('assets/')) e.respondWith(fijo(e))
  else if (/^(fuentes|img|fotos)\//.test(ruta)) e.respondWith(casiFijo(e))
  else if (e.request.mode === 'navigate' && /^(index\.html|letras\/(index\.html)?)?$/.test(ruta)) e.respondWith(hoja(e, u.origin + u.pathname))
})
// La primera visita bajó todo antes de que esto existiera: la página manda la lista de lo que ya tiene
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.guarda)) return
  e.waitUntil((async () => {
    const c = await caches.open(CAJON)
    for (const u of e.data.guarda.slice(0, CUANTAS)) {
      if (!u.startsWith(self.location.origin + raiz) || (await c.match(u))) continue
      await fetch(u).then((r) => mete(u, r)).catch(() => {})
    }
    e.source?.postMessage({ guardada: true })
  })())
})
