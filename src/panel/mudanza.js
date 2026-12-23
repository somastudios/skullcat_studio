/* Lee el archivo de clientes que da Shopify (o cualquier lista con nombre y teléfono) y lo deja como lo entiende el panel.
   Se lee aquí mismo, en este navegador: el archivo no se sube a ningún lado. */

/** CSV de verdad: con comillas, comas adentro y saltos de renglón. */
export function leeCSV(texto) {
  const s = texto.replace(/^\uFEFF/, '')
  const primera = s.split('\n')[0]
  const sep = primera.split(';').length > primera.split(',').length ? ';' : ','
  const filas = [[]]
  let campo = ''
  let dentro = false
  const cierra = () => {
    filas[filas.length - 1].push(campo.replace(/\r$/, ''))
    campo = ''
  }
  for (let i = 0; i < s.length; i++) {
    const k = s[i]
    if (dentro && k === '"' && s[i + 1] === '"') {
      campo += '"'
      i++
    } else if (k === '"') dentro = !dentro
    else if (dentro) campo += k
    else if (k === sep) cierra()
    else if (k === '\n') {
      cierra()
      filas.push([])
    } else campo += k
  }
  cierra()
  return filas.filter((f) => f.some((x) => x.trim()))
}

const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const TITULOS = {
  nombre: ['first name', 'nombre', 'name', 'nombre completo'],
  apellido: ['last name', 'apellido', 'apellidos'],
  correo: ['email', 'correo', 'correo electronico'],
  tel: ['phone', 'default address phone', 'telefono', 'whatsapp', 'celular'],
  avisos: ['accepts email marketing', 'accepts sms marketing', 'accepts marketing', 'acepta mensajes'],
  pedidos: ['total orders', 'pedidos', 'total de pedidos'],
  gasto: ['total spent', 'ha gastado', 'gasto total'],
}

/** De los renglones, a personas. Entiende los títulos de Shopify y los de nuestro propio Excel. Regresa null si no es una lista de clientes. */
export function clientesDe(texto) {
  const [cabeza = [], ...filas] = leeCSV(texto)
  const T = cabeza.map(plano)
  const donde = Object.fromEntries(Object.entries(TITULOS).map(([k, l]) => [k, l.map((t) => T.indexOf(t)).filter((i) => i >= 0)]))
  if (!donde.nombre.length || !donde.tel.length) return null
  return filas.map((f) => {
    const v = (k) => (f[donde[k][0]] || '').trim()
    const veces = Number(v('pedidos')) || 0
    const gasto = Math.round(Number(v('gasto')) || 0)
    return {
      nombre: `${v('nombre')} ${v('apellido')}`.trim(),
      correo: v('correo'),
      telefono: donde.tel.map((i) => (f[i] || '').replace(/\D/g, '')).find((t) => t.length >= 10) || '',
      avisos: ['yes', 'si', 'true'].includes(plano(v('avisos'))),
      nota: veces ? `Compró ${veces === 1 ? 'una vez' : `${veces} veces`} antes del panel${gasto ? `, $${gasto} en total` : ''}.` : '',
    }
  })
}
