/* La pieza de prueba en un archivo. También se descarga desde el panel, en Ajustes, Impresora.
   Uso: node herramientas/pieza.mjs [carpeta]     Deja pieza-de-prueba.stl */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import * as L from '../motor/index.js'

const carpeta = process.argv[2] || '.'
mkdirSync(carpeta, { recursive: true })
const p = L.piezaDePrueba()
const f = path.join(carpeta, 'pieza-de-prueba.stl')
writeFileSync(f, L.stl(p.malla, 'Skullcat Studio, pieza de prueba'))
console.log(`${f}: ${Math.round(p.ancho)} mm de ancho, ${p.alto} de alto.`)
console.log('Capa de 0.2, línea de 0.6, dos paredes, sin relleno y sin soportes. Cuenta desde abajo hasta la última rayita limpia:\n')
console.log('Escalón  Ángulo  Qué poner en Ajustes')
for (const e of p.escalones) console.log(`${String(e.n).padStart(4)}     ${e.angulo}°     ${e.cuelga} %`)
