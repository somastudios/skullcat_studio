/* Los lugares del gato de luz: cada lámpara prende un punto del sello. Aparte del 3D, para que la página los use sin cargarlo. */
import LUGARES from '../../datos/gato.json'

export { LUGARES }
export const E = 0.36 // un punto del sello, en unidades de la escena
export const TOTAL = LUGARES.length
export const ZONAS = { ojo: 'el ojo', colmillo: 'un colmillo', diente: 'un diente', nariz: 'la nariz', quijada: 'la quijada', frente: 'la frente', nuca: 'la nuca', cachete: 'un cachete' }
/** El sello se llena con 729. La que sigue ya es la primera del segundo gato. */
export const cualGato = (puesto) => Math.ceil(puesto / TOTAL)
export const enSuGato = (puesto) => ((puesto - 1) % TOTAL) + 1
export const nombreGato = (n) => (['primer', 'segundo', 'tercer', 'cuarto', 'quinto'][n - 1] ? `${['primer', 'segundo', 'tercer', 'cuarto', 'quinto'][n - 1]} Skullcat` : `Skullcat número ${n}`)
/** Dónde va la luz número `puesto` (desde 1), en la mesa. */
export const lugar = (puesto) => {
  const [x, y, zona] = LUGARES[(puesto - 1) % TOTAL]
  return { x: (x - 200) * E, z: (y - 172) * E, zona }
}
