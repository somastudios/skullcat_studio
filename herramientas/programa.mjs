/* El puente, en un solo paquete: lo que baja la computadora del estudio. Sale del mismo código que el panel, así nunca se desfasan. */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const raiz = path.resolve(import.meta.dirname, '..')
export function programa() {
  const archivos = { 'package.json': '{ "type": "module", "private": true }\n' }
  for (const [d, si] of [['motor', /\.js$/], ['puente', /\.mjs$/]]) for (const f of readdirSync(path.join(raiz, d)).sort()) if (si.test(f) && !/simulada|arranca/.test(f)) archivos[`${d}/${f}`] = readFileSync(path.join(raiz, d, f), 'utf8')
  return { version: createHash('sha256').update(JSON.stringify(archivos)).digest('hex').slice(0, 12), archivos }
}
/** Lo que el sitio sirve en puente/. */
export function lados() {
  const p = programa()
  return { 'programa.json': JSON.stringify(p), 'version.txt': p.version, 'arranca.mjs': readFileSync(path.join(raiz, 'puente/arranca.mjs'), 'utf8'), 'conecta.sh': readFileSync(path.join(raiz, 'puente/conecta.sh'), 'utf8') }
}
