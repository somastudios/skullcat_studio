/* Dónde queda la lámpara en la pantalla, qué se oscurece para que se lea el texto y dónde va el letrero de la pared */
import { app } from './app.js'
import { TOMAS } from './tomas.js'
import { ancha, tope } from './util.js'

const TAN = Math.tan((13 * Math.PI) / 180) // la mitad del campo de la cámara
const PARED = 2.5 // qué tan atrás de la lámpara está la pared
const cuadro = () => [app.escena?.ancho || innerWidth, app.escena?.alto || innerHeight]

/** En un celular la lámpara llena justo lo que dejan libre el menú y la ficha, mida lo que mida la pantalla. */
function enMedio({ alto = 2.76, ancho = innerWidth > 599 ? 3 : 2.78, arriba = innerWidth > 599 ? 112 : 78, abajo = app.libre || innerHeight * 0.58 } = {}) {
  const [W, H] = cuadro()
  const k = Math.min((abajo - arriba) / alto, W / ancho)
  const base = Math.max(4.25, 3.5 / (W / H))
  return { x: 0, y: 0.5 - (arriba + abajo) / 2 / H - (0.02 * k) / H, zoom: (k * base) / H }
}
/** En la portada de un celular: entre el título y los botones, la más alta que se puede dibujar cabe entera. Si sobra lugar se queda
    con la cámara de la película, y así al acabar la apertura ni se mueve. */
const SOBRE = 1.75 // de la mira a la boca de la más alta, en unidades de la escena
const BAJO = 1.42 // y de la mira a la orilla de enfrente de su base
function enHueco() {
  const [W, H] = cuadro()
  const T = TOMAS.vertical.encuadre
  const base = Math.max(4.25, 3.5 / (W / H))
  const { arriba, abajo } = app.hueco || { arriba: 0.22 * H, abajo: 0.82 * H }
  const [y0, y1] = [arriba + 6, abajo - 14]
  const k = Math.min((H * T.zoom) / base, Math.max((y1 - y0) / (SOBRE + BAJO), H * 0.11))
  const mira = Math.min(y1 - BAJO * k, Math.max(y0 + SOBRE * k, (0.5 - T.y) * H)) // si de plano no cabe, manda la base
  return { x: T.x, y: 0.5 - mira / H, zoom: (k * base) / H }
}

export const ENCUADRE = {
  portada: () => (ancha() ? TOMAS.horizontal.encuadre : enHueco()),
  modelo: () => (ancha() ? { x: tope(0.36 - 0.13 * (innerWidth / innerHeight), 0.12, 0.2), y: 0.005, zoom: 1.08 } : enMedio()),
  // en el celular, lo que deja libre la hoja de controles
  taller: () => (ancha() ? (innerWidth < 900 ? { x: -0.29, y: 0.01, zoom: 0.9 } : { x: -0.16, y: 0, zoom: 1.06 }) : enMedio({ alto: 2.6, ancho: 2.6, arriba: innerWidth > 599 ? 96 : 66, abajo: Math.max(216, innerHeight - (document.getElementById('panel')?.offsetHeight || 560) + 10) })),
  gato: () => (ancha() ? { x: 0.1, y: 0, zoom: 1 } : { x: 0, y: 0.05, zoom: 1 }),
  regalo: () => (ancha() ? { x: 0.12, y: 0.02, zoom: 1.02 } : enHueco()),
  pedido: () => (ancha() ? { x: -0.2, y: 0, zoom: 0.96 } : { x: 0, y: 0.33, zoom: 0.62 }),
  buro: () => ({ x: 0, y: 0, zoom: 1.12 }),
}
export const VELO = {
  portada: () => (ancha() ? { izquierda: 0.5, fuerza: 0.8 } : { arriba: 0.3, abajo: 0.24, fuerza: 0.82 }),
  modelo: () => (ancha() ? { izquierda: 0.46, fuerza: 0.86 } : { abajo: 1 - (app.libre || innerHeight * 0.58) / cuadro()[1] + 0.07, fuerza: 0.93 }),
  taller: () => ({ arriba: 0.1, fuerza: 0.5 }),
  gato: () => ({ arriba: 0.1, fuerza: 0.4 }),
  regalo: () => (ancha() ? { izquierda: 0.5, fuerza: 0.8 } : { arriba: 0.24, abajo: 0.3, fuerza: 0.85 }),
  pedido: () => ({ arriba: 0.08, fuerza: 0.4 }),
  buro: () => ({ fuerza: 0 }),
}
/** Los números de la pared: qué tan separados de la lámpara, a qué altura y de qué tamaño. En un celular llegan hasta la orilla. */
export function lugarDelLetrero() {
  const [W, H] = cuadro()
  const { zoom } = ENCUADRE.modelo()
  const alto = Math.max(4.25, 3.5 / (W / H)) / zoom
  const lejos = 1 + PARED / (alto / 2 / TAN)
  if (ancha()) {
    const k = tope(W / H / 1.6, 0.74, 1.12)
    return [1.9 * k, 1.66, 0.9 * k, 1.2 * k]
  }
  const orilla = ((W / H) * alto * lejos) / 2
  const mitad = Math.min(0.92, orilla * 0.42)
  return [orilla - mitad * 0.98, 1.62, mitad, mitad / 0.75]
}
export { TOMAS }
