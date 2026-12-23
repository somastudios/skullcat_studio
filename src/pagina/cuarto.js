/* Ponla en tu cuarto
   Tomas una foto de tu buró, le bajamos la luz y prendemos la lámpara ahí. La foto nunca sale de tu celular. */
import { BufferAttribute, BufferGeometry, LinearFilter, Mesh, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, Vector4 } from 'three'
import { medidas } from '../../motor/index.js'
import { app } from './app.js'
import { repon } from './coreografia.js'
import { aSolas, muestra, traeMotor } from './vivo.js'
import { suena } from './sonido.js'
import { $, archivo, avisa, calma, comparte, guarda, raiz, tope } from './util.js'

const caja = $('#cuarto')
let plano = null
const V = 'varying vec2 q; void main() { q = position.xy * .5 + .5; gl_Position = vec4(position.xy, .9999, 1.); }'
const F = /* glsl */ `
  precision highp float; varying vec2 q; uniform sampler2D foto; uniform vec2 pantalla, foco, base; uniform vec4 corte; uniform vec3 color; uniform float prendida, radio, listo, ancho;
  float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 u = q * corte.zw + corte.xy;
    vec3 c = texture2D(foto, u).rgb; float l = dot(c, vec3(.25, .6, .15));
    // Lo que ya estaba oscuro se queda oscuro; lo claro es lo que recibe la luz de la lámpara.
    vec2 px = q * pantalla, d = (px - foco) / radio;
    float r2 = dot(d * vec2(1., .92), d * vec2(1., .92));
    float cae = 1.25 / pow(1. + r2 * .62, 1.5);
    // la mesa junto a la base agarra más, y justo abajo queda su sombra
    vec2 m = (px - base) / vec2(ancho * 1.9, ancho * .62); float mesa = exp(-dot(m, m)) * (1. - smoothstep(-.35, .75, (px.y - base.y) / ancho));
    vec2 s = (px - base) / vec2(ancho * .62, ancho * .17); float sombra = exp(-dot(s, s) * 1.4);
    vec3 noche = c * vec3(.055, .060, .085) + c * color * (cae + mesa * .8) * (1. - sombra * .85) * mix(1.15, .9, l);
    vec3 dia = c * (1. - sombra * .55);
    c = mix(dia, 1. - exp(-noche * 1.35), prendida);
    c = pow(c, vec3(.4545)) + (azar(gl_FragCoord.xy) - .5) / 160.;
    gl_FragColor = vec4(c * listo, 1.);
  }`

export function abreCuarto() {
  if (!app.escena) return avisa('Tu navegador no puede ponerla en 3D.')
  caja.innerHTML = `<div class="cuarto-pide hoja"><h2>Ponla en tu cuarto.</h2><p>Tómale una foto al lugar donde iría, con la luz prendida. Nosotros la apagamos.</p>
    <div class="fila"><label class="sello boton" for="foto-cuarto">Tomar la foto<input type="file" id="foto-cuarto" accept="image/*" capture="environment"></label><label class="raya boton" for="foto-album">Escoger una<input type="file" id="foto-album" accept="image/*"></label><button class="liga" type="button" data-cuarto-no>Mejor no</button></div>
    <p class="chico">Tu foto no sale de aquí, ni se guarda.</p></div>`
  caja.hidden = false
  $('[data-cuarto-no]', caja).onclick = cierra
  for (const id of ['foto-cuarto', 'foto-album']) $('#' + id).onchange = (e) => e.target.files[0] && entra(e.target.files[0])
}

const estado = { x: 0.5, y: 0.78, px: 170, prendida: true }
async function entra(f) {
  let im
  try {
    im = await createImageBitmap(f, { imageOrientation: 'from-image' })
  } catch {
    return avisa('Esa foto no se pudo abrir, prueba con otra.')
  }
  const k = Math.min(1, 1800 / Math.max(im.width, im.height))
  const c = Object.assign(document.createElement('canvas'), { width: im.width * k, height: im.height * k })
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
  const e = await traeMotor()
  if (!e) return avisa('Tu navegador no puede ponerla en 3D.')
  app.cierraTaller?.()
  app.modo = 'cuarto'
  aSolas(true)
  raiz.dataset.modo = 'cuarto'
  const t = new Texture(c)
  t.colorSpace = SRGBColorSpace
  t.minFilter = t.magFilter = LinearFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  plano = new Mesh(g, new ShaderMaterial({ vertexShader: V, fragmentShader: F, depthWrite: false, depthTest: false, uniforms: { foto: { value: t }, pantalla: { value: new Vector2() }, foco: { value: new Vector2() }, base: { value: new Vector2() }, corte: { value: new Vector4(0, 0, 1, 1) }, color: { value: new Vector3(1, 0.5, 0.2) }, prendida: { value: 0 }, radio: { value: 300 }, ancho: { value: 100 }, listo: { value: 1 } } }))
  plano.frustumCulled = false
  plano.renderOrder = -10
  plano.userData = { w: c.width, h: c.height }
  e.escena.add(plano)
  e.esconde(true)
  e.velo({ fuerza: 0 })
  e.imprime(1, { ya: true })
  e.pon(app.mio, { ms: 0 })
  caja.innerHTML = `<div class="cuarto-pie"><button class="sello" type="button" id="cuarto-foto">Guardar la foto</button><button class="raya" type="button" id="cuarto-luz">Apagar</button><button class="raya" type="button" data-cuarto-no>Salir</button></div><p class="cuarto-ayuda">Arrástrala a su lugar. Con dos dedos la haces más grande o más chica.</p>`
  $('[data-cuarto-no]', caja).onclick = cierra
  $('#cuarto-luz').onclick = (q) => {
    estado.prendida = !estado.prendida
    q.target.textContent = estado.prendida ? 'Apagar' : 'Prender'
    suena.clic()
    e.luz(estado.prendida)
  }
  $('#cuarto-foto').onclick = toma
  Object.assign(estado, { x: 0.5, y: 0.8, px: Math.min(innerWidth, innerHeight) * 0.2, prendida: true })
  e.luz(false, { ya: true })
  acomoda()
  setTimeout(() => {
    suena.clic()
    e.luz(true)
  }, calma ? 0 : 700)
  setTimeout(() => $('.cuarto-ayuda', caja)?.classList.add('sale'), 5200)
}

