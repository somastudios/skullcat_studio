/* El modo de ejemplo: el negocio completo adentro de este navegador
   Sirve para enseñarlo: pides una lámpara en la página y te cae en el panel, con las mismas reglas que la base.
   Los clientes y pedidos que trae son inventados y así se dicen. Nada sale de aquí. */
import { LLAVE_EJEMPLO } from '../config.js'
import { NO_EN_LA_REPISA, reparo } from '../palabras.js'
import * as L from '../../../motor/index.js'
import { AJUSTES, COBROS, DEL_ESTUDIO } from './de-fabrica.js'
import { ABIERTOS, inicioSemana, pagado, piezasDe, puede } from '../reglas.js'
import { ligaSigue } from '../ligas.js'

const LLAVE = LLAVE_EJEMPLO
const uuid = () => crypto.randomUUID?.() || Math.random().toString(16).slice(2).padEnd(32, '0')
const ahora = () => new Date().toISOString()
const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)))
class Fallo extends Error {}
const no = (t) => {
  throw new Fallo(t)
}

let B = null
let enMemoria = null
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(LLAVE)
const oyentes = new Set()
canal && (canal.onmessage = () => {
  B = null
  oyentes.forEach((f) => f())
})
globalThis.addEventListener?.('storage', (e) => {
  if (e.key !== LLAVE) return
  B = null
  oyentes.forEach((f) => f())
})
function abre() {
  if (B) return B
  try {
    B = JSON.parse(localStorage.getItem(LLAVE))
  } catch {}
  B ||= enMemoria
  if (!B?.pedidos) {
    B = siembra()
    guarda(false)
  }
  return B
}
function guarda(avisa = true) {
  enMemoria = B
  try {
    localStorage.setItem(LLAVE, JSON.stringify(B))
  } catch {}
  if (!avisa) return
  canal?.postMessage(1)
  oyentes.forEach((f) => f())
}
export const oye = (f) => (oyentes.add(f), () => oyentes.delete(f))

// ── Cómo se calcula una lámpara, igual que en el servidor ──
export const calcula = (d) => L.partida(d, B?.ajustes?.costos)

let n = 0
const id = () => (B.ultimo = (B.ultimo || 100) + 1)
function creaPedido(x, { cuando = ahora() } = {}) {
  const ya = B.pedidos.find((p) => p.llave === x.llave)
  if (ya) return ya
  const tel = String(x.cliente.telefono).replace(/\D/g, '').slice(-10)
  if (tel.length !== 10) no('El teléfono debe tener 10 dígitos')
  if (x.forma === 'efectivo' && x.entrega === 'envio') no('En efectivo solo si pasas por ella')
  let c = B.clientes.find((q) => q.telefono === tel)
  if (!c) B.clientes.push((c = { id: id(), nombre: x.cliente.nombre.trim(), telefono: tel, correo: x.cliente.correo || null, avisos: !!x.cliente.avisos, nota: '', creado_en: cuando, ejemplo: x.ejemplo }))
  const partidas = x.partidas.map((q) => {
    if (q.tipo === 'modelo') {
      const m = B.modelos.find((k) => k.id === q.modelo_id && k.activo) || no('Esa lámpara ya no está a la venta')
      const color = q.color || q.colores?.[0]
      let estante = false
      if (m.existencias !== null) {
        if (m.existencias < q.cantidad) no(m.existencias ? `De la ${m.nombre} quedan ${m.existencias}` : `Se acabó la ${m.nombre}`)
        m.existencias -= q.cantidad
        estante = true
      }
      const d = m.diseno && L.sanea({ ...m.diseno, colores: [color] })
      const k = d ? calcula(d) : { gramos: m.gramos || 0, minutos: m.minutos || 0, costo: 0, piezas: [{ nombre: 'Pantalla', colores: [color], gramos: m.gramos || 0, minutos: m.minutos || 0, capas: 0 }] }
      return hazPartida({ tipo: 'modelo', modelo_id: m.id, nombre: m.nombre, codigo: d ? L.codifica(d) : null, diseno: d, colores: [color], cantidad: q.cantidad, precio_centavos: m.centavos, de_existencia: estante }, k, estante, cuando)
    }
    const d = L.descifra(q.codigo) || no('Esa lámpara no se pudo calcular')
    if (q.publica === true && feo(q.codigo)) no(NO_EN_LA_REPISA)
    return hazPartida({ tipo: 'medida', publica: q.publica === true, modelo_id: null, diseno_id: q.diseno_id || null, nombre: (q.nombre || '').trim().slice(0, 24) || 'Sin nombre', codigo: q.codigo, diseno: d, colores: d.colores, cantidad: q.cantidad, precio_centavos: L.precio(d, B.ajustes.tarifas).centavos, de_existencia: false }, calcula(d), false, cuando)
  })
  const sub = partidas.reduce((s, q) => s + q.precio_centavos * q.cantidad, 0)
  const e = B.ajustes.envio
  const envio = x.entrega === 'envio' && sub < e.gratis_desde ? e.centavos : 0
  const num = (B.folio = (B.folio || 0) + 1)
  const descuento = x.origen && x.origen !== 'pagina' ? Math.min(sub, x.descuento || 0) : 0
  const p = {
    id: num, folio: 'SK-' + String(num).padStart(4, '0'), llave: x.llave || uuid(), token: uuid(), cliente_id: c.id, estado: 'nuevo', origen: x.origen || 'pagina', llego: x.origen && x.origen !== 'pagina' ? null : puerta(x.llego), entrega: x.entrega, direccion: x.direccion || null, forma: x.forma,
    subtotal_centavos: sub, envio_centavos: envio, descuento_centavos: descuento, total_centavos: sub + envio - descuento, regalo: x.regalo || null, apodo: (x.apodo || '').trim().slice(0, 20), nota: x.nota || '', nota_taller: '', prometido: new Date(new Date(cuando).getTime() + 14 * 864e5).toISOString().slice(0, 10),
    paqueteria: null, guia: null, motivo_cancelacion: null, creado_en: cuando, cambiado_en: cuando, pagado_en: null, listo_en: null, entregado_en: null, cancelado_en: null,
    partidas, pagos: [], historial: [{ id: id(), que: 'nuevo', detalle: '', creado_en: cuando }], mensajes: [], ejemplo: x.ejemplo,
  }
  B.pedidos.unshift(p)
  return p
}
function hazPartida(q, k, estante, cuando) {
  const p = { id: id(), diseno_id: null, ...q, costo_centavos: k.costo, gramos: k.gramos, minutos: k.minutos, piezas: [] }
  if (!estante) for (let i = 0; i < q.cantidad; i++) for (const z of k.piezas) p.piezas.push({ id: id(), partida_id: p.id, ...z, nombre: z.nombre + (q.cantidad > 1 ? ` (${i + 1} de ${q.cantidad})` : ''), capa: 0, estado: 'en_cola', intento: 1, rollo_id: null, nota: '', empezo_en: null, termino_en: null, creado_en: cuando })
  return p
}
function cambia(p, estado, detalle = '') {
  if (!puede(p.estado, estado)) no(`Un pedido en "${p.estado}" no puede pasar a "${estado}"`)
  p.estado = estado
  p.cambiado_en = ahora()
  if (estado === 'pagado') p.pagado_en ||= ahora()
  if (estado === 'listo') p.listo_en = ahora()
  if (estado === 'entregado') p.entregado_en = ahora()
  if (estado === 'cancelado') p.cancelado_en = ahora()
  p.historial.push({ id: id(), que: estado, detalle, creado_en: ahora() })
  luces(p)
}
const siguienteLuz = () => {
  const hay = new Set(B.disenos.map((d) => d.puesto))
  let n = 1
  while (hay.has(n)) n++
  return n
}
/** La lámpara que alguien se llevó prende su luz en el gato cuando ya se pagó, y si se cancela la suelta. Lo mismo que hace la base. */
function luces(p) {
  if (p.estado === 'cancelado') return p.partidas.forEach((q) => { const d = B.disenos.find((x) => x.id === q.luz_id); if (d) (d.puesto = null), (q.luz_id = null) })
  if (!p.pagado_en && p.estado !== 'entregado') return
  for (const q of p.partidas) prendePartida(q, p.apodo)
}
/** Si esa lámpara ya estaba en la repisa, se prende esa misma: en el gato no hay dos iguales. */
function prendePartida(q, apodo) {
  if (q.tipo !== 'medida' || q.luz_id) return
  let d = B.disenos.find((x) => x.codigo === q.codigo && x.publico && x.visible && !x.del_estudio)
  if (d?.puesto || (!d && !q.publica)) return
  if (!d) B.disenos.push((d = { ...nuevoDiseno({ codigo: q.codigo, nombre: q.nombre, autor: apodo, padre: q.diseno_id }), partida_id: q.id }))
  d.puesto = siguienteLuz()
  q.luz_id = d.id
}
/** La que alguien escogió de la repisa no es suya: ni la esconde ni la vuelve a enseñar. */
const esDeOtro = (q) => B.disenos.some((d) => d.id === q.diseno_id && d.codigo === q.codigo)
const nuevoDiseno = (x) => ({ id: uuid(), llave: uuid(), codigo: x.codigo, nombre: (x.nombre || '').slice(0, 24), autor: (x.autor || '').slice(0, 20), dedicatoria: (x.dedicatoria || '').slice(0, 140), padre: x.padre || null, puesto: null, publico: true, del_estudio: false, visible: true, revisado: false, gustos: 0, reportes: 0, creado_en: ahora() })
function revisaPagado(p) {
  if (p.estado === 'nuevo' && pagado(p) >= Math.ceil((p.total_centavos * (B.ajustes.cobro.anticipo_pct ?? 100)) / 100)) cambia(p, 'pagado')
}
const paraQuienPide = (p) => ({ id: p.id, folio: p.folio, token: p.token, total: p.total_centavos, forma: p.forma, estado: p.estado, banco: p.forma === 'transferencia' ? B.cobros.find((c) => c.forma === 'transferencia').publico : null })
const lento = (x) => new Promise((r) => setTimeout(() => r(copia(x)), 160))

