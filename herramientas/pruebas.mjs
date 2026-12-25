/* Corre al mismo tiempo las pruebas que no abren navegador, y enseña cómo salió cada una en orden. Es lo de antes de cada commit. */
import { spawn } from 'node:child_process'
import { cpus } from 'node:os'

const PRUEBAS = [
  ['--no-warnings', 'pruebas/puente.mjs'], ['pruebas/gcode.mjs'], ['--no-warnings', 'pruebas/puente-facil.mjs'], ['herramientas/sql_lab.mjs', 'supabase/migrations', '--pruebas', 'pruebas/base.sql'], ['pruebas/motor.mjs'], ['pruebas/personaliza.mjs'],
  ['--no-warnings', 'pruebas/servidor.mjs'], ['pruebas/respaldo.mjs'], ['pruebas/panel.mjs'], ['pruebas/compas.mjs'], ['pruebas/parecido.mjs'],
]
const t0 = Date.now()
const corre = (a) => new Promise((listo) => {
  let t = ''
  const p = spawn(process.execPath, a, { stdio: ['ignore', 'pipe', 'pipe'] })
  for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (t += x))
  p.on('close', (c) => listo({ a, t, c }))
})
const cola = PRUEBAS.map((a, i) => [a, i])
const R = []
await Promise.all(Array.from({ length: Math.max(2, Math.min(4, cpus().length)) }, async () => {
  while (cola.length) {
    const [a, i] = cola.shift()
    R[i] = await corre(a)
  }
}))
for (const { a, t } of R) console.log(`\n── ${a.find((x) => /mjs$/.test(x))}\n${t.trim()}`)
const malas = R.filter((r) => r.c)
console.log(malas.length ? `\nFallaron: ${malas.map((r) => r.a.find((x) => /mjs$/.test(x))).join(', ')}` : `\nTodas las pruebas pasaron en ${((Date.now() - t0) / 1000).toFixed(0)} s.`)
process.exit(malas.length ? 1 : 0)
