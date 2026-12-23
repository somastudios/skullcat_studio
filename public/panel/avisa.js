/* El que recibe los avisos cuando el panel está cerrado */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) => {
  let x = {}
  try { x = e.data.json() } catch {}
  e.waitUntil(self.registration.showNotification(x.titulo || 'Skullcat Studio', { body: x.texto || '', icon: '../img/icono-192.png', badge: '../img/icono-192.png', tag: x.cual, renotify: !!x.cual, vibrate: [90, 60, 90, 60, 200], data: x.liga || '#/hoy' }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const u = new URL('./', self.registration.scope).href + e.notification.data
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const c = l.find((w) => w.url.startsWith(self.registration.scope))
    return c ? c.navigate(u).then((w) => (w || c).focus()) : self.clients.openWindow(u)
  }))
})
