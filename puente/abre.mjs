/* Lo que se abre con doble clic: una página en esta computadora que conecta el panel, la impresora y el laminador
   La primera vez pregunta lo único que no puede averiguar, el código que sale en la pantalla de la impresora. Después se queda contando
   qué está pasando. Nadie de afuera la puede abrir: solo contesta aquí. */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { homedir, platform } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { busca } from './busca.mjs'
import { Elegoo } from './elegoo.mjs'
import { encuentra } from './laminador.mjs'
import * as P from './perfiles.mjs'
import { Puente } from './puente.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const PUERTO = 4747

export class Asistente {
  constructor({ config = path.join(AQUI, 'config.json'), puerto = PUERTO, red = {}, di = console.log, alMorir = () => {} } = {}) {
    Object.assign(this, { config, puerto, red, di, alMorir, dichos: [], estado: {}, corriendo: false })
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
    let perfiles = null
    try {
      l = encuentra(this.c.laminador)
      perfiles = this.c.perfiles?.maquina ? { propios: true } : l && P.busca(l.ruta)
    } catch {}
    return {
      panel: Boolean(this.c.clave), impresora: Boolean(this.c.impresora?.codigo), ip: this.c.impresora?.ip || '', laminador: l?.ruta || '', perfiles: Boolean(perfiles),
      filamentos: perfiles?.filamentos?.() || [], filamento: this.c.filamento || P.FILAMENTO, corriendo: this.corriendo, estado: this.estado, dichos: this.dichos.slice(0, 12), sola: existsSync(arranque()), sistema: platform(),
    }
  }
  async hace(que, x) {
    if (que === 'busca') return { halladas: await busca(this.red) }
    if (que === 'panel') {
      const clave = String(x.clave || '').trim()
      if (!/^puente_[0-9a-f]{64}$/.test(clave)) throw new Error('Esa clave no está completa. Cópiala del panel, en Ajustes, Impresora.')
      await new Puente({ ...this.c, clave }).nube('late', { estado: {} })
      this.c.clave = clave
      this.guarda()
    }
    if (que === 'impresora') {
      const i = { ip: String(x.ip || '').trim(), codigo: String(x.codigo || '').trim(), ...(this.red.puerto && { puerto: this.red.puerto, web: this.red.web }) }
      if (!i.ip || !i.codigo) throw new Error('Falta el código que sale en la pantalla de la impresora.')
      const e = await new Elegoo(i).conecta()
      const s = await e.estado()
      const rollos = await e.rollos()
      e.cierra()
      this.c.impresora = i
      this.guarda()
      this.dice(`La impresora contesta. ${rollos.length ? `Trae ${rollos.length} ${rollos.length === 1 ? 'rollo' : 'rollos'} en el CANVAS.` : 'No trae rollos en el CANVAS.'}`)
      this.estado = s
    }
    if (que === 'filamento') {
      this.c.filamento = x.filamento
      this.guarda()
    }
    if (que === 'sola') sola(x.si)
    this.arranca()
    return this.cuadro()
  }
  /** Con todo listo, empieza a preguntarle al panel. */
  arranca() {
    const q = this.cuadro()
    if (this.corriendo || !q.panel || !q.impresora || !q.laminador || !q.perfiles) return
    this.corriendo = true
    const p = (this.p = new Puente(this.c, (t) => this.dice(t)))
    const late = p.nube.bind(p)
    p.nube = (accion, y) => (y?.estado && typeof y.estado === 'object' && (this.estado = y.estado), late(accion, y))
    this.dice('Todo listo. Lo que mandes desde el panel se imprime aquí.')
    // solo regresa cuando su clave ya no vale: bajaron otro puente. Este se quita para dejarle el lugar
    p.corre().then(() => {
      this.corriendo = false
      this.alMorir()
    })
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
  return path.join(homedir(), '.config', 'autostart', 'puente-skullcat.desktop')
}
export function textoDeArranque(sistema, node = process.execPath, guion = path.join(AQUI, 'abre.mjs')) {
  if (sistema === 'win32') return `@echo off\r\nchcp 65001 >nul\r\nstart "Puente de Skullcat" /min "${node}" "${guion}" --callado\r\n`
  if (sistema === 'darwin') return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>studio.skullcat.puente</string><key>ProgramArguments</key><array><string>${node}</string><string>${guion}</string><string>--callado</string></array><key>RunAtLoad</key><true/></dict></plist>\n`
  return `[Desktop Entry]\nType=Application\nName=Puente de Skullcat\nExec="${node}" "${guion}" --callado\n`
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
main{max-width:640px;margin:0 auto;padding:44px 22px 60px}h1{font:700 40px/1 Georgia,serif;margin:0 0 8px}h2{font:700 23px/1.15 Georgia,serif;margin:0}p{margin:6px 0 0}
section{margin-top:18px;padding:20px 22px;border-radius:22px;background:linear-gradient(180deg,#2e1d14,#22150e);border:1px solid #4a3120;box-shadow:inset 0 1px 0 #ffffff14,0 14px 28px -14px #000}
section.ya{padding-block:14px}section.ya .falta{display:none}section:not(.ya) .bien{display:none}.bien{color:#c9b18d}
.fila{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:end}label{display:block;flex:1 1 180px;font-weight:700}input,select{display:block;width:100%;height:50px;margin-top:5px;padding:0 14px;border-radius:14px;border:1px solid #0000;background:#0d0705;box-shadow:inset 0 2px 5px #000;color:inherit;font:inherit}
button{min-height:50px;padding:0 22px;border:0;border-radius:999px;background:linear-gradient(180deg,#d9333e,#b01f29);color:#fff3dd;font:700 18px/1 inherit;font-family:inherit;box-shadow:inset 0 1px 0 #ffffff4d,0 3px 0 #6f1118;cursor:pointer}button:active{transform:translateY(3px);box-shadow:inset 0 1px 0 #ffffff4d}
button.dos{background:linear-gradient(180deg,#4b3223,#382318);box-shadow:inset 0 1px 0 #ffffff24,0 3px 0 #1a0f09}button:disabled{opacity:.5}.mal{color:#ff9d96;font-weight:700}:focus-visible{outline:3px solid #ffb35c;outline-offset:3px}
ul{list-style:none;margin:10px 0 0;padding:0}li{padding:7px 0;border-top:1px solid #4a3120;display:flex;gap:12px}li small{flex:none;width:74px;color:#c9b18d}.prende{display:flex;gap:12px;align-items:center;margin-top:18px;font-weight:700}.prende input{width:24px;height:24px;margin:0;box-shadow:none}
</style><main><h1 id="t">El puente</h1><p id="s"></p>
<section id="panel"><h2>El panel</h2><p class="bien">Ya está conectado.</p><div class="falta"><p>Pega la clave que te da el panel en Ajustes, Impresora.</p><form class="fila"><label>Clave<input name="clave" autocomplete="off" spellcheck="false"></label><button>Conectar</button></form></div></section>
<section id="impresora"><h2>La impresora</h2><p class="bien" id="ip"></p><div class="falta"><p>En su pantalla entra a Ajustes, Red, y prende «Solo LAN». Ahí mismo sale el código.</p><form class="fila"><label>Dónde está<input name="ip" placeholder="La estamos buscando…" inputmode="decimal"></label><label>Código de acceso<input name="codigo" autocomplete="off"></label><button>Conectar</button></form><p id="hallo"></p></div></section>
<section id="laminador"><h2>El laminador</h2><p class="bien">ElegooSlicer está instalado y ya trae los perfiles de la Centauri 2.</p><div class="falta"><p id="lam"></p><div class="fila"><button type="button" onclick="mira()">Ya lo instalé</button><button type="button" class="dos" onclick="window.open('https://www.elegoo.com/pages/download')">Bajar ElegooSlicer</button></div></div><div class="fila" id="fil" hidden><label>Con qué filamento imprimes<select></select></label></div></section>
<p class="mal" id="mal" role="alert"></p>
<section id="pasa" hidden><h2>Qué ha pasado</h2><ul></ul></section>
<label class="prende"><input type="checkbox" id="sola">Que se abra solo al prender la computadora</label></main>
<script>
const $=(s)=>document.querySelector(s);let buscando=false,mudo=0
async function pide(que,x){$('#mal').textContent='';const r=await fetch('/'+que,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x||{})});const d=await r.json();if(d.mal){$('#mal').textContent=d.mal;throw 0}return d}
function pinta(q){for(const [k,si] of [['panel',q.panel],['impresora',q.impresora&&q.estado.como!=='sin conexión'],['laminador',q.laminador&&q.perfiles]])$('#'+k).classList.toggle('ya',!!si)
$('#t').textContent=q.corriendo?'Todo conectado':'Vamos a conectar la impresora';$('#s').textContent=q.corriendo?'Deja esta ventana abierta. Lo que mandes desde el panel se imprime aquí.':'Son tres cosas, y dos se hacen solas.'
$('#ip').textContent='Está en '+q.ip+(q.estado.como?', '+({libre:'sin nada que hacer',imprimiendo:'imprimiendo',termino:'terminó, falta sacar la pieza'}[q.estado.como]||q.estado.como):'')+'.'
$('#lam').textContent=q.laminador?'Encontramos uno, pero no trae los perfiles de la Centauri 2. Ábrelo una vez y escoge tu impresora.':'Todavía no está instalado en esta computadora.'
const s=$('#fil select');if(q.filamentos.length&&s.length!==q.filamentos.length){s.innerHTML='';for(const f of q.filamentos)s.add(new Option(f.replace(/ @EC2$/,''),f,false,f===q.filamento))}$('#fil').hidden=!q.filamentos.length
$('#sola').checked=q.sola;$('#pasa').hidden=!q.dichos.length;$('#pasa ul').replaceChildren(...q.dichos.map(d=>{const l=document.createElement('li'),h=document.createElement('small');h.textContent=d.h;l.append(h,d.t);return l}))
const perdida=q.impresora&&q.estado.como==='sin conexión';if(perdida)$('#hallo').textContent=(q.estado.dice||'No contesta.')+' Si cambió de lugar en la red o de código, ponlos otra vez.'
if((!q.impresora||perdida)&&!buscando){buscando=true;pide('busca').then(b=>{const i=$('#impresora [name=ip]');i.placeholder='192.168.1.50';if(b.halladas[0]&&!i.value)i.value=b.halladas[0];$('#hallo').textContent=b.halladas.length?'La encontramos, nomás falta su código.':'No apareció en la red. Revisa que esté prendida, en el mismo WiFi y con «Solo LAN».'}).catch(()=>{}).finally(()=>setTimeout(()=>{buscando=false},10000))}}
async function mira(){try{pinta(await (await fetch('/estado')).json());mudo=0}catch{if(++mudo>1){$('#t').textContent='Este puente ya se cerró';$('#s').textContent='Si bajaste otro del panel, abre ese. Si no, vuelve a abrir este.'}}}
for(const k of ['panel','impresora'])$('#'+k+' form').onsubmit=async(e)=>{e.preventDefault();const b=e.target.querySelector('button'),t=b.textContent;b.disabled=true;b.textContent='Probando…';try{pinta(await pide(k,Object.fromEntries(new FormData(e.target))))}catch{}b.disabled=false;b.textContent=t}
$('#fil select').onchange=async(e)=>pinta(await pide('filamento',{filamento:e.target.value}));$('#sola').onchange=async(e)=>pinta(await pide('sola',{si:e.target.checked}))
mira();setInterval(mira,4000)
</script></html>`

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const url = `http://localhost:${PUERTO}`
  try {
    await new Asistente({ alMorir: () => process.exit() }).abre()
    console.log(`El puente está abierto en ${url}. Deja esta ventana así.`)
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    console.log('El puente ya estaba abierto.')
  }
  if (!process.argv.includes('--callado')) navega(url)
}
