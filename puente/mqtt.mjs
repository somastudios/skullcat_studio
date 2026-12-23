/* MQTT 3.1.1, lo justo para hablar con la impresora: conectar, escuchar, decir y seguir vivo. Sin librerías. */
import net from 'node:net'
import { EventEmitter } from 'node:events'

const texto = (t) => {
  const b = Buffer.from(t, 'utf8')
  return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b])
}
function largo(n) {
  const s = []
  do {
    s.push((n % 128) | (n > 127 ? 128 : 0))
    n = Math.floor(n / 128)
  } while (n)
  return Buffer.from(s)
}
export const paquete = (tipo, ...partes) => {
  const c = Buffer.concat(partes)
  return Buffer.concat([Buffer.from([tipo]), largo(c.length), c])
}
/** Junta los pedazos que van llegando y suelta paquetes completos. */
export function lector(cada) {
  let b = Buffer.alloc(0)
  return (pedazo) => {
    b = Buffer.concat([b, pedazo])
    for (;;) {
      if (b.length < 2) return
      let n = 0
      let i = 1
      for (let k = 1; ; k *= 128) {
        if (i >= b.length) return
        n += (b[i] & 127) * k
        if (!(b[i++] & 128)) break
      }
      if (b.length < i + n) return
      const cuerpo = b.subarray(i, i + n)
      cada(b[0], cuerpo)
      b = b.subarray(i + n)
    }
  }
}
export const lee = (c, i = 0) => [c.toString('utf8', i + 2, i + 2 + c.readUInt16BE(i)), i + 2 + c.readUInt16BE(i)]
export const CODIGOS = { 4: 'el código de acceso no es', 5: 'el código de acceso no es' }

export class Mqtt extends EventEmitter {
  /** Se conecta. Falla con un texto que se le puede enseñar a alguien. */
  static conecta({ host, port = 1883, usuario, clave, cliente, ms = 8000 }) {
    return new Promise((bien, mal) => {
      const m = new Mqtt()
      const s = (m.s = net.connect({ host, port }))
      const t = setTimeout(() => (s.destroy(), mal(new Error(`La impresora no contesta en ${host}.`))), ms)
      s.setNoDelay(true)
      s.on('connect', () => s.write(paquete(0x10, texto('MQTT'), Buffer.from([4, 0xc2, 0, 60]), texto(cliente), texto(usuario), texto(clave))))
      s.on('data', lector((tipo, c) => {
        if (tipo >> 4 === 2) {
          clearTimeout(t)
          if (c[1]) return s.destroy(), mal(new Error(`La impresora no nos dejó entrar: ${CODIGOS[c[1]] || 'código ' + c[1]}.`))
          m.latido = setInterval(() => s.write(Buffer.from([0xc0, 0])), 25000)
          bien(m)
        } else if (tipo >> 4 === 3) {
          let [tema, i] = lee(c)
          if (tipo & 6) i += 2
          m.emit('mensaje', tema, c.toString('utf8', i))
        }
      }))
      s.on('error', (e) => (clearTimeout(t), mal(new Error(`La impresora no contesta en ${host}: ${e.code || e.message}.`))))
      s.on('close', () => (clearInterval(m.latido), m.emit('cierra')))
    })
  }
  escucha(...temas) {
    this.n = (this.n || 0) + 1
    this.s.write(paquete(0x82, Buffer.from([this.n >> 8, this.n & 255]), ...temas.map((t) => Buffer.concat([texto(t), Buffer.from([0])]))))
  }
  di(tema, cuerpo) {
    this.s.write(paquete(0x30, texto(tema), Buffer.from(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))))
  }
  cierra() {
    this.s.end(Buffer.from([0xe0, 0]))
  }
}
