/* Prender y apagar los avisos en este celular */
import { datos, EJEMPLO } from '../comun/datos/panel.js'

export const puede = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
/** En iPhone los avisos solo existen si el panel está en la pantalla de inicio. */
export const faltaInstalar = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches
const registro = () => navigator.serviceWorker.register(new URL('./avisa.js', location.href.split(/[?#]/)[0]))
const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export async function prendidos() {
  if (EJEMPLO || !puede() || Notification.permission !== 'granted') return false
  const s = await (await registro()).pushManager.getSubscription()
  return !!s && datos.tieneAviso(s.endpoint)
}
export async function prende() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Este navegador no dejó. Revisa los permisos del sitio.')
  if (EJEMPLO) return new Notification('Así te vamos a avisar', { body: 'Cuando caiga un pedido, este celular se entera.', icon: '../img/icono-192.png' }), true
  const r = await registro()
  await navigator.serviceWorker.ready
  const llave = await datos.llaveAvisos()
  let s = await r.pushManager.getSubscription()
  if (s && s.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== llave) s = (await s.unsubscribe(), null)
  s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: de64(llave) })
  await datos.prendeAviso(s.toJSON())
  await datos.pruebaAviso()
  return true
}
export async function apaga() {
  if (EJEMPLO) return
  const s = await (await registro()).pushManager.getSubscription()
  if (s) await Promise.all([datos.apagaAviso(s.endpoint), s.unsubscribe()])
}
