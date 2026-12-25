/* Lo primero que corre en la computadora del estudio: trae la última versión del puente, la guarda y la mantiene viva
   Vive en una carpeta aparte (SKULLCAT_CASA) y no instala nada en el sistema. Si no hay internet abre la que ya tenía.
   Cuando el puente se cierra con 75 es que hay una versión nueva: se trae y se vuelve a abrir. Con 0, alguien lo cerró. */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const E = process.env
const casa = E.SKULLCAT_CASA || process.cwd()
const programa = path.join(casa, 'programa')
const config = path.join(casa, 'config.json')
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

mkdirSync(casa, { recursive: true })
let c = {}
try {
  c = JSON.parse(readFileSync(config, 'utf8'))
} catch {}
// lo que viene del panel le gana a lo guardado: si bajaron otro, es porque cambió. La impresora se queda como estaba
if (E.SKULLCAT_CLAVE) Object.assign(c, { clave: E.SKULLCAT_CLAVE, nube: E.SKULLCAT_NUBE || c.nube, sitio: E.SKULLCAT_SITIO || c.sitio })
writeFileSync(config, JSON.stringify(c, null, 2))

async function trae() {
  const r = await fetch(new URL('puente/programa.json', c.sitio), { signal: AbortSignal.timeout(30000), cache: 'no-store' })
  if (!r.ok) throw new Error(`El sitio contestó ${r.status}`)
  const p = await r.json()
  const marca = path.join(programa, 'version.txt')
  if (existsSync(marca) && readFileSync(marca, 'utf8') === p.version) return
  for (const [nombre, texto] of Object.entries(p.archivos)) {
    if (!/^(?:(?:puente|motor)\/[\w-]+\.m?js|package\.json)$/.test(nombre)) continue // nada fuera de su carpeta
    const f = path.join(programa, nombre)
    mkdirSync(path.dirname(f), { recursive: true })
    writeFileSync(f, texto)
  }
  writeFileSync(marca, p.version)
}

let callado = process.argv.includes('--callado')
for (let caidas = 0; ; ) {
  await trae().catch((e) => console.log(`No se pudo buscar la versión nueva: ${e.message}`))
  const abre = path.join(programa, 'puente/abre.mjs')
  if (!existsSync(abre)) {
    console.log('Todavía no baja el puente. Revisa el internet, se intenta otra vez en un momento.')
    await espera(15000)
    continue
  }
  const desde = Date.now()
  const codigo = await new Promise((r) => spawn(process.execPath, [abre, ...(callado ? ['--callado'] : [])], { cwd: casa, env: { ...E, SKULLCAT_CASA: casa }, stdio: 'inherit' }).on('close', r).on('error', () => r(1)))
  if (codigo === 0) break
  callado = true // la página ya está abierta, que no salga otra
  if (codigo === 75) continue
  caidas = Date.now() - desde > 60000 ? 1 : caidas + 1
  if (caidas > 20) break
  await espera(Math.min(60000, 3000 * caidas))
}
process.exit(0)
