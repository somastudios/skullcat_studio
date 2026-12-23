/* Avisos al celular, sin librerías: el mensaje va cifrado para ese teléfono (RFC 8291) y firmado con la llave del estudio (RFC 8292).
   El servicio que lo entrega (Google, Apple, Mozilla) no puede leerlo. */
import { base, rpc } from './base.ts'

const t = new TextEncoder()
const junta = (...l: Uint8Array[]) => {
  const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0))
  let i = 0
  for (const x of l) (r.set(x, i), (i += x.length))
  return r
}
export const a64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const de64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const EC = { name: 'ECDH', namedCurve: 'P-256' }
const ES = { name: 'ECDSA', namedCurve: 'P-256' }
const saca = async (sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8))

/** Cifra un mensaje para un teléfono. `mio` y `sal` solo se dicen en las pruebas. */
export async function cifra(texto: string, llave: string, secreto: string, mio?: CryptoKeyPair, sal = crypto.getRandomValues(new Uint8Array(16))) {
  const suya = de64(llave)
  mio ||= (await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', mio.publicKey))
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, EC, false, []) }, mio.privateKey, 256))
  const ikm = await saca(de64(secreto), comun, junta(t.encode('WebPush: info\0'), suya, mia), 32)
  const k = await crypto.subtle.importKey('raw', await saca(sal, ikm, t.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await saca(sal, ikm, t.encode('Content-Encoding: nonce\0'), 12)
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, junta(t.encode(texto), new Uint8Array([2]))))
  return junta(sal, new Uint8Array([0, 0, 16, 0, mia.length]), mia, c)
}
/** La firma del estudio para ese servicio. Dura doce horas. */
export async function firma(liga: string, publica: string, privada: string) {
  const p = a64(t.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + a64(t.encode(JSON.stringify({ aud: new URL(liga).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://github.com/somastudios/skullcat_studio' })))
  const x = de64(publica)
  const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: a64(x.slice(1, 33)), y: a64(x.slice(33, 65)), d: privada }, ES, false, ['sign'])
  return `vapid t=${p}.${a64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, t.encode(p)))}, k=${publica}`
}
/** La llave pública del estudio. La primera vez se hace. */
export async function llavePublica() {
  const a = await rpc('lee_avisos')
  if (a.publica) return a.publica as string
  const k = (await crypto.subtle.generateKey(ES, true, ['sign', 'verify'])) as CryptoKeyPair
  return (await rpc('guarda_firma_avisos', { p_publica: a64(await crypto.subtle.exportKey('raw', k.publicKey)), p_privada: ((await crypto.subtle.exportKey('jwk', k.privateKey)) as JsonWebKey).d })) as string
}
/** Le avisa a todo el equipo, o a una sola persona. Nunca detiene lo demás: si no se puede, se queda en el registro. */
export async function avisa(x: { titulo: string; texto: string; liga?: string; cual?: string }, solo?: string) {
  try {
    const a = await rpc('lee_avisos', solo ? { p_solo: solo } : {})
    if (!a.publica) return 0
    const r = await Promise.allSettled(a.celulares.map(async (c: { id: number; liga: string; llave: string; secreto: string }) => {
      const q = await fetch(c.liga, {
        method: 'POST', body: await cifra(JSON.stringify(x), c.llave, c.secreto), signal: AbortSignal.timeout(8000),
        headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await firma(c.liga, a.publica, a.privada) },
      })
      if (q.status === 404 || q.status === 410) await base(`/rest/v1/celulares?id=eq.${c.id}`, { method: 'DELETE' }) // ese teléfono ya no los quiere
      if (!q.ok) throw new Error(`${new URL(c.liga).host} ${q.status}`)
    }))
    for (const q of r) if (q.status === 'rejected') console.error('aviso al celular', q.reason?.message)
    return r.filter((q) => q.status === 'fulfilled').length
  } catch (e) {
    console.error('aviso al celular', (e as Error).message)
    return 0
  }
}
/** Lo deja mandándose sin hacer esperar a quien está pidiendo. */
export const despues = (p: Promise<unknown>) => {
  const r = (globalThis as any).EdgeRuntime
  return r?.waitUntil ? void r.waitUntil(p) : p
}
export const pesos = (c: number) => '$' + (c / 100).toLocaleString('es-MX', { minimumFractionDigits: c % 100 ? 2 : 0 })
