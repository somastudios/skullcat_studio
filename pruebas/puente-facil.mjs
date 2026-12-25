/* Conectar la impresora como lo hace alguien que no sabe de esto: pega una línea o abre un archivo, y lo demás pasa solo.
   Corre de verdad el instalador del sistema en que esté contra un sitio y un panel de mentiras: aquí el de Linux, y en GitHub también el de
   Windows y el de Mac (.github/workflows/puente.yml).     Uso: node pruebas/puente-facil.mjs */
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { lados } from '../herramientas/programa.mjs'
import { busca, llama, vecinas } from '../puente/busca.mjs'
import { simula } from '../puente/simulada.mjs'
import { NODO, paraMac, paraWindows } from '../src/panel/puente.js'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const hasta = async (f, ms = LINUX ? 12000 : 60000) => {
  for (const t = Date.now(); Date.now() - t < ms; await espera(80)) {
    const x = await Promise.resolve().then(f).catch(() => null)
    if (x) return x
  }
  return null
}
const casa = mkdtempSync(path.join(tmpdir(), 'facil-'))
const WIN = process.platform === 'win32'
const LINUX = process.platform === 'linux'
const [CLAVE, OTRA] = ['ab', 'cd'].map((x) => 'puente_' + x.repeat(32))
// un sitio y un panel de mentiras. El panel solo le contesta a la última clave que dio
const late = []
let vale = CLAVE
let archivos = lados()
const S = http.createServer(async (q, r) => {
  let t = ''
  for await (const c of q) t += c
  const f = /^\/puente\/([\w.]+)$/.exec(q.url)?.[1]
  if (f) return r.writeHead(archivos[f] ? 200 : 404).end(archivos[f] || '')
  if (q.headers['x-puente'] !== vale) return r.writeHead(401, { 'Content-Type': 'application/json' }).end('{"error":"Ese puente no está dado de alta"}')
  late.push(JSON.parse(t))
  r.writeHead(200, { 'Content-Type': 'application/json' }).end('null')
})
await new Promise((r) => S.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${S.address().port}`
const I = await simula()
const U = 'http://127.0.0.1:4747'
const pide = async (q, x = {}, h = {}) => { const r = await fetch(`${U}/${q}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(x) }); return { s: r.status, ...(await r.json().catch(() => ({}))) } }
const estado = async () => (await fetch(U + '/estado')).json()
try {
  console.log('Encontrar la impresora')
  const [ella] = await llama({ puerto: I.aviso, a: ['127.0.0.1'], ms: 500 })
  bien(ella?.nombre === 'Centauri del taller' && ella.modelo === 'Elegoo Centauri 2' && ella.serie === I.serie && ella.pideCodigo && ella.soloLan, 'contesta quién es, si pide código y si está en «Solo LAN»')
  bien(vecinas({ a: [{ family: 'IPv4', address: '192.168.1.7', internal: false }], b: [{ family: 'IPv4', address: '127.0.0.1', internal: true }] }).length === 253, 'busca en la red del taller y no en otra')
  const [tocada] = await busca({ aviso: null, lista: ['127.0.0.1', '127.0.0.9'], puerto: I.puerto, web: I.web })
  bien(tocada?.ip === '127.0.0.1' && tocada.pideCodigo, 'si la red no deja pasar el aviso, la encuentra tocando puertas')

  console.log('Instalarlo')
  // en Windows la carpeta la decide el archivo; en los otros se dice cuál. Con espacios y acentos, como el nombre de cualquiera
  // y detrás de un atajo, como en Mac: ahí /var es /private/var, y por eso una vez no abría
  if (!WIN) {
    mkdirSync(path.join(casa, 'de verdad'))
    symlinkSync(path.join(casa, 'de verdad'), path.join(casa, 'atajo'))
  }
  const local = path.join(casa, WIN ? '' : 'atajo', 'con espacios y acentós')
  const donde = WIN ? path.join(local, 'Skullcat') : local
  mkdirSync(local, { recursive: true })
  const abre = path.join(casa, 'bin')
  mkdirSync(abre)
  if (LINUX) { // aquí ya está Node: lo demás se baja. En Windows y Mac se baja todo, como a cualquiera
    mkdirSync(path.join(donde, 'node/bin'), { recursive: true })
    symlinkSync(process.execPath, path.join(donde, 'node/bin/node'))
  }
  for (const n of ['xdg-open', 'open']) {
    writeFileSync(path.join(abre, n), `#!/bin/sh\necho "$1" >> "${casa}/abrio.txt"\n`)
    chmodSync(path.join(abre, n), 0o755)
  }
  const E = { ...process.env, ...(WIN ? { LOCALAPPDATA: local, APPDATA: path.join(casa, 'roaming') } : { SKULLCAT_CASA: donde, HOME: path.join(casa, 'yo'), PATH: `${abre}:${process.env.PATH}`, XDG_CONFIG_HOME: path.join(casa, 'config') }) }
  const corre = (q, a) => new Promise((r) => { let t = ''; const p = spawn(q, a, { env: E, cwd: casa, stdio: ['ignore', 'pipe', 'pipe'], windowsVerbatimArguments: true }); for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (t += x)); p.on('close', (c) => r({ c, t })) })
  const pega = (clave) => {
    const x = { clave, nube: base, sitio: base + '/' }
    if (!WIN) return corre('bash', ['-c', paraMac(x)])
    writeFileSync(path.join(casa, 'Conectar la impresora.bat'), paraWindows(x))
    return corre('cmd.exe', ['/d', '/c', '"Conectar la impresora.bat"'])
  }
  const t0 = Date.now()
  const uno = await pega(CLAVE)
  bien(uno.c === 0 && /Ya puedes cerrar esta ventana/.test(uno.t), `${WIN ? 'se abre el archivo' : 'se pega una línea'} y dice que ya se puede cerrar`)
  if (uno.c) console.log(uno.t)
  const q = await hasta(estado)
  bien(q?.panel && !q.impresora, `a los ${((Date.now() - t0) / 1000).toFixed(1)} segundos la página ya está abierta y conectada con el panel`)
  if (!q) console.log(await readFileSync(path.join(donde, 'puente.log'), 'utf8'))
  if (!WIN) bien(await hasta(() => /localhost:4747/.test(readFileSync(path.join(casa, 'abrio.txt'), 'utf8'))), 'y se abre sola en el navegador')
  const c = () => JSON.parse(readFileSync(path.join(donde, 'config.json'), 'utf8'))
  bien(c().clave === CLAVE && !existsSync(path.join(donde, 'programa/puente/simulada.mjs')), 'trae su clave puesta y nada de las pruebas')

  console.log('La página')
  bien(/Falta dónde está/.test((await pide('impresora', {})).mal), 'sin dirección dice qué falta')
  writeFileSync(path.join(donde, 'config.json'), JSON.stringify({ ...c(), prueba: true }))
  bien((await pide('panel', { clave: 'x' }, { Origin: 'https://otra-pagina.com' })).s === 403, 'otra página abierta en el navegador no puede mandarle nada')
  bien(/no está completa/.test((await pide('panel', { clave: 'puente_1' })).mal), 'una clave cortada se nota')
  bien(!/<script src|https?:\/\//.test(await (await fetch(U)).text()), 'la página no trae nada de afuera')

  console.log('Conectarse')
  const { Asistente, textoDeArranque } = await import('../puente/abre.mjs')
  const con = path.join(casa, 'suelto.json')
  writeFileSync(con, JSON.stringify({ clave: CLAVE, nube: base }))
  const a = new Asistente({ config: con, puerto: 4799, red: { aviso: { puerto: I.aviso, a: ['127.0.0.1'], ms: 400 }, puerto: I.puerto, web: I.web }, di: () => {} })
  const h = async (k, x) => a.hace(k, x).catch((e) => ({ mal: e.message }))
  await h('busca')
  bien(/Falta el código/.test((await h('impresora', { ip: '127.0.0.1' })).mal), 'si pide código y no lo pones, lo dice')
  bien(/código de acceso no es/.test((await h('impresora', { ip: '127.0.0.1', codigo: 'otro' })).mal), 'con otro código dice cuál es el problema')
  I.S.soloLan = 0
  await h('busca')
  bien(/Solo LAN/.test((await h('impresora', { ip: '127.0.0.1', codigo: I.codigo })).mal), 'en modo nube dice qué botón prender en la impresora')
  I.S.soloLan = 1
  await h('busca')
  I.S.muchos = true
  bien(/muchos programas/.test((await h('impresora', { ip: '127.0.0.1', codigo: I.codigo })).mal), 'si ya hay muchos conectados, dice qué cerrar')
  I.S.muchos = false
  I.S.pideCodigo = 0
  await h('busca')
  const ya = await h('impresora', { ip: '127.0.0.1' })
  bien(ya.impresora && ya.nombre === 'Centauri del taller' && ya.corriendo && ya.dichos.some((d) => /4 rollos/.test(d.t)), 'si la impresora no pide código, se conecta sin escribir nada')
  bien(JSON.parse(readFileSync(con, 'utf8')).impresora.serie === I.serie, 'la recuerda por su número de serie')
  // el módem le dio otra dirección
  a.p.i?.cierra()
  a.p.i = null
  a.p.c.impresora = { ...a.p.c.impresora, ip: '127.0.0.9', serie: I.serie }
  bien((await a.p.impresora()).ip === '127.0.0.1' && a.c.impresora.ip === '127.0.0.1', 'si cambia de lugar en la red, la vuelve a encontrar')
  a.p.i.cierra()
  a.p.nube = async () => { throw Object.assign(new Error('fin'), { fuera: true }) }

  console.log('Lo demás pasa solo')
  archivos = { ...archivos, 'programa.json': JSON.stringify({ ...JSON.parse(archivos['programa.json']), version: 'aaaaaaaaaaaa' }), 'version.txt': 'aaaaaaaaaaaa' }
  vale = OTRA
  const dos = await pega(OTRA)
  bien(dos.c === 0 && (await hasta(() => readFileSync(path.join(donde, 'programa/version.txt'), 'utf8') === 'aaaaaaaaaaaa')), 'si se conecta otra vez, trae la versión nueva')
  bien(c().clave === OTRA && (await hasta(async () => (await estado()).nacio > q.nacio)), 'le deja el lugar al nuevo, con la clave nueva')
  bien((await pide('cierra')).cerrado && (await hasta(async () => !(await estado().then(() => true, () => false)))), 'y se puede cerrar desde su página')
  await espera(3500)
  bien(!(await estado().then(() => true, () => false)), 'cerrado se queda cerrado')
  // lo que Windows corre solo al prender: el mismo texto, desde donde lo buscaría
  if (WIN) {
    writeFileSync(path.join(casa, 'al prender.bat'), textoDeArranque('win32', path.join(donde, 'node', 'node.exe'), donde))
    await corre('cmd.exe', ['/d', '/c', '"al prender.bat"'])
    bien((await hasta(estado, 30000))?.panel, 'y al prender la computadora se abre solo, sin preguntar')
    await pide('cierra')
    await espera(1500)
  }
  bien(textoDeArranque('win32', 'C:\\n o\\node.exe', 'C:\\Users\\Ñoño\\Skullcat').includes("-ArgumentList 'arranca.mjs','--callado'") && /RunAtLoad/.test(textoDeArranque('darwin', '/a b/node', '/a b')) && /Exec=env/.test(textoDeArranque('linux', '/n', '/c')), 'sabe abrirse solo al prender la computadora, en Windows, Mac y Linux')

  console.log('El de Windows')
  const w = paraWindows({ clave: CLAVE, nube: 'https://x.supabase.co', sitio: 'https://y.mx/z/' })
  const lineas = w.split('\r\n')
  bien(!/[^\r]\n/.test(w) && /^[\x00-\x7f]*$/.test(w), 'renglones y letras que Windows entiende')
  bien(w.includes(`SKULLCAT_CLAVE=${CLAVE}"`) && w.includes('SKULLCAT_SITIO=https://y.mx/z/"') && /^[0-9a-f]{64}$/.test(NODO.huella) && w.includes(NODO.huella), 'lleva la clave, y revisa que lo que baja sea lo que dice Node')
  bien([...w.matchAll(/goto (\w+)/g)].every((m) => lineas.includes(':' + m[1])), 'cada salto llega a algún lado')
} finally {
  await pide('cierra').catch(() => {})
  S.closeAllConnections()
  S.close()
  I.cierra()
  await espera(300)
  try {
    rmSync(casa, { recursive: true, force: true })
  } catch {} // en Windows el navegador se queda con sus archivos abiertos
}
console.log(mal ? `\n${mal} fallas` : '\nTodo pasó')
process.exit(mal ? 1 : 0)
