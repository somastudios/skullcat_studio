/* Las direcciones del sitio, en un solo lugar.
   VITE_INDICE=index.html sirve para los lugares donde el servidor no abre solo la carpeta. */
const IND = import.meta.env?.VITE_INDICE || ''
/** La raíz del sitio, desde cualquiera de sus páginas. */
export const raizDe = (aqui = location.href) => aqui.split(/[?#]/)[0].replace(/(?:(?:sigue|l|panel|presenta|letras)\/)?(?:index\.html)?$/, '')
export const ligaSigue = (token, { raiz = raizDe(), mas = '' } = {}) => `${raiz}sigue/${IND}?t=${token}${mas}`
export const ligaInicio = (mas = '') => raizDe() + IND + mas
export const ligaLetras = (cual = '') => `${raizDe()}letras/${IND}${cual}`
/** Una liga que dice de dónde llegó quien la abre: la de un café, la de una historia. */
export const ligaDesde = (de, raiz = raizDe()) => `${raiz}${IND}?de=${de}`
