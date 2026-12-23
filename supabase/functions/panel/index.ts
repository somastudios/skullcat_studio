/* Lo del panel que necesita la llave del servidor: la primera entrada, las claves de cobro y meter gente al equipo. */
import { atiende, Aviso, base, lee, NUBE, origen, rpc, servicio } from '../_comun/base.ts'
import { cuenta } from '../_comun/mercadopago.ts'

async function quien(req: Request) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const r = await fetch(NUBE + '/auth/v1/user', { headers: { apikey: servicio().apikey, Authorization: `Bearer ${t}` } })
  const u = r.ok ? await r.json() : null
  const [e] = u?.id ? await lee('equipo', `id=eq.${u.id}&select=id,nombre,rol`) : []
  if (!e) throw new Aviso('Tu sesión ya no sirve, vuelve a entrar.', 401)
  return e as { id: string; nombre: string; rol: string }
}
async function dueno(req: Request) {
  const e = await quien(req)
  if (e.rol !== 'dueno') throw new Aviso('Solo quien administra puede hacer eso.', 403)
  return e
}
async function cuentaNueva(x: any) {
  const correo = String(x.correo || '').trim().toLowerCase()
  const clave = String(x.clave || '')
  const nombre = String(x.nombre || '').trim().slice(0, 60)
  if (!/^\S+@\S+\.\S+$/.test(correo)) throw new Aviso('Revisa el correo.')
  if (clave.length < 10) throw new Aviso('La contraseña lleva 10 letras o más.')
  if (nombre.length < 2) throw new Aviso('Falta el nombre.')
  try {
    const u = await base('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email: correo, password: clave, email_confirm: true }) })
    return { id: u.id as string, nombre }
  } catch (e) {
    if (/already|registered|exists/i.test((e as Error).message)) throw new Aviso('Ese correo ya tiene cuenta.', 409)
    if (/weak|password/i.test((e as Error).message)) throw new Aviso('Esa contraseña es muy fácil de adivinar, usa otra.')
    throw e
  }
}
const borra = (id: string) => base('/auth/v1/admin/users/' + id, { method: 'DELETE' }).catch(() => {})
const FORMA = 'mercadopago' // la única que usa una clave secreta

atiende({
  /** La primera persona. El código solo sirve una vez. */
  async arranca(x, req) {
    await rpc('frena', { p_clave: 'arranca:' + (await origen(req)), p_tope: 6, p_segundos: 3600 })
    const u = await cuentaNueva(x)
    try {
      await rpc('arranca', { p_usuario: u.id, p_nombre: u.nombre, p_codigo: String(x.codigo || '') })
    } catch (e) {
      await borra(u.id)
      throw e
    }
    return { bien: true }
  },
  async invita(x, req) {
    await dueno(req)
    const u = await cuentaNueva(x)
    try {
      await rpc('mete_al_equipo', { p_usuario: u.id, p_nombre: u.nombre, p_rol: x.rol === 'dueno' ? 'dueno' : 'taller' })
    } catch (e) {
      await borra(u.id)
      throw e
    }
    return { bien: true }
  },
  async guarda_clave(x, req) {
    await dueno(req)
    const clave = String(x.clave || '').trim()
    const firma = String(x.firma || '').trim()
    if (clave.length < 12 || /\s/.test(clave)) throw new Aviso('Esa clave no se ve completa.')
    if (!/^(APP_USR|TEST)-/.test(clave)) throw new Aviso('Ese no es el Access Token. Empieza con APP_USR o con TEST.')
    await rpc('guarda_clave', { p_forma: FORMA, p_clave: clave, p_firma: firma || null })
    return { bien: true }
  },
  async prueba_clave(_x, req) {
    await dueno(req)
    const c = await rpc('lee_clave', { p_forma: FORMA })
    if (!c?.clave) throw new Aviso('Primero pon la clave.')
    let dijo: string
    try {
      const u = await cuenta(c.clave)
      const mx = !u.site_id || u.site_id === 'MLM'
      dijo = mx ? `Contestó bien, es la cuenta ${u.nickname || u.id}.${c.firma ? '' : ' Falta la clave de los avisos.'}` : 'Contestó, pero esa cuenta no es de México.'
    } catch (e) {
      dijo = (e as Error).message
    }
    await rpc('apunta_prueba', { p_forma: FORMA, p_dijo: dijo })
    return { dijo }
  },
  async quita_clave(_x, req) {
    await dueno(req)
    await rpc('quita_clave', { p_forma: FORMA })
    return { bien: true }
  },
})
