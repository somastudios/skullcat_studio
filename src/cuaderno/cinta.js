/* Una cinta: los cuadros de un cambio de hoja, empacados como video y listos para ir y venir con el dedo.

   Un <video> no sirve para esto: cada vez que se le pide otro momento se traba. Aquí el chip de video los lee de corrido y cada uno se
   guarda en la tarjeta en un solo tono. Cuando la hoja se mueve ya nomás se escoge cuál enseñar, y eso no cuesta nada.

   El archivo (lo arma herramientas/empaca.py): «SKC1», el largo de su ficha, la ficha en JSON y los cuadros uno tras otro. */

const DOS = new TextDecoder()

export const hayLector = typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function'

let queLee
/** Cuál de los dos formatos lee este aparato: AV1 pesa la mitad, H.264 lo leen todos. */
export function formato() {
  return (queLee ??= (async () => {
    if (!hayLector) return null
    const sirve = async (codec, hardwareAcceleration) => {
      try {
        return (await VideoDecoder.isConfigSupported({ codec, codedWidth: 576, codedHeight: 1728, hardwareAcceleration })).supported
      } catch {
        return false
      }
    }
    const [av1Chip, h264] = await Promise.all([sirve('av01.0.08M.08', 'prefer-hardware'), sirve('avc1.64002a', 'no-preference')])
    if (av1Chip) return 'av1'
    if (h264) return 'h264'
    return (await sirve('av01.0.08M.08', 'no-preference')) ? 'av1' : null
  })())
}

/** Abre el archivo sin copiarlo: la ficha y dónde empieza cada cuadro. */
export function lee(buf) {
  const v = new DataView(buf)
  if (v.getUint32(0) !== 0x534b4331) throw new Error('No es una cinta')
  const n = v.getUint32(4, true)
  const ficha = JSON.parse(DOS.decode(new Uint8Array(buf, 8, n)))
  let de = 8 + n
  ficha.trozos = ficha.pesos.map((peso, i) => {
    const t = { data: new Uint8Array(buf, de, peso), type: ficha.llaves.includes(i) ? 'key' : 'delta', timestamp: i * 1000 }
    de += peso
    return t
  })
  return ficha
}

/**
 * Lee la cinta y entrega sus cuadros en orden. `alLlegar(cuadro, i)` lo usa y lo suelta ahí mismo: el chip tiene pocos lugares y si uno
 * se queda ocupado, se detiene todo. Se le van dando poco a poco para no quitarle tiempo a la página.
 * `hasta()` dice cuál es el último cuadro que se puede leer por ahora; al cambiar, se le avisa con `sigue()`.
 */
export function corre(ficha, alLlegar, { alFallar = () => {}, hasta = () => Infinity } = {}) {
  const total = ficha.trozos.length
  let i = 0
  let van = 0
  let juntos = 5
  let vivo = true
  let lector
  let reloj
  const cierra = () => {
    vivo = false
    clearInterval(reloj)
    if (lector && lector.state !== 'closed') lector.close()
  }
  const sigue = () => {
    if (!vivo) return
    const tope = Math.min(total, hasta() + 1)
    while (i < tope && i - van < juntos) lector.decode(new EncodedVideoChunk(ficha.trozos[i++]))
    if (i === total && van < i) lector.flush().catch(() => {})
  }
  try {
    lector = new VideoDecoder({
      output(c) {
        const k = Math.round(c.timestamp / 1000)
        if (vivo) alLlegar(c, k)
        c.close()
        van++
        if (van === total) cierra()
        else sigue()
      },
      error(e) {
        cierra()
        alFallar(e)
      },
    })
    const config = { codec: ficha.codec, codedWidth: ficha.ancho, codedHeight: ficha.alto, optimizeForLatency: true }
    if (ficha.extra) config.description = Uint8Array.from(atob(ficha.extra), (c) => c.charCodeAt(0))
    lector.configure(config)
    // hay chips que no sueltan el primero hasta tener varios adentro: si se queda callado, se le dan más
    let antes = -1
    reloj = setInterval(() => {
      if (van === antes && i > van && juntos < 24) {
        juntos += 4
        sigue()
      }
      antes = van
    }, 90)
    sigue()
  } catch (e) {
    cierra()
    alFallar(e)
  }
  return { cierra, sigue }
}