/** Dónde va la lámpara: `x`, `y` es el pie en la pantalla y `px` lo que miden 10 cm. */
function acomoda() {
  const e = app.escena
  const W = e.ancho
  const H = e.alto
  // El encuadre que deja la base justo ahí
  const zoom = (estado.px * Math.max(4.25, 3.5 / (W / H))) / H
  e.encuadra({ x: 0, y: 0, zoom }, true)
  e.acomoda()
  const [bx, by] = e.proyecta(0, 0)
  e.encuadra({ x: estado.x - bx / W, y: -(estado.y - by / H), zoom }, true)
  e.pide()
}
app.pintaCuarto = (e) => {
  if (!plano) return
  const u = plano.material.uniforms
  const { W, H, dpr } = { W: e.ancho, H: e.alto, dpr: e.U.uPunto.value }
  const kx = e.U.uPantalla.value.x / W
  u.pantalla.value.copy(e.U.uPantalla.value)
  const m = medidas(app.mio)
  const f = e.foco
  const [bx, by] = e.proyecta(0, 0)
  u.foco.value.set(f.x * kx, (H - f.y) * kx)
  u.base.value.set(bx * kx, (H - by) * kx)
  u.ancho.value = (m.ancho / 100) * f.px * kx
  u.radio.value = f.px * 2.1 * kx
  u.color.value.set(f.r * 1.1 + 0.12, f.g * 0.95 + 0.08, f.b * 0.8 + 0.03).multiplyScalar(1.5)
  u.prendida.value = 1 - e.dia
  // que la foto llene la pantalla sin estirarse
  const a = plano.userData.w / plano.userData.h
  const b = W / H
  const [cw, ch] = a > b ? [b / a, 1] : [1, a / b]
  u.corte.value.set((1 - cw) / 2, (1 - ch) / 2, cw, ch)
  void dpr
}
addEventListener('resize', () => plano && (app.escena.mide(), acomoda()))
const dedos = new Map()
let pellizco = null
caja.addEventListener('pointerdown', (e) => {
  if (!plano || e.target.closest('button')) return
  caja.setPointerCapture(e.pointerId)
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (dedos.size === 2) {
    const [a, b] = [...dedos.values()]
    pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), px: estado.px }
  }
})
caja.addEventListener('pointermove', (e) => {
  const q = dedos.get(e.pointerId)
  if (!q || !plano) return
  const dx = e.clientX - q.x
  const dy = e.clientY - q.y
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (dedos.size === 2) {
    const [a, b] = [...dedos.values()]
    estado.px = tope((pellizco.px * Math.hypot(a.x - b.x, a.y - b.y)) / pellizco.d, 24, 520)
  } else {
    estado.x = tope(estado.x + dx / innerWidth, 0.02, 0.98)
    estado.y = tope(estado.y + dy / innerHeight, 0.1, 1.05)
  }
  acomoda()
})
for (const t of ['pointerup', 'pointercancel']) caja.addEventListener(t, (e) => {
  dedos.delete(e.pointerId)
  pellizco = null
})
caja.addEventListener('wheel', (e) => {
  if (!plano) return
  e.preventDefault()
  estado.px = tope(estado.px * Math.exp(-e.deltaY * 0.0012), 24, 520)
  acomoda()
}, { passive: false })

async function toma() {
  const e = app.escena
  const url = e.foto(e.ancho * 2, e.alto * 2)
  const b = await (await fetch(url)).blob()
  const f = new File([b], `${archivo(app.nombre || 'mi-lampara')}-en-mi-cuarto.jpg`, { type: 'image/jpeg' })
  const r = await comparte({ titulo: 'Así se vería', texto: 'Así se vería en mi cuarto.', archivos: [f] })
  if (r === 'no') guarda(f.name, b)
}
function cierra() {
  caja.hidden = true
  caja.innerHTML = ''
  if (plano) {
    app.escena.escena.remove(plano)
    plano.material.uniforms.foto.value.dispose()
    plano = null
    app.escena.esconde(false)
    aSolas(false)
    muestra(app.mio, { ya: true })
  }
  delete raiz.dataset.modo
  app.modo = 'normal'
  repon({ ya: true })
}
addEventListener('keydown', (e) => e.key === 'Escape' && !caja.hidden && cierra())
