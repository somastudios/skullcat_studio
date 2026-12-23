/* Las cinco del estudio, hechas a ojo sobre sus fotos y con las medidas de su tienda.
   En la base de datos vive lo que cambia (precio, colores a la venta, existencias); aquí, la forma. */
import { desdeVieja, sanea } from './lampara.js'

const vieja = (x) => sanea(desdeVieja(x))
export const MODELOS = [
  { id: 'mod-01', nombre: 'MOD 01', precio: 30000, colores: ['purpura', 'rosa', 'gris', 'azul'], dice: 'Alta, con los pliegues torcidos para un lado.', fotos: ['mod01-gris-completa', 'mod01-gris-detalle', 'mod01-rosa-completa', 'mod01-rosa-detalle'], diseno: vieja({ perfil: [51, 55, 59, 62, 64, 65, 64, 62, 60, 60, 62, 64, 65, 64, 62, 60], alto: 225, lados: 4, onda: 0.13, giro: 150, pliegue: 1, textura: 'tejida', densidad: 96, relieve: 1.2, color: 'rosa', base: 'disco' }) },
  { id: 'mod-02', nombre: 'MOD 02', precio: 30000, colores: ['azul', 'gris', 'rosa', 'purpura'], dice: 'Redonda y de gajos. Avienta rayas de luz a la mesa.', fotos: ['mod02-completa', 'mod02-detalle-1', 'mod02-detalle-2'], diseno: vieja({ perfil: [60, 77, 86, 90, 92, 93, 93, 93, 93, 93, 93, 92, 90, 87, 80, 68], alto: 170, lados: 0, onda: 0, giro: 0, pliegue: 0, textura: 'gajo', densidad: 44, relieve: 2.1, color: 'purpura', base: 'cilindro' }) },
  { id: 'mod-03', nombre: 'MOD 03', precio: 30000, colores: ['purpura', 'rosa', 'gris', 'azul'], dice: 'Puras ondas, parada en tres patas.', fotos: ['mod03-azul-completa', 'mod03-azul-detalle', 'mod03-gris-completa', 'mod03-gris-detalle'], diseno: vieja({ perfil: [52, 64, 71, 69, 61, 57, 63, 71, 72, 64, 58, 63, 71, 74, 71, 60], alto: 192, lados: 5, onda: 0.13, giro: 18, pliegue: 0, textura: 'costilla', densidad: 96, relieve: 1.5, color: 'azul', base: 'patas' }) },
  { id: 'mod-04', nombre: 'MOD 04', precio: 40000, colores: ['blanco', 'naranja'], dice: 'De cintura angosta, y va girando conforme sube.', fotos: ['mod04-naranja-completa', 'mod04-naranja-detalle-1', 'mod04-naranja-detalle-2'], diseno: vieja({ perfil: [56, 60, 62, 62, 60, 57, 54, 52, 51, 52, 54, 57, 60, 62, 62, 60], alto: 200, lados: 4, onda: 0.11, giro: 66, pliegue: 0, textura: 'tejida', densidad: 88, relieve: 1.2, color: 'naranja', base: 'bloque' }) },
  { id: 'mod-05', nombre: 'MOD 05', precio: 45000, colores: ['naranja', 'blanco'], dice: 'Tres anillos encimados. Es la más alta de las cinco.', fotos: ['mod05-naranja-completa-1', 'mod05-naranja-completa-2', 'mod05-naranja-detalle'], diseno: vieja({ perfil: [76, 93, 99, 99, 93, 72, 93, 99, 99, 93, 72, 93, 99, 99, 93, 76], alto: 170, lados: 3, onda: 0.04, giro: 0, pliegue: 0, textura: 'tejida', densidad: 110, relieve: 1.2, color: 'naranja', base: 'cono' }) },
]

/** La que dibuja la chispa en la intro y la que está puesta cuando abres la página. */
export const PRIMERA = sanea({
  linea: [[60, 0, 0], [78, 22, 0], [92, 52, 0], [93, 76, 0], [78, 106, 0], [59, 132, 0], [54, 150, 0], [57, 168, 0], [68, 186, 0]],
  lados: 0,
  textura: 'tejida',
  densidad: 90,
  relieve: 1.35,
  colores: ['naranja'],
  base: 'cilindro',
})
