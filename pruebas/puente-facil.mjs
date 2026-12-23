/* El puente de doble clic: se descomprime el zip que da el panel, se abre, encuentra la impresora sola y queda conectado.
   Uso: node pruebas/puente-facil.mjs */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { busca, vecinas } from '../puente/busca.mjs'
import { simula } from '../puente/simulada.mjs'
import { empaca } from '../src/panel/puente.js'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const casa = mkdtempSync(path.join(tmpdir(), 'facil-'))
const CLAVE = 'puente_' + 'ab'.repeat(32)
// un panel de mentiras: nomás dice que sí a esa clave
const late = []
const panel = http.createServer(async (q, r) => {
  let t = ''
  for await (const c of q) t += c
  if (q.headers['x-puente'] !== CLAVE) return r.writeHead(401, { 'Content-Type': 'application/json' }).end('{"error":"Ese puente no está dado de alta"}')
  late.push(JSON.parse(t))
  r.writeHead(200, { 'Content-Type': 'application/json' }).end('null')
})
await new Promise((r) => panel.listen(0, '127.0.0.1', r))
const I = await simula()
let hijo
try {
  console.log('El zip')
  const archivos = {}
  for (const d of ['puente', 'motor']) for (const f of readdirSync(path.join(RAIZ, d))) if (/\.m?js$/.test(f)) archivos[`${d}/${f}`] = readFileSync(path.join(RAIZ, d, f), 'utf8')
  writeFileSync(path.join(casa, 'p.zip'), empaca(archivos, { clave: CLAVE, nube: `http://127.0.0.1:${panel.address().port}` }))
  execFileSync('unzip', ['-q', 'p.zip'], { cwd: casa })
  const D = path.join(casa, 'Puente de Skullcat')
  bien(existsSync(path.join(D, 'Abrir en Windows.bat')) && (statSync(path.join(D, 'Abrir en Mac.command')).mode & 0o111) !== 0, 'trae con qué abrirse en Windows y en Mac, ya con permiso')
  bien(JSON.parse(readFileSync(path.join(D, 'puente/config.json'), 'utf8')).clave === CLAVE && !existsSync(path.join(D, 'puente/simulada.mjs')), 'trae su clave puesta y nada de las pruebas')

  console.log('Encontrar la impresora')
  bien(vecinas({ a: [{ family: 'IPv4', address: '192.168.1.7', internal: false }], b: [{ family: 'IPv4', address: '127.0.0.1', internal: true }] }).length === 253, 'busca en la red del taller y no en otra')
  bien((await busca({ lista: ['127.0.0.1', '127.0.0.9'], puerto: I.puerto, web: I.web })).join() === '127.0.0.1', 'la reconoce por cómo contesta')

  console.log('La página')
  const { Asistente } = await import(pathToFileURL(path.join(D, 'puente/abre.mjs')).href)
  const a = await new Asistente({ puerto: 4799, red: { lista: ['127.0.0.1'], puerto: I.puerto, web: I.web }, di: () => {} }).abre()
  const U = 'http://127.0.0.1:4799'
  const pide = async (q, x = {}, h = {}) => { const r = await fetch(`${U}/${q}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(x) }); return { s: r.status, ...(await r.json().catch(() => ({}))) } }
  const e = await (await fetch(U + '/estado')).json()
  bien(e.panel && !e.impresora, 'ya sabe del panel y le falta la impresora')
  bien((await pide('busca')).halladas[0] === '127.0.0.1', 'la encuentra sola')
  bien(/código de acceso no es/.test((await pide('impresora', { ip: '127.0.0.1', codigo: 'otro' })).mal), 'con otro código dice cuál es el problema')
  const ya = await pide('impresora', { ip: '127.0.0.1', codigo: I.codigo })
  bien(ya.impresora && /4 rollos/.test(ya.dichos[0]?.t || ya.dichos.map((d) => d.t).join()), 'con el bueno se conecta y cuenta los rollos')
  bien(JSON.parse(readFileSync(path.join(D, 'puente/config.json'), 'utf8')).impresora.codigo === I.codigo, 'lo recuerda en esta computadora')
  bien((await pide('panel', { clave: 'x' }, { Origin: 'https://otra-pagina.com' })).s === 403, 'otra página abierta en el navegador no puede mandarle nada')
  bien(/no está completa/.test((await pide('panel', { clave: 'puente_1' })).mal), 'una clave cortada se nota')
  const html = await (await fetch(U)).text()
  bien(!/<script src|https?:\/\/(?!www\.elegoo\.com)/.test(html), 'la página no trae nada de afuera')
  a.p && (a.p.c.fuera = true)
  a.s.close()

  console.log('Con doble clic')
  hijo = spawn(process.execPath, ['puente/abre.mjs', '--callado'], { cwd: D })
  let dijo = ''
  hijo.stdout.on('data', (x) => (dijo += x))
  hijo.stderr.on('data', (x) => (dijo += x))
  for (let i = 0; i < 40 && !/abierto en/.test(dijo); i++) await new Promise((r) => setTimeout(r, 100))
  bien(/abierto en http:\/\/localhost:4747/.test(dijo) && (await (await fetch('http://127.0.0.1:4747/estado')).json()).impresora, 'abre solo con lo que trae el zip')
} finally {
  hijo?.kill()
  panel.close()
  rmSync(casa, { recursive: true, force: true })
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó')
process.exit(mal ? 1 : 0)
