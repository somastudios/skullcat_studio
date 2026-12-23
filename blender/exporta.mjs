/* Saca del motor y de la escena todo lo que Blender necesita, para que la película y la página sean el mismo lugar.
   Uso: node blender/exporta.mjs   (deja blender/datos/) */
import { writeFileSync } from 'node:fs'
import { CABLE, CAMPO, INCLINA, MIRA, pliego } from '../src/escena/index.js'
import * as L from '../motor/index.js'

const d = L.PRIMERA
const nu = 90 * 8
const nv = 460
const m = L.superficie(d, { nu, nv, relieve: true })
const c = m.silueta
const piel = new Float32Array(nu * (nv + 1))
for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) piel[j * nu + i] = L.piel(d, i / nu, c.s[j])
writeFileSync('blender/datos/pantalla.bin', Buffer.concat([Buffer.from(m.pos.buffer), Buffer.from(piel.buffer)]))
const linea = L.silueta(d, 220)
const hoja = pliego()
const col = L.colorDe(d.colores[0])
writeFileSync('blender/datos/escena.json', JSON.stringify({
  nu,
  nv: nv + 1,
  linea: Array.from(linea.r, (r, i) => [r / 100, (linea.y[i] - linea.y0) / 100]),
  alto: L.altoDe(d) / 100,
  altoBase: L.ALTO_BASE[d.base] / 100,
  pie: L.radioBase(d) / 100,
  foco: L.planea(d).foco,
  hoja,
  cable: CABLE,
  color: col,
  campo: CAMPO,
  inclina: INCLINA,
  mira: MIRA,
  // los mismos encuadres que src/pagina/encuadres.js para la portada
  tomas: { horizontal: { ancho: 1280, alto: 720, x: 0.12, y: 0.02, zoom: 1.02 }, vertical: { ancho: 720, alto: 1280, x: 0, y: -0.1, zoom: 1.12 } },
}))
console.log('listo', nu, nv, L.medidas(d), L.planea(d).modo)
