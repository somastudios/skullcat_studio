/* Lo que piensa el panel: qué toca hoy, en qué orden conviene imprimir y cuánto deja cada lámpara
   Son cuentas puras sobre los datos, sin pantalla: se prueban en pruebas/panel.mjs */
import * as L from '../../motor/index.js'
import { ABIERTOS, debe, inicioSemana, pagado, piezasDe } from '../comun/reglas.js'
import { ligaSigue } from '../comun/ligas.js'

const DIA = 864e5
export const dias = (t, ahora = Date.now()) => (ahora - new Date(t).getTime()) / DIA
const COLOR_BASE = 'base' // las bases salen en negro, de un rollo aparte

/** Las piezas que esperan turno, con su pedido a la mano. */
const suelta = (z) => ({ ...z, pedido: null, partida: { nombre: z.titulo, codigo: z.codigo } }) // la que se mandó sin pedido
const desdeCuando = (z) => z.pedido?.pagado_en || z.pedido?.creado_en || z.creado_en
export function porImprimir(b) {
  return [...b.pedidos
    .filter((p) => ['en_cola', 'imprimiendo', 'acabados'].includes(p.estado))
    .flatMap((p) => piezasDe(p).filter((z) => z.estado === 'en_cola').map((z) => ({ ...z, pedido: p }))), ...(b.sueltas || []).filter((z) => z.estado === 'en_cola').map(suelta)]
}
export const enMaquina = (b) => b.pedidos.flatMap((p) => piezasDe(p).filter((z) => z.estado === 'imprimiendo').map((z) => ({ ...z, pedido: p })))[0] || (b.sueltas || []).filter((z) => z.estado === 'imprimiendo').map(suelta)[0] || null

/** La cola que piensa: junta por color para cambiar menos rollos, primero lo que sale con lo que ya está puesto,
    y sin dejar que un pedido viejo se quede esperando. */
export function cola(b, ahora = new Date()) {
  const piezas = porImprimir(b)
  const puestos = new Set(b.rollos.filter((r) => r.activo && r.ranura).map((r) => r.color_id))
  const grupos = new Map()
  for (const z of piezas) {
    const k = [...z.colores].sort().join('+')
    if (!grupos.has(k)) grupos.set(k, { clave: k, colores: z.colores, piezas: [] })
    grupos.get(k).piezas.push(z)
  }
  const G = [...grupos.values()].map((g) => {
    g.piezas.sort((x, y) => new Date(desdeCuando(x)) - new Date(desdeCuando(y)))
    g.puesto = g.colores.every((c) => c === COLOR_BASE || puestos.has(c))
    g.gramos = g.piezas.reduce((s, z) => s + z.gramos, 0)
    g.minutos = g.piezas.reduce((s, z) => s + z.minutos, 0)
    g.espera = dias(desdeCuando(g.piezas[0]), ahora)
    // cada día de espera pesa más que ahorrarse un cambio de rollo a partir del cuarto
    g.peso = (g.puesto ? 4 : 0) + g.espera + Math.min(2, g.piezas.length * 0.4) - (g.clave === COLOR_BASE ? 3 : 0)
    return g
  }).sort((x, y) => y.peso - x.peso)
  // A qué hora termina cada una, dejando de arrancar piezas fuera del horario del taller
  const h = b.ajustes.impresora?.horario || { de: 8, a: 23 }
  const viva = enMaquina(b)
  let t = viva ? new Date(new Date(viva.empezo_en).getTime() + viva.minutos * 6e4) : new Date(ahora)
  if (t < ahora) t = new Date(ahora)
  for (const g of G) for (const z of g.piezas) {
    const hora = t.getHours() + t.getMinutes() / 60
    if (hora >= h.a) t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, h.de)
    else if (hora < h.de) t = new Date(t.getFullYear(), t.getMonth(), t.getDate(), h.de)
    z.empieza = new Date(t)
    t = new Date(t.getTime() + (z.minutos + 12) * 6e4) // doce minutos para sacarla y limpiar
    z.termina = new Date(t)
  }
  return { grupos: G, piezas: G.flatMap((g) => g.piezas), viva, acaba: G.length || viva ? t : null, minutos: G.reduce((s, g) => s + g.minutos, 0) }
}

