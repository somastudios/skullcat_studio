/* La página de esta computadora que conecta el panel con la impresora
   La primera vez pregunta lo único que no puede averiguar, el código que sale en la pantalla de la impresora, y si la impresora no pide
   código ni eso. Después se queda contando qué está pasando. Nadie de afuera la puede abrir: solo contesta aquí. */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { homedir, platform } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { busca } from './busca.mjs'
import { Elegoo } from './elegoo.mjs'
import { encuentra } from './laminador.mjs'
import { Puente } from './puente.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const CASA = process.env.SKULLCAT_CASA || AQUI
const PUERTO = 4747
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export class Asistente {
  constructor({ config = path.join(CASA, 'config.json'), puerto = PUERTO, red = {}, di = console.log, alMorir = () => {} } = {}) {
    Object.assign(this, { config, puerto, red, di, alMorir, dichos: [], estado: {}, corriendo: false, halladas: null, nacio: Date.now() })
    this.c = existsSync(config) ? JSON.parse(readFileSync(config, 'utf8')) : {}
  }
  guarda() {
    writeFileSync(this.config, JSON.stringify(this.c, null, 2))
  }
  dice(t) {
    this.dichos.unshift({ t, h: new Date().toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) })
    this.dichos.length = Math.min(this.dichos.length, 40)
    this.di(t)
  }
  /** Qué falta para poder imprimir. */
  cuadro() {
    let l = null
    try {
      l = encuentra(this.c.laminador)
    } catch {}
    const { ip = '', nombre = '', modelo = '' } = this.c.impresora || {}
    return { nacio: this.nacio, panel: Boolean(this.c.clave), impresora: Boolean(this.c.impresora), ip, nombre, modelo, laminador: Boolean(l && l.tipo !== 'prusa'), corriendo: this.corriendo, estado: this.estado, dichos: this.dichos.slice(0, 12), sola: existsSync(arranque()) }
  }
  async hace(que, x) {
    if (que === 'busca') return { halladas: (this.halladas = await busca(this.red)) }
    if (que === 'cierra') {
      setTimeout(() => this.alMorir(0), 150)
      return { cerrado: true }
    }
    if (que === 'panel') {
      const clave = String(x.clave || '').trim()
      if (!/^puente_[0-9a-f]{64}$/.test(clave)) throw new Error('Esa clave no está completa. Cópiala otra vez del panel.')
      await new Puente({ ...this.c, clave }).nube('late', { estado: {} })
      this.c.clave = clave
      this.guarda()
    }
    if (que === 'impresora') {
      const ip = String(x.ip || '').trim()
      if (!ip) throw new Error('Falta dónde está la impresora. En su pantalla, en Red, sale su dirección.')
      const vista = this.halladas?.find((h) => h.ip === ip)
      if (vista && !vista.soloLan) throw new Error('La impresora está en modo nube y así no nos deja entrar. En su pantalla: Ajustes, Red, prende «Solo LAN».')
      const i = { ip, codigo: String(x.codigo || '').trim(), ...(this.red.puerto && { puerto: this.red.puerto, web: this.red.web }) }
      if (!i.codigo && vista?.pideCodigo) throw new Error('Falta el código que sale en la pantalla de la impresora.')
      const e = await new Elegoo(i).conecta()
      const s = await e.estado()
      const rollos = await e.rollos()
      const primera = !this.c.impresora
      this.c.impresora = { ...i, serie: e.serie, nombre: vista?.nombre || '', modelo: vista?.modelo || '' }
      e.cierra()
      this.guarda()
      this.dice(`La impresora contesta. ${rollos.length ? `Trae ${rollos.length} ${rollos.length === 1 ? 'rollo' : 'rollos'} en el CANVAS.` : 'No trae rollos en el CANVAS.'}`)
      this.estado = s
      if (primera && process.env.SKULLCAT_CASA) sola(true) // para imprimir desde el celular, esto tiene que estar abierto. Se quita abajo en la página
    }
    if (que === 'sola') sola(x.si)
    this.arranca()
    return this.cuadro()
  }
  /** Con todo listo, empieza a preguntarle al panel. */
  arranca() {
    if (this.corriendo || !this.c.clave || !this.c.impresora) return
    this.corriendo = true
    const p = (this.p = new Puente({ carpeta: path.join(CASA, 'trabajos'), ...this.c }, (t) => this.dice(t)))
    p.busca = () => busca(this.red)
    p.alMudarse = () => {
      this.c.impresora.ip = p.c.impresora.ip
      this.guarda()
      this.dice('La impresora cambió de lugar en la red. Ya la encontramos.')
    }
    const late = p.nube.bind(p)
    p.nube = (accion, y) => (y?.estado && typeof y.estado === 'object' && (this.estado = y.estado), late(accion, y))
    this.dice('Todo listo. Lo que mandes desde el panel se imprime aquí.')
    // solo regresa cuando su clave ya no vale: conectaron otra computadora. Esta se quita para dejarle el lugar
    p.corre().then(() => {
      this.corriendo = false
      this.alMorir(0)
    })
  }
  /** ¿Salió otra versión del puente? Solo se cambia cuando no hay nada imprimiéndose. */
  async hayNueva() {
    const mia = path.join(CASA, 'programa/version.txt')
    if (!this.c.sitio || !existsSync(mia) || ['imprimiendo', 'preparando', 'pausada'].includes(this.estado.como)) return false
    const r = await fetch(new URL('puente/version.txt', this.c.sitio), { signal: AbortSignal.timeout(15000), cache: 'no-store' }).catch(() => null)
    const v = r?.ok ? (await r.text()).trim() : ''
    return /^[0-9a-f]{12}$/.test(v) && v !== readFileSync(mia, 'utf8').trim()
  }
  abre() {
    return new Promise((bien, mal) => {
      this.s = http.createServer(async (r, w) => {
        // solo esta computadora, y solo desde esta página: otra que esté abierta en el navegador no puede mandarle nada
        const casa = [`127.0.0.1:${this.puerto}`, `localhost:${this.puerto}`]
        if (!casa.includes(r.headers.host) || (r.headers.origin && !casa.includes(r.headers.origin.replace('http://', '')))) return w.writeHead(403).end()
        if (r.method === 'GET' && r.url === '/') return w.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'self' 'unsafe-inline'; frame-ancestors 'none'" }).end(PAGINA)
        if (r.method === 'GET' && r.url === '/estado') this.arranca() // puede que lo que faltaba se haya instalado aparte
        if (r.method === 'GET' && r.url === '/estado') return w.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(this.cuadro()))
        if (r.method !== 'POST' || r.headers['content-type'] !== 'application/json') return w.writeHead(404).end()
        let t = ''
        for await (const c of r) if ((t += c).length > 1e4) return w.writeHead(413).end()
        try {
          const x = await this.hace(r.url.slice(1), JSON.parse(t || '{}'))
          w.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(x))
        } catch (e) {
          w.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ mal: e.message }))
        }
      })
      this.s.once('error', mal)
      this.s.listen(this.puerto, '127.0.0.1', () => (this.arranca(), bien(this)))
    })
  }
}

