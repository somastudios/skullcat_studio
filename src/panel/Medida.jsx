/* Lo que cuestan las que dibuja la gente: un precio por tamaño y lo que suma cada color de más. Sale en Lámparas y en Ajustes, y es el mismo. */
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/panel.js'
import { useMesa } from './App.jsx'
import { Boton, Campo, Mini, centavos, cerca, pesos } from './piezas.jsx'

const num = (v, min, max) => Math.min(max, Math.max(min, parseFloat(String(v).replace(',', '.')) || min))
/** Una lámpara de muestra de ese alto: la misma silueta en los tres, para que se vea la diferencia. */
const muestra = (alto) => {
  const d = L.inventa(7)
  const k = alto / L.altoDe(d)
  return L.resuelve(L.sanea({ ...d, colores: ['naranja'], mezcla: false, linea: d.linea.map(([r, y, e]) => [r * (0.55 + 0.45 * k), y * k, e]) }))
}
const deJunto = (T, i) => (i < T.length - 1 ? T[i].hasta - 12 : 225)
export const desde = (t) => {
  const p = t.tamanos.map((x) => x.centavos)
  return Math.min(...p) === Math.max(...p) ? pesos(p[0]) : `${pesos(Math.min(...p))} a ${pesos(Math.max(...p))}`
}
export const LaMuestra = (p) => <Mini d={muestra(170)} {...p} />

export function PreciosMedida() {
  const { b, haz, dueno } = useMesa()
  const t = b.ajustes.tarifas
  const T = t.tamanos
  const pon = (q, dice = 'La página ya trae ese precio.') => haz(() => datos.ajusta('tarifas', { ...t, ...q }), dice)
  const cambia = (i, q, dice) => pon({ tamanos: T.map((x, j) => (j === i ? { ...x, ...q } : x)), ...(q.centavos !== undefined && { ejemplo: false }) }, dice)
  return (
    <>
      <p>La página escoge el precio sola, según lo que mida de alto la pantalla. La base no cuenta.</p>
      {t.ejemplo && <div className="tarjeta aviso"><p>Estos precios son de ejemplo y la página lo dice. Cuando los cambies, el letrero se quita solo.</p><Boton disabled={!dueno} onClick={() => pon({ ejemplo: false }, 'La página ya no dice que son de ejemplo.')}>Estos son los buenos</Boton></div>}
      <div className="tamanos">{T.map((x, i) => {
        const d = muestra(deJunto(T, i))
        const m = L.medidas(d)
        const queda = x.centavos - L.cuesta(L.planea(d), b.ajustes.costos).total
        return (
          <div className="tarjeta" key={x.id}>
            <Mini d={d} w={Math.round(m.ancho * 0.5)} h={Math.round(m.alto * 0.5)} />
            <Campo disabled={!dueno} etiqueta={x.nombre} unidad="$" inputMode="decimal" valor={String(x.centavos / 100)} onListo={(v) => centavos(v) > 0 && cambia(i, { centavos: centavos(v) })} />
            {i < T.length - 1 ? <Campo disabled={!dueno} etiqueta="Hasta" unidad="cm" inputMode="decimal" valor={String(x.hasta / 10)} onListo={(v) => cambia(i, { hasta: num(v, i ? T[i - 1].hasta / 10 + 1 : 9, i < T.length - 2 ? T[i + 1].hasta / 10 - 1 : 24) * 10 }, 'Guardado.')} /> : <p className="de-ahi">De ahí hasta 24.5 cm</p>}
            <small className={queda < 0 ? 'mal' : ''}>{queda < 0 ? `A ese precio le pierdes cerca de ${cerca(-queda)}.` : `Una como esta te deja cerca de ${cerca(queda)}.`}</small>
          </div>
        )
      })}</div>
      <Campo disabled={!dueno} etiqueta="Cada color de más" unidad="$" inputMode="decimal" valor={String((t.colorExtra || 0) / 100)} onListo={(v) => pon({ colorExtra: centavos(v), ejemplo: false })} ayuda="El primero va incluido." />
      <Campo disabled={!dueno} etiqueta="Grabarle algo" unidad="$" inputMode="decimal" valor={String((t.grabado || 0) / 100)} onListo={(v) => pon({ grabado: centavos(v), ejemplo: false })} ayuda="Una palabra o un dibujo en relieve. En cero va incluido." />
      <p className="chico">Lo que te deja sale de <a href="#/ajustes/costos">lo que te cuesta hacer una</a>. La gente no lo ve.</p>
    </>
  )
}
