/* Saca del motor y de la escena todo lo que Blender necesita, para que la película y la página sean el mismo lugar.
   Uso: node blender/exporta.mjs   (deja blender/datos/) */
import { mkdirSync, writeFileSync } from 'node:fs'
import { CABLE, CAMPO, INCLINA, MIRA, pliego } from '../src/escena/index.js'
import { TOMAS } from '../src/pagina/tomas.js'
import * as L from '../motor/index.js'

mkdirSync('blender/datos', { recursive: true })
const NU = 90 * 8
const NV = 460
/** Una lámpara: su pared con todo y relieve, y lo que hace falta para alumbrarla. Todas con la misma cuadrícula, para que una se vuelva otra. */
function saca(id, d) {
  const m = L.superficie(d, { nu: NU, nv: NV, relieve: true })
  const c = m.silueta
  const piel = new Float32Array(NU * (NV + 1))
  for (let j = 0; j <= NV; j++) for (let i = 0; i < NU; i++) piel[j * NU + i] = L.piel(d, i / NU, c.s[j])
  writeFileSync(`blender/datos/${id}.bin`, Buffer.concat([Buffer.from(m.pos.buffer), Buffer.from(piel.buffer)]))
  const linea = L.silueta(d, 220)
  return {
    alto: L.altoDe(d) / 100,
    altoBase: L.ALTO_BASE[d.base] / 100,
    base: d.base,
    pie: L.radioBase(d) / 100,
    foco: L.planea(d).foco,
    textura: d.textura,
    color: L.colorDe(d.colores[0]),
    linea: Array.from(linea.r, (r, i) => [r / 100, (linea.y[i] - linea.y0) / 100]),
  }
}
const lamparas = Object.fromEntries([...L.MODELOS.map((m) => [m.id, m.diseno]), ['primera', L.PRIMERA]].map(([id, d]) => [id, saca(id, d)]))
writeFileSync('blender/datos/escena.json', JSON.stringify({
  nu: NU,
  nv: NV + 1,
  lamparas,
  colores: Object.fromEntries(L.COLORES.map((c) => [c.id, c])),
  hoja: pliego(),
  cable: CABLE,
  campo: CAMPO,
  inclina: INCLINA,
  mira: MIRA,
  tomas: Object.fromEntries(Object.entries(TOMAS).map(([k, t]) => [k, { ancho: t.ancho, alto: t.alto, ...t.encuadre }])),
}))
console.log('listo', NU, NV, Object.keys(lamparas).join(', '))
