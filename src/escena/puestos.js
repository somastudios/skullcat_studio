/* Los lugares del gato de luz: cada lámpara prende un punto del sello. Aparte del 3D, para que la página los use sin cargarlo. */
import LUGARES from '../../datos/gato.json'

export { LUGARES }
export const E = 0.36 // un punto del sello, en unidades de la escena
export const TOTAL = LUGARES.length
export const ZONAS = { ojo: 'el ojo', colmillo: 'un colmillo', diente: 'un diente', nariz: 'la nariz', quijada: 'la quijada', frente: 'la frente', nuca: 'la nuca', cachete: 'un cachete' }
/** Dónde va la luz número `puesto` (desde 1), en la mesa. */
export const lugar = (puesto) => {
  const [x, y, zona] = LUGARES[(puesto - 1) % TOTAL]
  const vuelta = Math.floor((puesto - 1) / TOTAL) // si algún día se llena, las nuevas se paran junto a las primeras
  return { x: (x - 200) * E + vuelta * 1.3, z: (y - 172) * E + vuelta * 0.9, zona }
}