/** Cuánto queda de cada color contra lo que ya está pedido. */
export function filamento(b) {
  const pide = {}
  for (const z of porImprimir(b)) for (const c of z.colores) pide[c] = (pide[c] || 0) + z.gramos / z.colores.length
  return b.colores.filter((c) => c.activo || b.rollos.some((r) => r.color_id === c.id && r.activo)).map((c) => {
    const rollos = b.rollos.filter((r) => r.color_id === c.id && r.activo)
    const queda = rollos.reduce((s, r) => s + +r.quedan, 0)
    const apartado = Math.round(pide[c.id] || 0)
    return { color: c, rollos, queda: Math.round(queda), apartado, falta: Math.max(0, Math.round(apartado - queda)), bajo: queda - apartado < 150 }
  })
}

/** Si lo que trae puesto la impresora no es lo que dice el panel, hay que saberlo antes de mandar. */
export function ranurasRaras(b) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  return (b.puentes?.[0]?.estado?.rollos || []).flatMap((t) => {
    const r = b.rollos.find((x) => x.activo && x.ranura === t.ranura)
    const c = r && b.colores.find((x) => x.id === r.color_id)
    if (!t.hay) return r ? [{ ranura: t.ranura, dice: `La ranura ${t.ranura} está vacía y aquí dice que trae ${c.nombre.toLowerCase()}.` }] : []
    if (!r) return [{ ranura: t.ranura, dice: `La ranura ${t.ranura} trae un rollo que no has apuntado.` }]
    if (!/^#[0-9a-f]{6}/i.test(t.color || '')) return []
    const [x, y] = [rgb(t.color), rgb(c.plastico)]
    return Math.hypot(...x.map((v, i) => v - y[i])) > 130 ? [{ ranura: t.ranura, dice: `En la ranura ${t.ranura} la impresora ve otro color, no ${c.nombre.toLowerCase()}.` }] : []
  })
}

/** Lo que deja una partida: lo que se cobró menos lo que cuesta hacerla. */
export function deja(x) {
  const venta = x.precio_centavos * x.cantidad
  const costo = x.costo_centavos * x.cantidad
  return { venta, costo, gana: venta - costo, pct: venta ? (venta - costo) / venta : 0 }
}
export function cuentas(b, desde, hasta = new Date()) {
  const dentro = (t) => t && new Date(t) >= desde && new Date(t) < hasta
  const P = b.pedidos.filter((p) => p.estado !== 'cancelado' && p.estado !== 'nuevo' && dentro(p.pagado_en || p.creado_en))
  const lamparas = P.flatMap((p) => p.partidas)
  const ventas = P.reduce((s, p) => s + p.total_centavos, 0)
  const costo = lamparas.reduce((s, x) => s + x.costo_centavos * x.cantidad, 0)
  const gastos = b.gastos.filter((g) => dentro(g.fecha + 'T12:00:00')).reduce((s, g) => s + g.centavos, 0)
  const cobrado = b.pedidos.flatMap((p) => p.pagos).filter((g) => g.estado === 'aprobado' && dentro(g.aprobado_en || g.creado_en)).reduce((s, g) => s + g.centavos, 0)
  const porCual = {}
  for (const x of lamparas) {
    const k = x.tipo === 'medida' ? 'A la medida' : x.nombre
    const d = deja(x)
    porCual[k] ||= { nombre: k, cuantas: 0, venta: 0, gana: 0 }
    porCual[k].cuantas += x.cantidad
    porCual[k].venta += d.venta
    porCual[k].gana += d.gana
  }
  return { pedidos: P.length, lamparas: lamparas.reduce((s, x) => s + x.cantidad, 0), ventas, costo, gana: ventas - costo, gastos, cobrado, porCual: Object.values(porCual).sort((x, y) => y.gana - x.gana), porCobrar: b.pedidos.filter((p) => ABIERTOS.includes(p.estado)).reduce((s, p) => s + debe(p), 0) }
}
export function porMes(b, n = 6, ahora = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const a = new Date(ahora.getFullYear(), ahora.getMonth() - (n - 1 - i), 1)
    const z = new Date(a.getFullYear(), a.getMonth() + 1, 1)
    return { mes: a, ...cuentas(b, a, z) }
  })
}