// ═══ Lo que usa la página ═══
export const pagina = {
  async tienda() {
    abre()
    const cap = B.ajustes.capacidad.por_semana
    const desde = inicioSemana()
    const llevan = B.pedidos.filter((p) => new Date(p.creado_en) >= desde && p.estado !== 'cancelado').flatMap((p) => p.partidas).filter((q) => !q.de_existencia).reduce((s, q) => s + q.cantidad, 0)
    return lento({
      demo: true,
      negocio: B.ajustes.negocio, tarifas: B.ajustes.tarifas, envio: B.ajustes.envio, tiempos: B.ajustes.tiempos, textos: B.ajustes.textos,
      gato: { credito_pct: B.ajustes.gato.credito_pct, van: B.disenos.filter((d) => d.visible && d.publico && d.puesto).length },
      semana: cap ? { tope: cap, quedan: Math.max(0, cap - llevan) } : null,
      cobros: B.cobros.filter((c) => c.activo).map((c) => ({ forma: c.forma, modo: c.modo, dice: c.publico.dice })),
      colores: B.colores,
      modelos: B.modelos.filter((m) => m.activo).sort((a, b) => a.orden - b.orden).map(({ id, nombre, dice, codigo, centavos, colores, existencias, fotos }) => ({ id, nombre, dice, codigo, centavos, colores, existencias, fotos })),
    })
  },
  async gato() {
    abre()
    return lento(B.disenos.filter((d) => d.visible && d.publico && d.puesto).sort((a, b) => a.puesto - b.puesto).map((d) => ({ id: d.id, p: d.puesto, n: d.nombre, a: d.autor, c: d.codigo, g: d.gustos, e: d.del_estudio })))
  },
  async lampara(i) {
    abre()
    const d = B.disenos.find((x) => x.id === i && x.visible && x.publico)
    if (!d) return null
    const p = B.disenos.find((x) => x.id === d.padre)
    return lento({ id: d.id, puesto: d.puesto, nombre: d.nombre, autor: d.autor, dedicatoria: d.dedicatoria, codigo: d.codigo, gustos: d.gustos, estudio: d.del_estudio, creado_en: d.creado_en, padre: p ? { id: p.id, nombre: p.nombre, autor: p.autor } : null, hijas: B.disenos.filter((x) => x.padre === d.id).length })
  },
  async gusta(i, v) {
    abre()
    const d = B.disenos.find((x) => x.id === i)
    const k = `${i}|${v}`
    const ya = B.gustos.includes(k)
    B.gustos = ya ? B.gustos.filter((x) => x !== k) : [...B.gustos, k]
    d.gustos = Math.max(0, d.gustos + (ya ? -1 : 1))
    guarda()
    return { gustos: d.gustos, puesto: !ya }
  },
  async reporta(i) {
    abre()
    const d = B.disenos.find((x) => x.id === i)
    if (d) d.reportes++
    guarda()
  },
  async publica(x) {
    for (const t of [x.nombre, x.autor, x.dedicatoria]) if (reparo(t)) no(reparo(t))
    abre()
    if (!L.descifra(x.codigo)) no('Esa lámpara no se pudo leer')
    if (feo(x.codigo)) no(NO_EN_LA_REPISA)
    const d = nuevoDiseno(x)
    B.disenos.push(d)
    guarda()
    return lento({ id: d.id, puesto: null, llave: d.llave })
  },
  async esconde(i, llave) {
    abre()
    const d = B.disenos.find((x) => x.id === i && x.llave === llave) || no('Esa lámpara no se puede guardar desde aquí')
    if (d.puesto) no('Esa ya prendió su luz en el Skullcat, se guarda desde la página de su pedido')
    d.publico = false
    guarda()
  },
  async repisa(orden = 'gustos', salta = 0, limite = 24) {
    abre()
    const l = B.disenos.filter((d) => d.visible && d.publico && !d.del_estudio).sort((a, b) => (orden === 'nuevas' ? 0 : b.gustos - a.gustos) || new Date(b.creado_en) - new Date(a.creado_en))
    return lento({ hay: l.length, lamparas: l.slice(salta, salta + limite).map((d) => ({ id: d.id, n: d.nombre, a: d.autor, c: d.codigo, g: d.gustos, p: d.puesto })) })
  },
  async ensena(token, partida, si, llave = null) {
    abre()
    const p = B.pedidos.find((q) => q.token === token)
    const q = p?.partidas.find((x) => x.id === partida && x.tipo === 'medida') || no('Esa lámpara no es de este pedido')
    if (esDeOtro(q)) no('Esa lámpara la dibujó otra persona')
    if (si && feo(q.codigo)) no(NO_EN_LA_REPISA)
    q.publica = si
    const suyas = B.disenos.filter((x) => x.codigo === q.codigo && !x.del_estudio && (x.partida_id === q.id || (llave && x.llave === llave)))
    if (si) {
      for (const d of suyas) d.publico = true // la misma de antes, con los gustos que ya tenía
      luces(p)
    } else for (const d of suyas) {
      Object.assign(d, { puesto: null, publico: false })
      for (const o of B.pedidos.flatMap((z) => z.partidas)) if (o.luz_id === d.id) o.luz_id = null
    }
    guarda()
    return lento(null)
  },
  async busca(folio, telefono) {
    abre()
    const f = String(folio).toUpperCase().replace(/\s/g, '')
    const n = /^\d{1,6}$/.test(f) ? 'SK-' + f.padStart(4, '0') : f
    const tel = String(telefono).replace(/\D/g, '').slice(-10)
    return lento(B.pedidos.find((p) => p.folio === n && B.clientes.find((k) => k.id === p.cliente_id)?.telefono === tel)?.token || null)
  },
  async pide(x) {
    abre()
    const p = creaPedido({ ...x, origen: 'pagina' })
    guarda()
    const r = paraQuienPide(p)
    if (p.forma === 'mercadopago') r.cobro = { url: ligaSigue(p.token, { mas: '&pago=prueba&ejemplo' }) }
    return lento(r)
  },
  async paga(token) {
    return { url: new URL(`?t=${token}&pago=prueba&ejemplo`, location.href.split(/[?#]/)[0]).href }
  },
  /** El cobro de mentiras: hace lo mismo que el aviso firmado del proveedor. */
  async pagoDePrueba(token, si) {
    abre()
    const p = B.pedidos.find((q) => q.token === token)
    if (!p) return
    p.pagos.push({ id: id(), forma: 'mercadopago', estado: si ? 'aprobado' : 'rechazado', centavos: p.total_centavos, modo: 'prueba', nota: '', creado_en: ahora(), aprobado_en: si ? ahora() : null })
    revisaPagado(p)
    guarda()
  },
  async sigue(token) {
    abre()
    const p = B.pedidos.find((q) => q.token === token)
    if (!p) return null
    const c = B.clientes.find((q) => q.id === p.cliente_id)
    return lento({
      folio: p.folio, estado: p.estado, entrega: p.entrega, nombre: c.nombre.split(' ')[0], subtotal: p.subtotal_centavos, envio: p.envio_centavos, descuento: p.descuento_centavos, total: p.total_centavos, pagado: pagado(p), en_revision: p.pagos.some((g) => g.estado === 'en_revision'),
      forma: p.forma, banco: p.forma === 'transferencia' && p.estado === 'nuevo' ? B.cobros.find((k) => k.forma === 'transferencia').publico : null, prometido: p.prometido, paqueteria: p.paqueteria, guia: p.guia, regalo: !!p.regalo, creado_en: p.creado_en, pagado_en: p.pagado_en, listo_en: p.listo_en, entregado_en: p.entregado_en,
      partidas: p.partidas.map((q) => {
        const z = q.piezas.filter((k) => ['en_cola', 'imprimiendo', 'lista'].includes(k.estado))
        return { id: q.id, publica: q.tipo === 'medida' && !esDeOtro(q) ? !!q.publica : null, luz: B.disenos.find((d) => d.id === q.luz_id && d.visible)?.puesto || null, nombre: q.nombre, codigo: q.codigo, colores: q.colores, cantidad: q.cantidad, precio: q.precio_centavos, modelo: q.modelo_id, capas: z.reduce((s, k) => s + k.capas, 0), capa: z.reduce((s, k) => s + capaDe(k), 0), piezas: z.length, listas: z.filter((k) => k.estado === 'lista').length, imprimiendo: z.some((k) => k.estado === 'imprimiendo') }
      }),
    })
  },
  async pasa(paso, de) {
    abre()
    suma(new Date().toISOString().slice(0, 10), puerta(de), paso)
    guarda()
  },
  async comprobante(token, archivo) {
    abre()
    const p = B.pedidos.find((q) => q.token === token) || no('Ese pedido no espera un comprobante')
    p.pagos.push({ id: id(), forma: 'transferencia', estado: 'en_revision', centavos: p.total_centavos, modo: 'prueba', nota: '', comprobante: archivo ? await chica(archivo) : null, creado_en: ahora() })
    p.historial.push({ id: id(), que: 'comprobante', detalle: '', creado_en: ahora() })
    guarda()
  },
}
const PUERTAS = ['directo', 'instagram', 'facebook', 'tiktok', 'whatsapp', 'buscador', 'historia', 'etiqueta', 'seguimiento', 'regalo', 'duo', 'soma', 'otro']
const puerta = (p) => (!p ? 'directo' : PUERTAS.includes(p) || B.ligas.some((l) => l.clave === p) ? p : 'otro')
function suma(dia, de, paso, n = 1) {
  const v = B.visitas.find((x) => x.dia === dia && x.de === de && x.paso === paso)
  if (v) v.n += n
  else B.visitas.push({ dia, de, paso, n })
}
/** En el ejemplo la impresora va con el reloj: la capa sale de cuánto lleva. */
const capaDe = (z) => (z.estado === 'lista' ? z.capas : z.estado === 'imprimiendo' && z.empezo_en ? Math.min(z.capas - 1, Math.max(z.capa, Math.floor((z.capas * (Date.now() - new Date(z.empezo_en))) / (z.minutos * 6e4 || 1)))) : z.capa || 0)
async function chica(archivo) {
  try {
    const b = await createImageBitmap(archivo)
    const k = Math.min(1, 700 / Math.max(b.width, b.height))
    const c = Object.assign(document.createElement('canvas'), { width: b.width * k, height: b.height * k })
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.7)
  } catch {
    return null
  }
}

// ═══ Lo que usa el panel ═══
const ped = (i) => B.pedidos.find((p) => p.id === i) || no('Ese pedido no existe')
const pieza = (i) => {
  for (const p of B.pedidos) for (const q of p.partidas) for (const z of q.piezas) if (z.id === i) return { p, q, z }
  const z = B.sueltas.find((k) => k.id === i) || no('Esa pieza no existe')
  return { p: null, q: { piezas: B.sueltas }, z } // no es de ningún pedido
}
const feo = (codigo) => reparo(L.descifra(codigo)?.grabado?.dice || '')
/** ¿Hay algo en la cama? */
const hayUna = () => B.sueltas.some((z) => z.estado === 'imprimiendo') || B.pedidos.some((p) => piezasDe(p).some((z) => z.estado === 'imprimiendo'))
const regresa = (p) => p.partidas.forEach((q) => {
  const m = q.de_existencia && B.modelos.find((k) => k.id === q.modelo_id)
  if (m && m.existencias !== null) m.existencias += q.cantidad
})
const mueveRollo = (r, gramos, tipo, nota = '') => {
  r.quedan = Math.max(0, Math.min(r.gramos, +(r.quedan + gramos).toFixed(1)))
  B.movimientos.unshift({ id: id(), rollo_id: r.id, tipo, gramos, nota, creado_en: ahora() })
}
const con = (f) => async (...a) => {
  abre()
  const r = await f(...a)
  guarda()
  return copia(r)
}
export const panel = {
  oye,
  entra: async () => ({ id: 'ejemplo', nombre: 'Taller', rol: 'dueno' }),
  sesion: async () => ({ id: 'ejemplo', nombre: 'Taller', rol: 'dueno' }),
  sal: async () => {},
  async carga() {
    abre()
    const r = copia(B)
    r.yo = { id: 'ejemplo', nombre: 'Taller', rol: 'dueno' }
    r.pedidos.forEach((p) => {
      p.cliente = r.clientes.find((c) => c.id === p.cliente_id)
      p.partidas.forEach((q) => q.piezas.forEach((z) => (z.capa = capaDe(z))))
    })
    r.sueltas = r.sueltas.filter((z) => ['en_cola', 'imprimiendo'].includes(z.estado)).map((z) => ({ ...z, capa: capaDe(z) }))
    // la computadora del estudio de este ejemplo siempre está prendida
    for (const k of r.puentes) if (k.ejemplo) Object.assign(k, { visto_en: ahora(), estado: { como: hayUna() ? 'imprimiendo' : 'libre', boquilla: hayUna() ? 255 : 26, cama: hayUna() ? 70 : 24 } })
    r.demo = true
    return r
  },
  pasaA: con((i, estado, motivo) => {
    const p = ped(i)
    if (estado === 'cancelado') {
      if (!motivo || motivo.trim().length < 3) no('Falta por qué se cancela')
      p.motivo_cancelacion = motivo.trim()
      cambia(p, 'cancelado', motivo)
      piezasDe(p).forEach((z) => ['en_cola', 'imprimiendo'].includes(z.estado) && (pieza(z.id).z.estado = 'cancelada'))
      return regresa(p)
    }
    const faltan = piezasDe(p).some((z) => ['en_cola', 'imprimiendo'].includes(z.estado))
    if (['listo', 'acabados'].includes(estado) && faltan) no('Todavía hay piezas sin imprimir')
    cambia(p, estado)
    if (estado === 'en_cola' && !faltan) cambia(p, 'listo')
  }),
  empieza: con((i, rollo) => {
    const { p, z } = pieza(i)
    if (p && !['en_cola', 'imprimiendo', 'acabados'].includes(p.estado)) no('Ese pedido todavía no está en la cola')
    if (hayUna()) no('La impresora todavía tiene otra pieza, dinos primero cómo salió')
    const r = B.rollos.find((k) => k.id === rollo)
    if (r && r.quedan < z.gramos) no(`A ese rollo le quedan ${Math.round(r.quedan)} g y la pieza lleva ${Math.round(z.gramos)}`)
    Object.assign(z, { estado: 'imprimiendo', empezo_en: ahora(), rollo_id: rollo || null, capa: 0 })
    if (p && p.estado !== 'imprimiendo') cambia(p, 'imprimiendo')
  }),
  termina: con((i) => {
    const { p, z } = pieza(i)
    if (!['imprimiendo', 'en_cola'].includes(z.estado)) no('Esa pieza ya no está imprimiéndose')
    Object.assign(z, { estado: 'lista', termino_en: ahora(), capa: z.capas })
    const r = B.rollos.find((k) => k.id === z.rollo_id)
    if (r) mueveRollo(r, -z.gramos, 'impresion')
    if (!p) {
      const m = z.modelo_id && !B.sueltas.some((k) => k.lote === z.lote && ['en_cola', 'imprimiendo'].includes(k.estado)) && B.modelos.find((k) => k.id === z.modelo_id)
      return void (m && m.existencias !== null && m.existencias++)
    }
    if (!piezasDe(p).some((k) => ['en_cola', 'imprimiendo'].includes(k.estado)) && ['en_cola', 'imprimiendo'].includes(p.estado)) cambia(p, 'acabados')
  }),
  falla: con((i, gramos, nota) => {
    const { p, q, z } = pieza(i)
    if (z.estado !== 'imprimiendo') no('Esa pieza no se está imprimiendo')
    Object.assign(z, { estado: 'fallo', termino_en: ahora(), nota: nota || '' })
    const r = B.rollos.find((k) => k.id === z.rollo_id)
    if (r && gramos > 0) mueveRollo(r, -Math.min(gramos, z.gramos), 'falla', nota)
    q.piezas.push({ ...z, id: id(), estado: 'en_cola', intento: z.intento + 1, empezo_en: null, termino_en: null, capa: 0, nota: '', creado_en: ahora() })
    p?.historial.push({ id: id(), que: 'fallo', detalle: z.nombre, creado_en: ahora() })
  }),
  cobra: con((i, centavos, forma, nota) => {
    const p = ped(i)
    const falta = p.total_centavos - pagado(p)
    if (centavos <= 0 || centavos > falta) no(`Faltan $${falta / 100} por cobrar`)
    p.pagos.push({ id: id(), forma, estado: 'aprobado', centavos, modo: 'real', nota: nota || '', creado_en: ahora(), aprobado_en: ahora() })
    p.historial.push({ id: id(), que: 'cobrado', detalle: forma, creado_en: ahora() })
    revisaPagado(p)
  }),
  devuelve: con(({ id: i }, centavos, nota) => {
    const p = ped(i)
    if (centavos <= 0 || centavos > pagado(p)) no(`Solo se puede devolver lo que se pagó, $${pagado(p) / 100}`)
    if (!nota || nota.trim().length < 3) no('Falta por qué se devuelve')
    p.pagos.push({ id: id(), forma: p.forma, estado: 'aprobado', centavos: -centavos, modo: 'real', nota, creado_en: ahora(), aprobado_en: ahora() })
    p.historial.push({ id: id(), que: 'devuelto', detalle: nota, creado_en: ahora() })
  }),
  revisaComprobante: con((pago, si, nota) => {
    for (const p of B.pedidos) {
      const g = p.pagos.find((x) => x.id === pago && x.estado === 'en_revision')
      if (!g) continue
      Object.assign(g, { estado: si ? 'aprobado' : 'rechazado', nota: nota || '', aprobado_en: si ? ahora() : null })
      p.historial.push({ id: id(), que: si ? 'pago_aprobado' : 'pago_rechazado', detalle: nota || '', creado_en: ahora() })
      return revisaPagado(p)
    }
    no('Ese comprobante ya se había revisado')
  }),
  comprobanteUrl: async (r) => (r?.startsWith?.('ejemplo:') ? 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" font-family="Georgia, serif"><path fill="#f4ead2" d="M0 0h360v428l-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10-12 10-12-10z"/><g fill="#2a160b" text-anchor="middle"><text x="180" y="58" font-size="17">Transferencia enviada</text><text x="180" y="116" font-size="44" font-weight="700">${r.split(':')[1]}</text><text x="180" y="166" font-size="15">A Titular de ejemplo</text><text x="180" y="190" font-size="15">Banco de ejemplo</text><path d="M40 222h280" stroke="#2a160b" stroke-dasharray="5 5"/><text x="180" y="262" font-size="15">Concepto ${r.split(':')[2]}</text></g><g transform="rotate(-11 180 340)"><rect x="52" y="308" width="256" height="62" rx="12" fill="none" stroke="#bf2630" stroke-width="4"/><text x="180" y="348" font-size="25" font-weight="700" fill="#bf2630" text-anchor="middle">Es de ejemplo</text></g></svg>`) : r),
  anotaPedido: con((i, x) => void Object.assign(ped(i), x)),
  pedidoAMano: con((x) => {
    const p = creaPedido({ ...x, llave: x.llave || uuid() })
    if (x.cobrado > 0) {
      p.pagos.push({ id: id(), forma: p.forma, estado: 'aprobado', centavos: x.cobrado, modo: 'real', nota: 'Cobrado en persona', creado_en: ahora(), aprobado_en: ahora() })
      revisaPagado(p)
    }
    if (x.entregado) {
      if (p.estado === 'nuevo') cambia(p, 'pagado')
      p.partidas.forEach((q) => q.piezas.forEach((z) => (z.estado = 'cancelada')))
      cambia(p, 'listo')
      cambia(p, 'entregado')
    }
    return paraQuienPide(p)
  }),
  mensaje: con((x) => {
    const m = { id: id(), creado_en: ahora(), ...x }
    const p = B.pedidos.find((q) => q.id === x.pedido_id)
    if (p) p.mensajes.push(m)
    else B.mensajes.push(m)
  }),
  cliente: con((i, x) => void Object.assign(B.clientes.find((c) => c.id === i), x)),
  traeClientes: con((l) => {
    const r = { nuevos: 0, ya: 0, sin_telefono: 0 }
    for (const x of l) {
      const tel = String(x.telefono || '').replace(/\D/g, '').slice(-10)
      if (tel.length < 10 || x.nombre.length < 2) r.sin_telefono++
      else if (B.clientes.some((c) => c.telefono === tel)) r.ya++
      else {
        B.clientes.push({ id: id(), nombre: x.nombre, telefono: tel, correo: x.correo || null, avisos: !!x.avisos, nota: x.nota || '', creado_en: ahora() })
        r.nuevos++
      }
    }
    return r
  }),
  ajusta: con((clave, valor) => void (B.ajustes[clave] = valor)),
  modelo: con(({ nuevo, ...x }) => {
    const m = B.modelos.find((k) => k.id === x.id)
    if (m) Object.assign(m, x)
    else B.modelos.push({ existencias: null, fotos: [], colores: [], activo: true, orden: B.modelos.length + 1, dice: '', diseno: null, codigo: null, gramos: null, minutos: null, creado_en: ahora(), ...x })
  }),
  sube: async (archivo) => (archivo.type.startsWith('image/') ? chica(archivo) : URL.createObjectURL(archivo)),
  color: con((x) => {
    const c = B.colores.find((k) => k.id === x.id)
    if (c) Object.assign(c, x)
    else B.colores.push({ activo: true, numero: B.colores.length, ...x })
  }),
  rollo: con((x) => {
    const r = B.rollos.find((k) => k.id === x.id)
    if (x.ranura) B.rollos.forEach((k) => k.ranura === x.ranura && k.id !== x.id && (k.ranura = null))
    if (r) Object.assign(r, x)
    else B.rollos.push({ id: id(), material: 'PETG', marca: '', ranura: null, activo: true, creado_en: ahora(), costo_centavos: 0, ...x, quedan: x.quedan ?? x.gramos })
  }),
  ajustaRollo: con((i, quedan, nota) => {
    const r = B.rollos.find((k) => k.id === i)
    if (quedan < 0 || quedan > r.gramos) no(`A ese rollo le caben de 0 a ${r.gramos} g`)
    if (quedan !== r.quedan) mueveRollo(r, +(quedan - r.quedan).toFixed(1), 'ajuste', nota)
  }),
  async afluencia(desde) {
    abre()
    const r = {}
    for (const v of B.visitas) if (v.dia >= desde) ((r[v.de] ||= {}), (r[v.de][v.paso] = (r[v.de][v.paso] || 0) + v.n))
    return r
  },
  liga: con((x) => {
    if (PUERTAS.includes(x.clave) || B.ligas.some((l) => l.clave === x.clave)) no('Eso ya existe.')
    B.ligas.push({ creada_en: ahora(), ...x })
  }),
  quitaLiga: con((clave) => void (B.ligas = B.ligas.filter((l) => l.clave !== clave))),
  async respaldo() {
    abre()
    const { ajustes, colores, modelos, rollos, disenos, clientes, pedidos, gastos, ligas, visitas } = copia(B)
    return { de: 'Skullcat Studio, un ejemplo', version: 1, hecho_en: ahora(), tablas: { ajustes, colores, modelos, rollos, disenos, clientes, pedidos, gastos, ligas, visitas } }
  },
  gasto: con((x) => void B.gastos.unshift({ id: id(), fecha: new Date().toISOString().slice(0, 10), categoria: 'otro', ...x })),
  quitaGasto: con((i) => void (B.gastos = B.gastos.filter((g) => g.id !== i))),
  modera: con((i, x) => void Object.assign(B.disenos.find((d) => d.id === i), x)),
  publicaDelEstudio: con((x) => {
    const p = siguienteLuz()
    B.disenos.push({ id: uuid(), autor: 'Skullcat Studio', dedicatoria: '', padre: null, puesto: p, del_estudio: true, publico: true, llave: uuid(), visible: true, revisado: true, gustos: 0, reportes: 0, creado_en: ahora(), ...x })
  }),
  cobro: con((forma, x) => void Object.assign(B.cobros.find((c) => c.forma === forma), x)),
  guardaClave: con((forma, clave) => {
    if (!/^(TEST|APP_USR)-/.test(clave)) no('Esa clave no parece de Mercado Pago, empieza con APP_USR o TEST')
    Object.assign(B.cobros.find((c) => c.forma === forma), { clave_termina: clave.slice(-4), clave_desde: ahora(), probada_en: null, prueba_dijo: null })
  }),
  pruebaClave: con((forma) => {
    const c = B.cobros.find((k) => k.forma === forma)
    Object.assign(c, { probada_en: ahora(), prueba_dijo: 'Sí jala. Se creó un cobro de prueba y Mercado Pago contestó bien.' })
    return { dijo: c.prueba_dijo }
  }),
  quitaClave: con((forma) => void Object.assign(B.cobros.find((c) => c.forma === forma), { clave_termina: null, clave_desde: null, activo: false, modo: 'prueba', probada_en: null })),
  imprime: con((i, rollo) => {
    const { p, z } = pieza(i)
    if (hayUna()) no('La impresora ya tiene otra pieza')
    Object.assign(z, { estado: 'imprimiendo', empezo_en: ahora(), rollo_id: rollo || null, capa: 0 })
    if (p && p.estado !== 'imprimiendo') cambia(p, 'imprimiendo')
  }),
  ordena: con(() => {}),
  imprimeYa: con((x) => {
    if (!x.forma && x.cama_limpia !== true) no('Primero revisa que la cama esté limpia')
    let i = x.pieza || null
    if (!i && !x.pedido) {
      const lote = uuid()
      for (const z of x.piezas) B.sueltas.push({ id: id(), partida_id: null, ...z, estado: 'en_cola', capa: 0, intento: 1, nota: '', codigo: x.codigo, titulo: x.titulo || 'Lámpara suelta', lote, modelo_id: x.modelo || null, creado_en: ahora() })
      i = B.sueltas.find((z) => z.lote === lote).id
    }
    const p = x.pedido ? ped(x.pedido) : pieza(i).p
    if (p?.estado === 'nuevo' && p.forma !== 'efectivo') no('Ese pedido todavía no está pagado')
    if (p && ['nuevo', 'pagado'].includes(p.estado)) cambia(p, 'en_cola')
    i ||= piezasDe(p).find((z) => z.estado === 'en_cola')?.id || no('Ese pedido ya no tiene nada por imprimir')
    if (x.forma) return { pieza: i, puente: false, formada: true }
    if (hayUna()) no('La impresora todavía tiene otra pieza, dinos primero cómo salió')
    const { z } = pieza(i)
    const r = B.rollos.find((k) => k.id === x.rollo)
    if (r && r.quedan < z.gramos) no(`A ese rollo le quedan ${Math.round(r.quedan)} g y la pieza lleva ${Math.round(z.gramos)}`)
    Object.assign(z, { estado: 'imprimiendo', empezo_en: ahora(), rollo_id: x.rollo || null, capa: 0 })
    if (p && p.estado !== 'imprimiendo') cambia(p, 'imprimiendo')
    return { pieza: i, puente: B.puentes.some((k) => k.ejemplo) }
  }),
  quitaSuelta: con((i) => {
    const z = B.sueltas.find((k) => k.id === i && k.estado === 'en_cola') || no('Esa pieza ya no se puede quitar')
    z.estado = 'cancelada'
  }),
  creaPuente: con(() => {
    B.puentes = [{ id: uuid(), nombre: 'Computadora del estudio', visto_en: null, estado: {}, activo: true }]
    return 'puente_de_ejemplo_esto_no_conecta_nada'
  }),
  invita: con((x) => void B.equipo.push({ id: uuid(), nombre: x.nombre, rol: x.rol })),
  sacaDelEquipo: con((i) => void (B.equipo = B.equipo.filter((e) => e.id !== i))),
  reinicia: async () => {
    B = siembra()
    guarda()
  },
}

// ═══ Un negocio de ejemplo ═══
const arco = (cx, cy, rx, ry, a, b, n = 26) => Array.from({ length: n }, (_, i) => { const g = ((a + ((b - a) * i) / (n - 1)) * Math.PI) / 180; return [cx + rx * Math.cos(g), cy + ry * Math.sin(g)] })
const onda = (f, alto, n = 60) => Array.from({ length: n }, (_, i) => [f(i / (n - 1)), (alto * i) / (n - 1)])
/** Nombre, apodo, cuántos le prendieron la luz, hace cuántos días, su línea y su piel. Nadie de estos existe. */
const GENTE = [
  ['El hongo de la sala', 'Tita', 31, 6, [[21, 0], [20, 60], [22, 108], [48, 106], ...arco(10, 106, 66, 64, 2, 84)], { colores: ['naranja'], textura: 'costilla', densidad: 60, relieve: 1.8 }],
  ['Gota de miel', 'Rena', 24, 9, [...arco(0, 72, 62, 72, -72, 20), [52, 118], [34, 170], [14, 218]], { colores: ['naranja', 'blanco'], mezcla: true, textura: 'tejida', densidad: 90 }],
  ['La luna de Beto', 'Beto', 19, 3, arco(0, 88, 80, 86, -70, 82, 40), { colores: ['blanco'], textura: 'gajo', densidad: 36, relieve: 2.4 }],
  ['Olas', 'Marea', 15, 12, onda((t) => 54 + 13 * Math.sin(t * 19), 218), { colores: ['azul'], textura: 'costilla', densidad: 84 }],
  ['Falda larga', 'Lupe', 11, 5, onda((t) => 72 - 44 * Math.sin(Math.min(1, t * 1.15) * 1.5) + (t > 0.87 ? (t - 0.87) * 90 : 0), 214), { colores: ['rosa'], textura: 'gajo', densidad: 48, relieve: 2 }],
  ['Jarrón de la abuela', 'Nena', 8, 15, onda((t) => 36 + 38 * Math.sin(Math.PI * t * 1.06) ** 2 * (1 - 0.3 * t), 222), { colores: ['purpura'], textura: 'panal', densidad: 60, relieve: 1.8 }],
  ['Copa', 'Toro', 6, 1, [[18, 0], [17, 84], ...arco(15, 160, 50, 74, -86, 58, 30)], { colores: ['rosa', 'naranja'], mezcla: true, textura: 'costilla', densidad: 72 }],
  ['Pagoda', 'Mei', 4, 2, [[44, 0], [40, 40], [66, 62], [42, 84], [38, 112], [60, 134], [38, 154], [34, 178], [50, 196], [28, 214]], { colores: ['gris'], textura: 'tejida', densidad: 80 }],
  ['Sin título 3', '', 1, 0.4, onda((t) => 30 + 46 * t ** 2.2 + 4 * Math.sin(t * 9), 196), { colores: ['blanco', 'azul'], textura: 'olas', densidad: 60 }],
]
function siembra() {
  B = {
    ejemplo: true,
    ultimo: 100,
    folio: 0,
    ajustes: Object.fromEntries(Object.entries(copia(AJUSTES)).map(([k, v]) => [k, v.valor])),
    colores: L.COLORES.map((c, i) => ({ ...c, numero: i, activo: true })),
    modelos: L.MODELOS.map((m, i) => ({ id: m.id, nombre: m.nombre, dice: m.dice, codigo: L.codifica(m.diseno), diseno: m.diseno, centavos: m.precio, colores: m.colores, existencias: null, fotos: m.fotos, activo: true, orden: i + 1, gramos: null, minutos: null, creado_en: ahora() })),
    cobros: copia(COBROS).map((c) => ({ ...c, activo: true, modo: 'prueba', clave_termina: c.forma === 'mercadopago' ? '4821' : null, clave_desde: ahora(), probada_en: ahora(), prueba_dijo: null })),
    disenos: DEL_ESTUDIO.map((x, i) => ({ id: uuid(), codigo: L.codifica(x.diseno), nombre: x.nombre, autor: 'Skullcat Studio', dedicatoria: '', padre: null, puesto: i + 1, del_estudio: true, publico: true, llave: uuid(), visible: true, revisado: true, gustos: 0, reportes: 0, creado_en: ahora() })),
    gustos: [], clientes: [], pedidos: [], mensajes: [], movimientos: [], gastos: [], sueltas: [], puentes: [{ id: uuid(), nombre: 'Computadora de ejemplo', visto_en: ahora(), estado: {}, activo: true, ejemplo: true }], equipo: [{ id: 'ejemplo', nombre: 'Taller', rol: 'dueno' }], rollos: [], ligas: [], visitas: [],
  }
  B.ajustes.capacidad = { por_semana: 12 }
  B.ajustes.textos.trae = 'Trae foco y cable.'
  B.ajustes.negocio.whatsapp = '3410000000'
  B.ajustes.respaldo = { hecho: hace(12) }
  B.ligas.push({ clave: 'cafe-de-ejemplo', nombre: 'Café de ejemplo', creada_en: hace(40) })
  Object.assign(B.cobros[1].publico, { banco: 'Banco de ejemplo', clabe: '012345678901234567', titular: 'Titular de ejemplo' })
  const rollo = (color, quedan, ranura, dias) => B.rollos.push({ id: id(), color_id: color, marca: 'De ejemplo', material: 'PETG', gramos: 1000, quedan, costo_centavos: 38000, ranura, activo: true, creado_en: hace(dias) })
  rollo('naranja', 640, 1, 20)
  rollo('rosa', 210, 2, 34)
  rollo('gris', 820, 3, 12)
  rollo('blanco', 95, 4, 48)
  rollo('azul', 700, null, 15)
  rollo('purpura', 480, null, 30)
  // Personas y pedidos inventados. Los teléfonos no existen.
  const quien = ['Renata Solís', 'Iván Cárdenas', 'Lupita Marín', 'Óscar Beltrán', 'Fernanda Ríos', 'Tomás Arreola', 'Julieta Campos', 'Rubén Magaña', 'Ximena Lara', 'Beto Santana', 'Carmen Ochoa', 'Diego Virgen']
  const persona = (i) => ({ nombre: quien[i % quien.length], telefono: '341000' + String(1000 + i), avisos: i % 3 === 0 })
  const calle = (i) => ({ calle: `Calle de ejemplo ${12 + i}`, colonia: 'Centro', cp: '49000', ciudad: 'Ciudad Guzmán', estado: 'Jalisco', referencias: '' })
  const mod = (m, color, cantidad = 1) => ({ tipo: 'modelo', modelo_id: m, color, cantidad })
  const med = (semilla, nombre) => ({ tipo: 'medida', publica: semilla % 5 !== 0, codigo: L.codifica(L.resuelve(L.inventa(semilla))), nombre, cantidad: 1 })
  const nuevo = (i, dias, partidas, x = {}) => creaPedido({ llave: uuid(), cliente: persona(i), entrega: 'recoger', forma: 'mercadopago', partidas, ejemplo: true, ...x, direccion: x.entrega === 'envio' ? calle(i) : null }, { cuando: hace(dias) })
  const paga = (p, dias) => {
    p.pagos.push({ id: id(), forma: p.forma, estado: 'aprobado', centavos: p.total_centavos, modo: 'prueba', nota: '', creado_en: hace(dias), aprobado_en: hace(dias) })
    cambia(p, 'pagado')
    p.pagado_en = hace(dias)
  }
  const hasta = (p, estado, dias) => {
    for (const e of ['en_cola', 'imprimiendo', 'acabados', 'listo', 'entregado']) {
      cambia(p, e)
      if (e === 'acabados') p.partidas.forEach((q) => q.piezas.forEach((z) => Object.assign(z, { estado: 'lista', capa: z.capas, empezo_en: hace(dias + 0.4), termino_en: hace(dias + 0.1) })))
      if (e === 'listo') p.listo_en = hace(dias)
      if (e === 'entregado') p.entregado_en = hace(dias)
      if (e === estado) break
    }
  }
  // las de la repisa: como las que dibujaría cualquiera
  for (const [nombre, autor, gustos, dias, linea, piel] of GENTE) B.disenos.push({ ...nuevoDiseno({ codigo: L.codifica(L.resuelve(L.desdeLinea(linea, { base: 'cilindro', ...piel }))), nombre, autor }), gustos, revisado: dias > 2, creado_en: hace(dias) })
  // lo que ya pasó, para que Dinero y Clientes tengan qué contar
  ;[[0, 96, [mod('mod-05', 'naranja')]], [3, 88, [mod('mod-01', 'rosa')]], [1, 71, [mod('mod-04', 'blanco'), mod('mod-02', 'purpura')]], [5, 63, [med(33, 'Abrazo')]], [2, 52, [mod('mod-03', 'azul')]], [6, 44, [med(28, 'Trompo')]], [4, 37, [mod('mod-05', 'blanco')]], [7, 31, [mod('mod-02', 'rosa')]], [0, 24, [med(44, 'Martes')]], [8, 19, [mod('mod-04', 'naranja')]], [9, 15, [med(19, 'Acordeón')]], [10, 7.2, [mod('mod-01', 'gris')]]].forEach(([i, d, l], k) => {
    const p = nuevo(i, d, l, k % 3 === 1 ? { entrega: 'envio' } : k % 4 === 2 ? { forma: 'efectivo' } : {})
    paga(p, d - 0.1)
    hasta(p, 'entregado', d - 4 > 0 ? d - 4 : 7.1)
  })
  // y lo de hoy
  const a = nuevo(2, 2.4, [med(20, 'La de la sala')], { entrega: 'envio', regalo: { para: 'Mi mamá', mensaje: 'Para que ya no leas a oscuras.' } })
  paga(a, 2.3)
  hasta(a, 'listo', 0.2)
  const b = nuevo(4, 1.8, [mod('mod-05', 'naranja')])
  paga(b, 1.7)
  cambia(b, 'en_cola')
  const z = b.partidas[0].piezas[0]
  Object.assign(z, { estado: 'imprimiendo', empezo_en: new Date(Date.now() - z.minutos * 6e4 * 0.58).toISOString(), rollo_id: B.rollos[0].id })
  cambia(b, 'imprimiendo')
  const c = nuevo(6, 1.5, [med(12, 'Mandarina')])
  paga(c, 1.4)
  cambia(c, 'en_cola')
  const e = nuevo(8, 1.1, [mod('mod-04', 'naranja'), mod('mod-02', 'rosa')], { entrega: 'envio' })
  paga(e, 1)
  cambia(e, 'en_cola')
  const f = nuevo(9, 0.5, [med(31, 'Medusa')])
  paga(f, 0.45)
  const g = nuevo(11, 0.35, [med(13, 'Vestido largo')], { forma: 'transferencia', entrega: 'envio' })
  g.pagos.push({ id: id(), forma: 'transferencia', estado: 'en_revision', centavos: g.total_centavos, modo: 'prueba', nota: '', comprobante: `ejemplo:$${g.total_centavos / 100}:${g.folio}`, creado_en: hace(0.2) })
  nuevo(3, 1.3, [mod('mod-03', 'gris')], { forma: 'transferencia' })
  nuevo(7, 0.1, [mod('mod-01', 'purpura')])
  B.pedidos.sort((x, y) => (x.creado_en < y.creado_en ? 1 : -1))
  // de dónde llegaron, también inventado: cada lugar con su tamaño y cuántos se quedan a dibujar
  const LUGARES = [['instagram', 9.4, 0.52], ['historia', 4.1, 0.63], ['cafe-de-ejemplo', 2.3, 0.71], ['regalo', 1.9, 0.44], ['directo', 1.6, 0.38], ['etiqueta', 0.7, 0.66], ['buscador', 0.9, 0.3]]
  let azar = 11
  const r = () => ((azar = (azar * 16807) % 2147483647) / 2147483647)
  const sobra = {} // lo que no completa una persona pasa al día siguiente
  const enteros = (k, x) => {
    const t = (sobra[k] || 0) + x
    sobra[k] = t - Math.floor(t)
    return Math.floor(t)
  }
  for (let d = 95; d >= 0; d--) for (const [de, tantos, queda] of LUGARES) {
    const van = tantos * (0.45 + r()) * (1.25 - d / 160)
    const entra = enteros(de, van)
    const dibuja = Math.min(entra, enteros(de + 'd', van * queda))
    const abre_ = Math.min(dibuja, enteros(de + 'a', van * queda * 0.2))
    const dia = hace(d).slice(0, 10)
    if (entra) suma(dia, de, 'entra', entra)
    if (dibuja) suma(dia, de, 'dibuja', dibuja)
    if (abre_) suma(dia, de, 'abre', abre_)
  }
  const tocan = ['instagram', 'cafe-de-ejemplo', 'instagram', 'regalo', 'historia', 'instagram', 'cafe-de-ejemplo', 'directo']
  B.pedidos.forEach((p, i) => (p.llego = tocan[i % tocan.length]))
  ;[['Filamento PETG, 2 rollos', 76000, 'filamento', 26], ['Focos LED, 10 piezas', 45000, 'focos', 22], ['Cajas y papel', 31000, 'empaque', 18], ['Guías de paquetería', 45000, 'envios', 9]].forEach(([concepto, centavos, categoria, d]) => B.gastos.push({ id: id(), concepto, centavos, categoria, fecha: hace(d).slice(0, 10) }))
  return B
}
function hace(dias) {
  return new Date(Date.now() - dias * 864e5).toISOString()
}
export { ABIERTOS }
