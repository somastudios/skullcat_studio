/* El panel contra Supabase. Las reglas viven en la base: aquí solo se pregunta y se pide. */
import { createClient } from '@supabase/supabase-js'
import * as L from '../../../motor/index.js'
import { NUBE } from '../config.js'

const sb = createClient(NUBE.url, NUBE.llave)
const MENSAJE = { 42501: 'Tu cuenta no puede hacer eso.', 23505: 'Eso ya existe.', 23514: 'Hay un dato que no cuadra, revísalo.' }
const traduce = (e) => new Error(/^P04/.test(e.code || '') || e.para_ti ? e.message : MENSAJE[e.code] || (/fetch|network/i.test(e.message || '') ? 'No hay conexión, inténtalo de nuevo.' : 'Algo falló, inténtalo de nuevo.'))
const q = async (p) => {
  const { data, error } = await p
  if (error) throw traduce(error)
  return data
}
const rpc = (f, a) => q(sb.rpc(f, a))
async function servidor(accion, a = {}) {
  const { data, error } = await sb.functions.invoke('panel', { body: { accion, ...a } })
  if (error) {
    const d = await error.context?.json?.().catch(() => null)
    throw traduce(d ? { ...d, message: d.message || d.error, para_ti: true } : error)
  }
  return data
}

