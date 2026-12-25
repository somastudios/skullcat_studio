/* Las cinco del estudio, medidas sobre sus fotos: puestas encima, su orilla cae donde la de verdad (lo revisa pruebas/parecido.mjs). El alto es
   el de su tienda. En la base de datos vive lo que cambia (precio, colores a la venta, existencias); aquí, la forma. */
import { sanea } from './lampara.js'
import { PLANTAS } from './trazo.js'

export const MODELOS = [
  // ocho pliegues que bajan hacia la derecha y se borran en el pie y en la boca
  { id: 'mod-01', nombre: 'MOD 01', precio: 30000, colores: ['purpura', 'rosa', 'gris', 'azul'], dice: 'Delgada, con los pliegues torcidos.', fotos: ['mod01-gris-completa', 'mod01-gris-detalle', 'mod01-rosa-completa', 'mod01-rosa-detalle'], diseno: sanea({ linea: [[52, 0], [59.5, 29.5], [64, 63], [55, 103.5], [61, 144], [68, 180], [64, 207], [62, 225]], lados: 8, marca: 0.38, giro: -123, pliegue: 1, textura: 'tejida', densidad: 72, relieve: 1.35, colores: ['rosa'], base: 'disco' }) },
  { id: 'mod-02', nombre: 'MOD 02', precio: 30000, colores: ['azul', 'gris', 'rosa', 'purpura'], dice: 'Redonda y de gajos. Avienta rayas de luz a la mesa.', fotos: ['mod02-completa', 'mod02-detalle-1', 'mod02-detalle-2'], diseno: sanea({ perfil: [60, 77, 86, 90, 92, 93, 93, 93, 93, 93, 93, 92, 90, 87, 80, 68], alto: 170, lados: 0, marca: 0, giro: 0, pliegue: 0, textura: 'gajo', densidad: 44, relieve: 2.1, colores: ['purpura'], base: 'cilindro' }) },
  // seis lóbulos bien hondos, cada uno con tres panzas
  { id: 'mod-03', nombre: 'MOD 03', precio: 30000, colores: ['purpura', 'rosa', 'gris', 'azul'], dice: 'Puras ondas y patas flacas.', fotos: ['mod03-azul-completa', 'mod03-azul-detalle', 'mod03-gris-completa', 'mod03-gris-detalle'], diseno: sanea({ linea: [[52, 0], [64.5, 13], [70, 25.5], [68.5, 38.5], [62.5, 51], [59.5, 64], [64, 77], [70, 89.5], [70.5, 102.5], [64.5, 115], [59.5, 128], [63.5, 141], [69.5, 153.5], [71.5, 166.5], [69, 179], [55, 192]], lados: 6, marca: 1, giro: -12, pliegue: 0, textura: 'costilla', densidad: 120, relieve: 1.5, colores: ['azul'], base: 'patas' }) },
  // una caja cuadrada torcida poco más de un cuarto de vuelta, con el filo de arriba matado
  { id: 'mod-04', nombre: 'MOD 04', precio: 40000, colores: ['blanco', 'naranja'], dice: 'Cuadrada, de cintura angosta y toda torcida.', fotos: ['mod04-naranja-completa', 'mod04-naranja-detalle-1', 'mod04-naranja-detalle-2'], diseno: sanea({ linea: [[67, 0], [76, 7, 1], [74.5, 40], [73, 72], [72.5, 100], [73, 128], [74.5, 160], [76, 193.5, 1], [67.5, 200]], planta: PLANTAS.cuadrada(), marca: 1, giro: -96, pliegue: 0, textura: 'tejida', densidad: 100, relieve: 1.2, colores: ['naranja'], base: 'bloque' }) },
  // tres rollos triangulares. El doblez entre uno y otro se inclina 58°, menos de lo que ya les sale
  { id: 'mod-05', nombre: 'MOD 05', precio: 45000, colores: ['naranja', 'blanco'], dice: 'Triangular, de tres anillos encimados. Es la más alta.', fotos: ['mod05-naranja-completa-1', 'mod05-naranja-completa-2', 'mod05-naranja-detalle'], diseno: sanea({ linea: [[74.5, 0], [81, 5.5], [86.5, 12.5], [91, 27.5], [87, 43], [82.5, 50], [76.5, 55.5, 1], [82.5, 61], [87, 68], [91, 83], [87, 98], [82.5, 105], [76.5, 110.5, 1], [82.5, 116], [87, 123], [91, 138.5], [86.5, 153.5], [81, 160.5], [74.5, 166]], planta: PLANTAS.triangulo(), marca: 1, giro: 0, pliegue: 0, textura: 'tejida', densidad: 120, relieve: 1.2, colores: ['naranja'], base: 'cono' }) },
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