const LUGAR = { directo: 'Escribieron la dirección', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', whatsapp: 'WhatsApp', buscador: 'Un buscador', historia: 'Tus historias', etiqueta: 'El código de una lámpara', seguimiento: 'Su pedido anterior', regalo: 'Una lámpara que les mandaron', duo: 'Una hecha entre dos', soma: 'SOMA', otro: 'Otra página', bazar: 'Un bazar', mensaje: 'Pidieron por mensaje' }
/** De dónde llega la gente y cuántos se quedan. `V` trae lo que contó la página; los pedidos ya dicen de dónde son. */
export function deDonde(b, desde, V = {}) {
  const F = new Map()
  const fila = (k) => {
    const l = b.ligas?.find((x) => x.clave === k)
    if (!F.has(k)) F.set(k, { clave: k, nombre: l?.nombre || LUGAR[k] || k, liga: !!l, web: !['bazar', 'mensaje'].includes(k), entra: 0, dibuja: 0, pide: 0, centavos: 0 })
    return F.get(k)
  }
  for (const l of b.ligas || []) fila(l.clave)
  for (const [k, v] of Object.entries(V)) Object.assign(fila(k), { entra: v.entra || 0, dibuja: v.dibuja || 0 })
  for (const p of b.pedidos) {
    if (p.estado === 'cancelado' || new Date(p.creado_en) < desde) continue
    const f = fila(p.origen === 'bazar' ? 'bazar' : p.origen === 'panel' ? 'mensaje' : p.llego || 'directo')
    f.pide++
    if (p.estado !== 'nuevo') f.centavos += p.total_centavos
  }
  const filas = [...F.values()].sort((x, y) => y.centavos - x.centavos || y.pide - x.pide || y.entra - x.entra)
  const total = filas.filter((f) => f.web).reduce((s, f) => ({ entra: s.entra + f.entra, dibuja: s.dibuja + f.dibuja, pide: s.pide + f.pide }), { entra: 0, dibuja: 0, pide: 0 })
  return { filas, total, mayor: Math.max(1, ...filas.map((f) => f.entra)) }
}
/** Lo que dicen esos números, si ya son suficientes para decir algo. */
export function lecturaDeLlegada(filas, t) {
  const n = (x) => x.toLocaleString('es-MX')
  if (!t.entra) return 'Todavía no hay visitas en estas fechas. Haz una liga para el primer lugar donde vayas a poner una lámpara.'
  const van = `${t.entra === 1 ? 'Entró una persona' : `Entraron ${n(t.entra)}`}, ${t.dibuja === 1 ? 'una dibujó' : `${n(t.dibuja)} dibujaron`} y ${t.pide === 1 ? 'una pidió' : `${n(t.pide)} pidieron`}.`
  if (t.entra < 30) return `${van} Es poca gente para decidir algo.`
  const [mas] = filas.filter((f) => f.web && f.centavos > 0)
  // el que mejor convence, si no es el mismo que más vende
  const [mejor] = filas.filter((f) => f.web && f.pide > 1 && f.entra >= 20).sort((x, y) => y.pide / y.entra - x.pide / x.entra)
  return `${van}${mas ? ` Lo que más vende es ${mas.nombre}.` : ''}${mejor && mejor !== mas ? ` El que mejor convence es ${mejor.nombre}: pide 1 de cada ${n(Math.round(mejor.entra / mejor.pide))}.` : ''}`
}

const llena = (t, x) => t.replace(/\{(\w+)\}/g, (_, k) => x[k] ?? '')
/** El mensaje ya escrito, y la liga que abre WhatsApp con él. */
export function mensaje(b, tipo, p, sitio) {
  const c = p.cliente
  const texto = llena(b.ajustes.mensajes[tipo] || '', {
    nombre: c.nombre.split(' ')[0], folio: p.folio, liga: ligaSigue(p.token, { raiz: sitio }), lampara: p.partidas[0]?.nombre || '', paqueteria: p.paqueteria || 'la paquetería', guia: p.guia || '', meses: Math.max(1, Math.round(dias(p.entregado_en || p.creado_en) / 30)),
  }).replace(/\s+([.,])/g, '$1')
  return { texto, liga: `https://wa.me/52${c.telefono}?text=${encodeURIComponent(texto)}`, tipo, pedido: p }
}
const yaSeDijo = (p, tipo) => p.mensajes.some((m) => m.tipo === tipo)

/** Qué hacer hoy, de lo que más urge a lo que puede esperar. Cada cosa trae su botón. */
export function hoy(b, ahora = new Date(), { historia = null } = {}) {
  const H = []
  const pon = (peso, tipo, x) => H.push({ peso, tipo, id: `${tipo}-${x.pedido?.id ?? x.id ?? ''}`, ...x })
  const F = filamento(b)
  const C = cola(b, ahora)
  if (C.viva) {
    const fin = new Date(new Date(C.viva.empezo_en).getTime() + C.viva.minutos * 6e4)
    if (fin <= ahora) pon(100, 'saca', { pieza: C.viva, pedido: C.viva.pedido })
  } else if (C.piezas.length) pon(82, 'imprime', { pieza: C.piezas[0], pedido: C.piezas[0].pedido, grupo: C.grupos[0] })
  for (const p of b.pedidos) {
    const d = dias(p.cambiado_en, ahora)
    const rev = p.pagos.find((g) => g.estado === 'en_revision')
    if (rev && p.estado === 'nuevo') pon(95, 'comprobante', { pedido: p, pago: rev })
    if (p.estado === 'pagado') pon(88 + Math.min(6, d), 'revisa', { pedido: p })
    if (p.estado === 'acabados') pon(80 + Math.min(8, d), 'arma', { pedido: p })
    if (p.estado === 'listo' && p.entrega === 'envio') pon(78 + Math.min(8, d), 'empaca', { pedido: p })
    if (p.estado === 'listo' && p.entrega !== 'envio' && !yaSeDijo(p, 'listo')) pon(76 + Math.min(8, d), 'avisa', { pedido: p, manda: 'listo' })
    if (p.estado === 'en_camino' && !yaSeDijo(p, 'en_camino')) pon(70, 'avisa', { pedido: p, manda: 'en_camino' })
    if (p.estado === 'nuevo' && !rev && p.forma !== 'efectivo' && dias(p.creado_en, ahora) > 1 && !yaSeDijo(p, 'cobro')) pon(60, 'avisa', { pedido: p, manda: 'cobro' })
    if (p.estado === 'nuevo' && p.forma === 'efectivo') pon(86, 'revisa', { pedido: p })
    if (p.estado === 'entregado' && dias(p.entregado_en, ahora) > 7 && dias(p.entregado_en, ahora) < 30 && !yaSeDijo(p, 'resena')) pon(30, 'avisa', { pedido: p, manda: 'resena' })
    if (ABIERTOS.includes(p.estado) && p.estado !== 'nuevo' && p.prometido && new Date(p.prometido + 'T23:59:59') < ahora) pon(97, 'atrasado', { pedido: p })
  }
  for (const p of b.pedidos) if (p.estado === 'cancelado' && pagado(p) > 0) pon(93, 'devuelve', { pedido: p, centavos: pagado(p) })
  for (const f of F) {
    if (f.falta > 0) pon(74, 'filamento', { id: f.color.id, ...f })
    else if (f.bajo && f.rollos.length) pon(42, 'filamento', { id: f.color.id, ...f })
  }
  const nuevas = b.disenos.filter((d) => !d.revisado && !d.del_estudio)
  const reportadas = b.disenos.filter((d) => d.reportes > 0 && !d.revisado)
  if (reportadas.length) pon(66, 'gato', { id: 'reportes', cuantas: reportadas.length, reporte: true })
  else if (nuevas.length) pon(28, 'gato', { id: 'nuevas', cuantas: nuevas.length })
  for (const m of b.modelos) if (m.activo && m.existencias !== null && m.existencias <= 1) pon(40, 'estante', { id: m.id, modelo: m })
  // quien no ha vuelto en meses y aceptó que le escriban: una por día, no una lista
  const vuelve = b.pedidos.filter((p) => p.estado === 'entregado' && p.cliente.avisos && dias(p.entregado_en, ahora) > 80 && !yaSeDijo(p, 'regreso') && !b.pedidos.some((q) => q.cliente_id === p.cliente_id && new Date(q.creado_en) > new Date(p.entregado_en)))[0]
  if (vuelve) pon(20, 'avisa', { pedido: vuelve, manda: 'regreso' })
  if (historia !== L.fechaDe(ahora)) pon(24, 'historia', { id: 'hoy' })
  // lo primero que pregunta quien va a comprar. Mientras no se escriba, la página no lo dice
  if (b.yo?.rol === 'dueno' && !b.ajustes.textos?.trae) pon(58, 'trae', { id: 'trae' })
  // la base no guarda copias sola: una al mes, fuera de aquí
  const copia = b.ajustes.respaldo?.hecho || b.pedidos.at(-1)?.creado_en
  if (b.yo?.rol === 'dueno' && copia && dias(copia, ahora) > 30) pon(26, 'respaldo', { id: 'mes' })
  return H.sort((x, y) => y.peso - x.peso)
}

/** Una frase que lee los números antes de enseñarlos. */
export function lectura(b, H, C, ahora = new Date()) {
  const n = H.filter((x) => x.peso >= 60).length
  const h = ahora.getHours()
  const saluda = h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'
  if (!b.pedidos.length) return `${saluda}. Todavía no hay pedidos, el primero va a caer aquí.`
  const hoyTermina = C.piezas.filter((z) => z.termina.toDateString() === ahora.toDateString()).length + (C.viva ? 1 : 0)
  const cola_ = C.piezas.length || C.viva ? `La impresora ${hoyTermina ? `alcanza a sacar ${hoyTermina === 1 ? 'una pieza' : `${hoyTermina} piezas`} hoy` : 'ya no termina nada hoy'}` : 'La impresora está libre'
  return `${saluda}. ${cola_}${n ? ` y hay ${n === 1 ? 'una cosa' : `${n} cosas`} por hacer.` : ' y no hay nada urgente.'}`
}

export function clientes(b) {
  return b.clientes.map((c) => {
    const P = b.pedidos.filter((p) => p.cliente_id === c.id && p.estado !== 'cancelado')
    return { ...c, pedidos: P, gasto: P.reduce((s, p) => s + pagado(p), 0), ultimo: P[0]?.creado_en || c.creado_en, lamparas: P.flatMap((p) => p.partidas).reduce((s, x) => s + x.cantidad, 0) }
  }).sort((x, y) => new Date(y.ultimo) - new Date(x.ultimo))
}
export const semana = (b) => {
  const d = inicioSemana()
  return b.pedidos.filter((p) => new Date(p.creado_en) >= d && p.estado !== 'cancelado')
}
/** Diez propuestas que sí se pueden imprimir, para la lámpara de la semana. */
export const propuestas = (semilla, n = 10) => Array.from({ length: n }, (_, i) => ({ semilla: semilla * 97 + i, d: L.resuelve(L.inventa(semilla * 97 + i)) }))
