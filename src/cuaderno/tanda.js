/* La carpeta donde viven las fotos de las hojas. Al construir el sitio lleva la huella de todas ellas (herramientas/sitio.mjs): si una cambia,
   cambia la carpeta. Así un celular que ya las tenía guardadas nunca enseña la de antes, ni le pone el gato nuevo encima de la foto vieja. */
export const FOTOS = './cuaderno/' + (typeof __TANDA__ === 'undefined' ? '' : __TANDA__)