export const panel = {
  oye(f) {
    let t
    const c = sb.channel('panel')
    for (const table of ['pedidos', 'piezas', 'pagos', 'disenos', 'ordenes']) c.on('postgres_changes', { event: '*', schema: 'public', table }, (m) => {
      clearTimeout(t)
      t = setTimeout(() => f(m), 350)
    })
    // al reconectar se vuelve a pedir todo: el aviso en vivo se puede perder, la base no
    c.subscribe((s) => s === 'SUBSCRIBED' && f())
    return () => sb.removeChannel(c)
  },
  async sesion() {
    const { data: { session } } = await sb.auth.getSession()
    if (!session) return null
    const yo = await q(sb.from('equipo').select('id,nombre,rol').eq('id', session.user.id).maybeSingle())
    return yo || { fuera: true, correo: session.user.email }
  },
  async entra(correo, clave) {
    const { error } = await sb.auth.signInWithPassword({ email: correo.trim().toLowerCase(), password: clave })
    if (error) throw new Error(error.status === 400 ? 'Ese correo y esa contraseña no van juntos.' : traduce(error).message)
    return this.sesion()
  },
  sal: () => sb.auth.signOut(),
  async arranca(x) {
    await servidor('arranca', x)
    return this.entra(x.correo, x.clave)
  },
  async carga() {
    await rpc('pone_al_dia').catch(() => {})
    const hace = new Date(Date.now() - 400 * 864e5).toISOString()
    const [yo, ajustes, colores, rollos, movimientos, modelos, cobros, pedidos, clientes, disenos, gastos, equipo, puentes, ordenes, mensajes, ligas, sueltas] = await Promise.all([
      this.sesion(),
      q(sb.from('ajustes').select('clave,valor')),
      q(sb.from('colores').select('*').order('numero')),
      q(sb.from('rollos').select('*').order('id')),
      q(sb.from('rollo_movimientos').select('*').order('id', { ascending: false }).limit(200)),
      q(sb.from('modelos').select('*').order('orden')),
      q(sb.from('cobros').select('forma,activo,modo,publico,clave_termina,clave_desde,probada_en,prueba_dijo')),
      q(sb.from('pedidos').select('*,cliente:clientes(*),partidas(*,piezas(*)),pagos(*),historial(*),mensajes(*)').gte('creado_en', hace).order('id', { ascending: false }).limit(1000)),
      q(sb.from('clientes').select('*').order('id', { ascending: false }).limit(2000)),
      q(sb.from('disenos').select('*').order('creado_en', { ascending: false }).limit(1000)),
      q(sb.from('gastos').select('*').order('fecha', { ascending: false }).limit(1000)),
      q(sb.from('equipo').select('*')),
      q(sb.from('puentes').select('id,nombre,visto_en,estado,activo').eq('activo', true)),
      q(sb.from('ordenes').select('*').in('estado', ['pedida', 'tomada', 'imprimiendo', 'error']).order('id', { ascending: false }).limit(20)),
      q(sb.from('mensajes').select('*').is('pedido_id', null).limit(500)),
      q(sb.from('ligas').select('*').order('creada_en')),
      q(sb.from('piezas').select('*').is('partida_id', null).in('estado', ['en_cola', 'imprimiendo']).order('id')),
    ])
    for (const p of pedidos) {
      p.partidas.sort((a, b) => a.id - b.id)
      p.historial.sort((a, b) => a.id - b.id)
      for (const x of p.partidas) {
        x.piezas.sort((a, b) => a.id - b.id)
        x.gramos = +x.gramos
        for (const z of x.piezas) z.gramos = +z.gramos
      }
    }
    for (const z of sueltas) z.gramos = +z.gramos
    for (const r of rollos) (r.quedan = +r.quedan), (r.gramos = +r.gramos)
    return { yo, ajustes: Object.fromEntries(ajustes.map((a) => [a.clave, a.valor])), colores, rollos, movimientos, modelos, cobros, pedidos, clientes, disenos, gastos, equipo, puentes, ordenes, mensajes, ligas, sueltas }
  },
  pasaA: (id, estado, motivo) => rpc('pasa_a', { p_pedido: id, p_estado: estado, p_motivo: motivo || null }),
  empieza: (id, rollo) => rpc('empieza_pieza', { p_pieza: id, p_rollo: rollo || null }),
  termina: (id) => rpc('termina_pieza', { p_pieza: id }),
  falla: (id, gramos, nota) => rpc('falla_pieza', { p_pieza: id, p_gramos: gramos, p_nota: nota || '' }),
  cobra: (id, centavos, forma, nota) => rpc('cobra', { p_pedido: id, p_centavos: centavos, p_forma: forma, p_nota: nota || '' }),
  /** Si se pagó con Mercado Pago, el dinero regresa solo. Lo demás se apunta. */
  async devuelve(p, centavos, nota) {
    const g = p.pagos.find((x) => x.forma === 'mercadopago' && x.estado === 'aprobado' && x.centavos >= centavos)
    return g ? servidor('devuelve', { pago: g.id, centavos }) : rpc('devuelve', { p_pedido: p.id, p_centavos: centavos, p_nota: nota })
  },
  llaveAvisos: async () => (await servidor('llave_avisos')).llave,
  async prendeAviso({ endpoint, keys }) {
    await q(sb.from('celulares').delete().eq('liga', endpoint))
    return q(sb.from('celulares').insert({ liga: endpoint, llave: keys.p256dh, secreto: keys.auth }))
  },
  apagaAviso: (liga) => q(sb.from('celulares').delete().eq('liga', liga)),
  tieneAviso: async (liga) => (await q(sb.from('celulares').select('id').eq('liga', liga))).length > 0,
  pruebaAviso: () => servidor('prueba_aviso'),
  revisaComprobante: (id, si, nota) => rpc('revisa_comprobante', { p_pago: id, p_si: si, p_nota: nota || '' }),
  async comprobanteUrl(ruta) {
    if (!ruta) return null
    return (await q(sb.storage.from('comprobantes').createSignedUrl(ruta.replace(/^comprobantes\//, ''), 600))).signedUrl
  },
  anotaPedido: (id, x) => q(sb.from('pedidos').update(x).eq('id', id)),
  pedidoAMano: (x) => rpc('pedido_a_mano', { p: x }),
  mensaje: (x) => q(sb.from('mensajes').insert(x)),
  traeClientes: (l) => rpc('trae_clientes', { p: l }),
  cliente: (id, x) => q(sb.from('clientes').update(x).eq('id', id)),
  ajusta: (clave, valor) => q(sb.from('ajustes').upsert({ clave, valor, publico: ['negocio', 'tarifas', 'envio', 'tiempos', 'capacidad', 'gato', 'textos'].includes(clave) })),
  modelo: ({ nuevo, ...x }) => q(nuevo ? sb.from('modelos').insert(x) : sb.from('modelos').update(x).eq('id', x.id)),
  async sube(archivo) {
    const ruta = `${crypto.randomUUID()}.${(archivo.name.split('.').pop() || 'bin').toLowerCase()}`
    await q(sb.storage.from('modelos').upload(ruta, archivo, { contentType: archivo.type || 'application/octet-stream' }))
    return sb.storage.from('modelos').getPublicUrl(ruta).data.publicUrl
  },
  color: (x) => q(sb.from('colores').upsert(x)),
  async rollo(x) {
    if (x.ranura) await q(sb.from('rollos').update({ ranura: null }).eq('ranura', x.ranura).neq('id', x.id || 0))
    const { id, quedan, gramos, ...resto } = x
    return id ? q(sb.from('rollos').update(resto).eq('id', id)) : q(sb.from('rollos').insert({ ...resto, gramos, quedan: quedan ?? gramos }))
  },
  ajustaRollo: (id, quedan, nota) => rpc('ajusta_rollo', { p_rollo: id, p_quedan: quedan, p_nota: nota || '' }),
  afluencia: (desde) => rpc('afluencia', { p_desde: desde }),
  liga: (x) => q(sb.from('ligas').insert(x)),
  quitaLiga: (clave) => q(sb.from('ligas').delete().eq('clave', clave)),
  respaldo: () => rpc('respaldo'),
  gasto: (x) => q(sb.from('gastos').insert(x)),
  quitaGasto: (id) => q(sb.from('gastos').delete().eq('id', id)),
  modera: (id, x) => q(sb.from('disenos').update(x).eq('id', id)),
  publicaDelEstudio: (x) => rpc('publica_del_estudio', { p: x }),
  cobro: (forma, x) => q(sb.from('cobros').update(x).eq('forma', forma)),
  guardaClave: (forma, clave, firma) => servidor('guarda_clave', { forma, clave, firma }),
  pruebaClave: (forma) => servidor('prueba_clave', { forma }),
  quitaClave: (forma) => servidor('quita_clave', { forma }),
  imprime: (id, rollo) => rpc('manda_imprimir', { p_pieza: id, p_rollo: rollo, p_cama_limpia: true }),
  /** El segundo de los dos clics. Lo que recibe está en la migración 20261225000002. */
  imprimeYa: (x) => rpc('imprime_ya', { p: x }),
  quitaSuelta: (id) => rpc('quita_suelta', { p_pieza: id }),
  ordena: (id, tipo) => rpc('ordena', { p_pieza: id, p_tipo: tipo }),
  creaPuente: (nombre) => rpc('crea_puente', { p_nombre: nombre || '' }),
  invita: (x) => servidor('invita', x),
  sacaDelEquipo: (id) => q(sb.from('equipo').delete().eq('id', id)),
  calcula: (d) => L.planea(d),
}
