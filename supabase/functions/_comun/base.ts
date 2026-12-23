/* Lo que comparten las funciones: hablar con la base, contestar y decir los errores.
   La llave de servicio solo existe aquí adentro. */
const env = (k: string) => Deno.env.get(k) ?? ''
export const NUBE = env('SUPABASE_URL')
const secreta = () => {
  try {
    return Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'))[0] as string
  } catch {
    return ''
  }
}
const LLAVE = env('SUPABASE_SERVICE_ROLE_KEY') || secreta()
// las llaves nuevas (sb_secret_…) van solo en apikey; las de antes también son un token
export const servicio = (): Record<string, string> => ({ apikey: LLAVE, ...(LLAVE.startsWith('eyJ') ? { Authorization: `Bearer ${LLAVE}` } : {}), 'Content-Type': 'application/json' })

/** Un error escrito para la persona que está del otro lado. */
export class Aviso extends Error {
  estado: number
  constructor(texto: string, estado = 422) {
    super(texto)
    this.estado = estado
  }
}

export async function base(ruta: string, op: RequestInit = {}) {
  const r = await fetch(NUBE + ruta, { ...op, headers: { ...servicio(), ...(op.headers as Record<string, string>) } })
  const d = await r.json().catch(() => null)
  if (r.ok) return d
  const m = /^P0(4\d\d)$/.exec(d?.code || '')
  if (m) throw new Aviso(d.message, +m[1])
  throw new Error(`${ruta.split('?')[0]}: ${r.status} ${d?.code || ''} ${d?.message || d?.msg || d?.error || ''}`)
}
export const rpc = (f: string, a: unknown = {}) => base('/rest/v1/rpc/' + f, { method: 'POST', body: JSON.stringify(a) })
export const lee = (tabla: string, q: string) => base(`/rest/v1/${tabla}?${q}`)
export async function ajustes(...claves: string[]) {
  const l = await lee('ajustes', `clave=in.(${claves.join(',')})&select=clave,valor`)
  return Object.fromEntries(l.map((x: { clave: string; valor: unknown }) => [x.clave, x.valor]))
}

/** Quién llama, revuelto: alcanza para contar intentos y no para saber de quién es. */
export async function origen(req: Request) {
  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || 'sin-ip').split(',')[0].trim()
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)))
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 20)
}

const ABRE = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-puente', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' }
export const contesta = (d: unknown, estado = 200) => new Response(JSON.stringify(d ?? null), { status: estado, headers: { ...ABRE, 'Content-Type': 'application/json' } })

/** Atiende una función: cada acción es una llave. Lo que no estaba escrito para nadie se queda en el registro. */
export function atiende(acciones: Record<string, (x: any, req: Request) => Promise<unknown>>, tope = 60000) {
  Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: ABRE })
    try {
      if (req.method !== 'POST') throw new Aviso('Aquí solo se manda', 405)
      const t = await req.text()
      if (t.length > tope) throw new Aviso('Eso es demasiado', 413)
      let x: any
      try {
        x = JSON.parse(t || '{}')
      } catch {
        throw new Aviso('No se entendió lo que mandaste', 400)
      }
      const f = Object.hasOwn(acciones, x?.accion) ? acciones[x.accion] : null
      if (!f) throw new Aviso('Eso no existe', 404)
      return contesta(await f(x, req))
    } catch (e) {
      if (e instanceof Aviso) return contesta({ error: e.message, para_ti: true }, e.estado)
      console.error((e as Error).message)
      return contesta({ error: 'Algo falló de nuestro lado' }, 500)
    }
  })
}
