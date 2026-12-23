/* Dónde queda la lámpara en la pantalla y qué se oscurece para que se lea el texto */
import { ancha } from './util.js'

export const ENCUADRE = {
  portada: () => (ancha() ? { x: 0.12, y: 0.02, zoom: 1.02 } : innerHeight < 800 ? { x: 0, y: -0.075, zoom: 1.1 } : innerWidth > 599 ? { x: 0, y: -0.07, zoom: 1.12 } : { x: 0, y: -0.015, zoom: 1.34 }),
  modelo: () => (ancha() ? { x: 0.19, y: 0, zoom: 1.06 } : innerWidth > 599 ? { x: 0, y: 0.185, zoom: 0.8 } : innerHeight < 700 ? { x: 0.01, y: 0.235, zoom: 0.68 } : innerHeight < 800 ? { x: 0.02, y: 0.2, zoom: 0.84 } : { x: 0.025, y: 0.172, zoom: 1.08 }),
  hoy: () => (ancha() ? { x: 0.19, y: 0, zoom: 1.06 } : innerWidth > 599 ? { x: 0, y: 0.215, zoom: 0.72 } : innerHeight < 700 ? { x: 0.04, y: 0.255, zoom: 0.62 } : { x: 0.025, y: 0.232, zoom: 0.8 }),
  taller: () => (ancha() ? { x: -0.16, y: 0, zoom: 1.06 } : innerWidth > 599 ? { x: 0.01, y: 0.26, zoom: 0.74 } : innerHeight < 800 ? { x: 0.02, y: 0.3, zoom: 0.7 } : { x: 0.02, y: 0.292, zoom: 0.86 }),
  gato: () => (ancha() ? { x: 0.1, y: 0, zoom: 1 } : { x: 0, y: 0.05, zoom: 1 }),
  regalo: () => (ancha() ? { x: 0.12, y: 0.02, zoom: 1.02 } : { x: 0, y: 0.03, zoom: 1.16 }),
  pedido: () => (ancha() ? { x: -0.2, y: 0, zoom: 0.96 } : { x: 0, y: 0.33, zoom: 0.62 }),
  buro: () => ({ x: 0, y: 0, zoom: 1.12 }),
}
export const VELO = {
  portada: () => (ancha() ? { izquierda: 0.5, fuerza: 0.8 } : { arriba: 0.3, abajo: 0.24, fuerza: 0.82 }),
  modelo: () => (ancha() ? { izquierda: 0.62, fuerza: 0.88 } : { abajo: 0.56, fuerza: 0.95 }),
  hoy: () => (ancha() ? { izquierda: 0.62, fuerza: 0.88 } : { abajo: 0.62, fuerza: 0.95 }),
  taller: () => ({ arriba: 0.1, fuerza: 0.5 }),
  gato: () => ({ arriba: 0.1, fuerza: 0.4 }),
  regalo: () => (ancha() ? { izquierda: 0.5, fuerza: 0.8 } : { arriba: 0.24, abajo: 0.3, fuerza: 0.85 }),
  pedido: () => ({ arriba: 0.08, fuerza: 0.4 }),
  buro: () => ({ fuerza: 0 }),
}
/** Las dos tomas de la película, las mismas de blender/exporta.mjs */
export const TOMAS = {
  horizontal: { ancho: 1280, alto: 720, encuadre: { x: 0.12, y: 0.02, zoom: 1.02 }, gato: { x: -2.62, y: 2.39, tam: 3 } },
  vertical: { ancho: 720, alto: 1280, encuadre: { x: 0, y: -0.1, zoom: 1.12 }, gato: { x: -0.01, y: 3.68, tam: 2.94 } },
}