// ── Que se abra solo al prender la computadora ──
function arranque() {
  if (platform() === 'win32') return path.join(process.env.APPDATA || homedir(), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'puente-skullcat.bat')
  if (platform() === 'darwin') return path.join(homedir(), 'Library', 'LaunchAgents', 'studio.skullcat.puente.plist')
  return path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), '.config'), 'autostart', 'puente-skullcat.desktop')
}
export function textoDeArranque(sistema, node = process.execPath, casa = CASA) {
  const guion = (sistema === 'win32' ? path.win32 : path.posix).join(casa, 'arranca.mjs')
  const q = (t) => `'${t.replaceAll("'", "''")}'`
  if (sistema === 'win32') return `@echo off\r\nchcp 65001 >nul\r\nset "SKULLCAT_CASA=${casa}"\r\npowershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Process -WindowStyle Hidden -FilePath ${q(node)} -ArgumentList 'arranca.mjs','--callado' -WorkingDirectory ${q(casa)}"\r\n`
  const x = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  if (sistema === 'darwin') return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>studio.skullcat.puente</string><key>ProgramArguments</key><array><string>${x(node)}</string><string>${x(guion)}</string><string>--callado</string></array><key>EnvironmentVariables</key><dict><key>SKULLCAT_CASA</key><string>${x(casa)}</string></dict><key>WorkingDirectory</key><string>${x(casa)}</string><key>RunAtLoad</key><true/></dict></plist>\n`
  return `[Desktop Entry]\nType=Application\nName=Puente de Skullcat\nExec=env "SKULLCAT_CASA=${casa}" "${node}" "${guion}" --callado\n`
}
function sola(si) {
  const f = arranque()
  mkdirSync(path.dirname(f), { recursive: true })
  if (si) writeFileSync(f, textoDeArranque(platform()))
  else rmSync(f, { force: true })
}
const navega = (url) => {
  const [q, a] = platform() === 'win32' ? ['cmd', ['/c', 'start', '', url]] : platform() === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  execFile(q, a, () => {})
}

const PAGINA = /* html */ `<!doctype html><html lang="es-MX"><meta charset="utf-8"><title>El puente</title><meta name="viewport" content="width=device-width">
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#120a07;color:#f8e9ca;font:18px/1.45 'Gill Sans','Trebuchet MS',system-ui,sans-serif}
main{max-width:600px;margin:0 auto;padding:44px 22px 60px}h1{font:700 40px/1.02 Georgia,serif;margin:0 0 8px;text-wrap:balance}h2{font:700 23px/1.15 Georgia,serif;margin:0}p{margin:6px 0 0}
section{margin-top:18px;padding:20px 22px;border-radius:22px;background:linear-gradient(180deg,#2e1d14,#22150e);border:1px solid #4a3120;box-shadow:inset 0 1px 0 #ffffff14,0 14px 28px -14px #000}
[hidden]{display:none!important}.fila{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:end}label{display:block;flex:1 1 180px;font-weight:700}
input[type=text]{display:block;width:100%;height:50px;margin-top:5px;padding:0 14px;border-radius:14px;border:1px solid #0000;background:#0d0705;box-shadow:inset 0 2px 5px #000;color:inherit;font:inherit}
button{min-height:50px;padding:0 22px;border:0;border-radius:999px;background:linear-gradient(180deg,#d9333e,#b01f29);color:#fff3dd;font-weight:700;font-size:18px;font-family:inherit;box-shadow:inset 0 1px 0 #ffffff4d,0 3px 0 #6f1118;cursor:pointer}button:active{transform:translateY(3px);box-shadow:inset 0 1px 0 #ffffff4d}
button.dos{background:linear-gradient(180deg,#4b3223,#382318);box-shadow:inset 0 1px 0 #ffffff24,0 3px 0 #1a0f09}button.liga{min-height:44px;padding:0;background:none;box-shadow:none;color:#ffb35c;text-decoration:underline;font-weight:400}button:disabled{opacity:.5}
.mal{color:#ff9d96;font-weight:700}:focus-visible{outline:3px solid #ffb35c;outline-offset:3px}ol{margin:12px 0 0;padding-left:22px}li{margin-top:6px}
.pasa{list-style:none;padding:0}.pasa li{padding:7px 0;border-top:1px solid #4a3120;display:flex;gap:12px;margin:0}.pasa small{flex:none;width:74px;color:#c9b18d}
.foco{width:16px;height:16px;border-radius:50%;display:inline-block;margin-right:10px;background:#5a4030}.foco.si{background:#ffb35c;box-shadow:0 0 18px 4px #ff8a2a99}
.prende{display:flex;gap:12px;align-items:center;margin-top:20px;font-weight:700}.prende input{width:24px;height:24px;margin:0;accent-color:#d9333e}.chico{color:#c9b18d;font-size:16px}
</style><main><h1 id="t">Conecta la impresora</h1><p id="s">Buscándola en tu red…</p>
<section id="panel" hidden><h2>El panel</h2><p>Pega la clave que te da el panel, en Impresora.</p><form class="fila"><label>Clave<input type="text" name="clave" autocomplete="off" spellcheck="false"></label><button>Conectar</button></form></section>
<section id="impresora" hidden><h2 id="cual">La impresora</h2><p id="como"></p><ol id="pasos" hidden><li>En la pantalla de la impresora entra a Ajustes, Red.</li><li>Prende «Solo LAN».</li><li>Regresa aquí y toca «Buscar otra vez».</li></ol>
<form class="fila"><label id="donde">Dirección<input type="text" name="ip" placeholder="192.168.1.50" inputmode="decimal" autocomplete="off"></label><label id="cod">Código<input type="text" name="codigo" autocomplete="off" spellcheck="false" autocapitalize="off"></label><button>Conectar</button></form><button type="button" class="liga" id="otra">Buscar otra vez</button></section>
<section id="lista" hidden><h2><i class="foco"></i><span id="nombre"></span></h2><p id="haciendo"></p></section>
<p class="mal" id="mal" role="alert"></p>
<section id="pasa" hidden><h2>Qué ha pasado</h2><ul class="pasa"></ul></section>
<div id="abajo" hidden><label class="prende"><input type="checkbox" id="sola">Que se abra solo al prender la computadora</label>
<p class="chico" id="lam"></p><p><button type="button" class="liga" id="cambia">Conectar otra impresora</button> · <button type="button" class="liga" id="cierra">Cerrar el puente</button></p></div></main>
<script>
const $=(s)=>document.querySelector(s);let Q=null,buscando=false,busco=false,mudo=0,cambia=false,halladas=null
async function pide(que,x){$('#mal').textContent='';const r=await fetch('/'+que,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x||{})});const d=await r.json();if(d.mal){$('#mal').textContent=d.mal;throw 0}return d}
const HACE={libre:'Está libre, esperando lo que mandes.',imprimiendo:'Está imprimiendo.',termino:'Terminó. Falta sacar la pieza.',preparando:'Preparando lo que mandaste.',pausada:'Está en pausa.',detenida:'Se detuvo.',ocupada:'Está ocupada con otra cosa.'}
function pinta(q){Q=q;const perdida=q.impresora&&q.estado.como==='sin conexión',pon=!q.impresora||perdida||cambia
$('#panel').hidden=q.panel;$('#impresora').hidden=!q.panel||!pon;$('#lista').hidden=!q.impresora||cambia;$('#abajo').hidden=!q.impresora
$('#t').textContent=q.corriendo&&!perdida&&!cambia?'Ya quedó conectada':'Conecta la impresora'
$('#s').textContent=q.corriendo&&!perdida&&!cambia?'Lo que mandes desde el panel se imprime aquí. Puedes cerrar esta página, esto sigue trabajando.':q.panel?'':'Falta un paso.'
$('#nombre').textContent=q.nombre||q.modelo||'La impresora';$('.foco').className='foco'+(perdida?'':' si');$('#haciendo').textContent=perdida?(q.estado.dice||'No contesta.'):(HACE[q.estado.como]||'')+' Está en '+q.ip+'.'
$('#sola').checked=q.sola;$('#lam').textContent=q.laminador?'':'Casi todas las lámparas salen así como está. Para las que van en varias piezas instala también ElegooSlicer.'
$('#pasa').hidden=!q.dichos.length;$('#pasa ul').replaceChildren(...q.dichos.map(d=>{const l=document.createElement('li'),h=document.createElement('small');h.textContent=d.h;l.append(h,d.t);return l}))
if(q.panel&&pon&&!busco)ve()}
async function ve(){if(buscando)return;buscando=busco=true;$('#como').textContent='Buscándola en tu red…';$('#cual').textContent='La impresora';$('#pasos').hidden=true
try{halladas=(await pide('busca')).halladas}catch{halladas=[]}
const h=halladas[0],i=$('#impresora [name=ip]');if(h)i.value=h.ip
$('#cual').textContent=h&&(h.nombre||h.modelo)||'La impresora';$('#donde').hidden=!!h
if(!h){$('#como').textContent='No apareció. Revisa que esté prendida y en la misma red que esta computadora, o escribe la dirección que sale en su pantalla.'}
else if(!h.soloLan){$('#como').textContent='Ya la encontramos, pero está en modo nube. Falta esto:';$('#pasos').hidden=false}
else if(h.pideCodigo){$('#como').textContent='Ya la encontramos. Escribe el código que sale en su pantalla, en Ajustes, Red.';$('#impresora [name=codigo]').focus()}
else{$('#como').textContent='Ya la encontramos. Conectando…'}
$('#cod').hidden=!!h&&(!h.soloLan||!h.pideCodigo);$('#impresora form button').hidden=!!h&&!h.soloLan;buscando=false
if(h&&h.soloLan&&!h.pideCodigo)$('#impresora form').requestSubmit()}
async function mira(){try{pinta(await(await fetch('/estado')).json());mudo=0}catch{if(++mudo>1){$('#t').textContent='El puente está cerrado';$('#s').textContent='Se conectó otra computadora, o alguien lo cerró. Para abrirlo otra vez usa el archivo que bajaste del panel.';for(const k of ['#impresora','#lista','#abajo'])$(k).hidden=true}}}
for(const k of ['panel','impresora'])$('#'+k+' form').onsubmit=async(e)=>{e.preventDefault();const b=e.target.querySelector('button'),t=b.textContent;b.disabled=true;b.textContent='Probando…';try{const q=await pide(k,Object.fromEntries(new FormData(e.target)));cambia=false;pinta(q)}catch{}b.disabled=false;b.textContent=t}
$('#otra').onclick=()=>ve();$('#cambia').onclick=()=>{cambia=true;busco=false;pinta(Q)};$('#sola').onchange=async(e)=>pinta(await pide('sola',{si:e.target.checked}))
$('#cierra').onclick=async()=>{if(confirm('Mientras esté cerrado, el panel no puede mandar nada a la impresora.')){await pide('cierra').catch(()=>{});mudo=1;setTimeout(mira,600)}}
mira();setInterval(mira,4000)
</script></html>`

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const url = `http://localhost:${PUERTO}`
  const a = new Asistente({ alMorir: (n) => process.exit(n) })
  for (let k = 0; ; k++) {
    try {
      await a.abre()
      break
    } catch (e) {
      if (e.code !== 'EADDRINUSE' || k > 3) throw e
      // ya había uno abierto. Si es el de antes de bajar este, se le pide que deje el lugar
      await fetch(`http://127.0.0.1:${PUERTO}/cierra`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {})
      await espera(1500)
    }
  }
  console.log(`El puente está abierto en ${url}.`)
  setInterval(async () => (await a.hayNueva()) && process.exit(75), 3 * 3600e3).unref()
  if (!process.argv.includes('--callado')) navega(url)
}
