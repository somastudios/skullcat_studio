/* Los retratos se pintan aparte, en otro hilo: la página no pierde ni un cuadro. */
import { retrata } from './retrato.js'
import { descifra } from '../../motor/index.js'

onmessage = ({ data: { n, codigo, k } }) => {
  const d = descifra(codigo)
  const r = d && retrata(d, k)
  postMessage({ n, r }, r ? [r.prendida.buffer, r.apagada.buffer] : [])
}
