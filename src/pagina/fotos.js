/* Las fotos de verdad, con profundidad
   Son las fotos del estudio, sin tocar. Cada una trae un mapa de qué está cerca y qué está lejos, y con eso se
   asoma un poquito cuando mueves el mouse o inclinas el celular. */
import { fotoDe } from './modelos.js'
import { $, calma } from './util.js'

const V = 'attribute vec2 p; varying vec2 q; void main() { q = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }'
const F = `precision mediump float; varying vec2 q; uniform sampler2D foto, hondo; uniform vec2 mira; uniform float luz;
void main() {
  vec2 u = vec2(q.x, 1. - q.y), e = (u - .5) * .955 + .5;
  // camina hacia el fondo hasta toparse con algo: así lo de adelante tapa lo de atrás
  vec2 r = e + mira * .5; float h = 0.;
  for (int i = 0; i < 14; i++) { h = float(i) / 13.; vec2 s = e + mira * (.5 - h); if (texture2D(hondo, s).r >= 1. - h - .04) { r = s; break; } r = s; }
  vec3 c = texture2D(foto, clamp(r, .001, .999)).rgb;
  float b = dot(c, vec3(.3, .5, .2));
  c *= mix(.16, 1., mix(luz, 1., 0.)) + luz * b * .12;
  gl_FragColor = vec4(c, 1.);
}`

/** Prende una foto con profundidad en `lienzo`. Regresa cómo apagarla. */
export function fotoViva(lienzo, f) {
  const gl = lienzo.getContext('webgl', { antialias: false, preserveDrawingBuffer: false })
  if (!gl) return () => {}
  const sh = (t, s) => {
    const x = gl.createShader(t)
    gl.shaderSource(x, s)
    gl.compileShader(x)
    return x
  }
  const pr = gl.createProgram()
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, V))
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, F))
  gl.linkProgram(pr)
  gl.useProgram(pr)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.bindAttribLocation(pr, 0, 'p')
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0)
  const u = (n) => gl.getUniformLocation(pr, n)
  let vivas = 0
  let vivo = true
  const tex = (src, i) => {
    const t = gl.createTexture()
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => {
      if (!vivo) return
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      if (!i) {
        lienzo.width = Math.min(1200, im.naturalWidth)
        lienzo.height = Math.round((lienzo.width * im.naturalHeight) / im.naturalWidth)
      }
      vivas++
    }
    im.onerror = () => (vivas = -9)
    im.src = src
  }
  tex(fotoDe(f), 0)
  tex(fotoDe(f).replace(/\/fotos\//, '/fotos/hondo/'), 1)
  gl.uniform1i(u('foto'), 0)
  gl.uniform1i(u('hondo'), 1)
  const m = { x: 0, y: 0, mx: 0, my: 0, luz: calma ? 1 : 0 }
  let t0 = 0
  const mueve = (e) => {
    const r = lienzo.getBoundingClientRect()
    m.mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
    m.my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
    m.toco = performance.now()
  }
  const ladea = (e) => {
    if (e.gamma === null) return
    m.mx = Math.max(-1, Math.min(1, e.gamma / 24))
    m.my = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 24))
    m.toco = performance.now()
  }
  addEventListener('pointermove', mueve, { passive: true })
  addEventListener('deviceorientation', ladea)
  const paso = (t) => {
    if (!vivo) return
    if (vivas >= 2) {
      t0 ||= t
      if (!calma && t - (m.toco || 0) > 1600) {
        // si nadie la mueve, respira sola
        m.mx = Math.sin((t - t0) / 1900) * 0.75
        m.my = Math.cos((t - t0) / 2600) * 0.4
      }
      m.x += (m.mx - m.x) * 0.07
      m.y += (m.my - m.y) * 0.07
      const s = (t - t0) / 1000
      m.luz = calma ? 1 : s < 0.25 ? 0 : s < 0.31 ? 0.6 : s < 0.4 ? 0.05 : Math.min(1, 0.7 + (s - 0.4) * 1.2)
      gl.viewport(0, 0, lienzo.width, lienzo.height)
      gl.uniform2f(u('mira'), calma ? 0 : m.x * 0.034, calma ? 0 : m.y * 0.022)
      gl.uniform1f(u('luz'), m.luz)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (calma) return
    }
    requestAnimationFrame(paso)
  }
  requestAnimationFrame(paso)
  return () => {
    vivo = false
    removeEventListener('pointermove', mueve)
    removeEventListener('deviceorientation', ladea)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

/** La polaroid crece hasta tapar la hoja. `F`: [{ f, id, nombre, dice }]; `desde`: la chiquita de donde sale. */
export function abreFotos(F, { empieza = 0, desde = null } = {}) {
  const d = $('#fotos')
  let i = empieza
  let apaga = () => {}
  d.innerHTML = `<div class="marco"><div class="foto"></div><p class="pie-foto"></p></div>
    <div class="fila"><button class="sello" type="button" data-llevarse>La quiero</button>${F.length > 1 ? '<button class="raya" type="button" data-otra>Otra foto</button>' : ''}<button class="raya" type="button" data-cierra>Cerrar</button></div>`
  const pon = () => {
    apaga()
    const x = F[i]
    const c = document.createElement('canvas')
    c.setAttribute('role', 'img')
    c.setAttribute('aria-label', `Foto de la ${x.nombre} ${x.dice}, ${i + 1} de ${F.length}`)
    $('.foto', d).replaceChildren(c)
    $('.foto', d).style.backgroundImage = `url("${fotoDe(x.f)}")` // mientras se prende, o si no hay tarjeta de video
    $('.pie-foto', d).textContent = `${x.nombre}, ${x.dice}`
    apaga = fotoViva(c, x.f)
  }
  const otra = $('[data-otra]', d)
  if (otra) otra.onclick = () => {
    i = (i + 1) % F.length
    pon()
  }
  $('[data-llevarse]', d).onclick = () => {
    d.close()
    const s = document.getElementById(F[i].id)
    if (F[i].color) s?.querySelector(`[data-color="${F[i].color}"]`)?.click() // te llevas la de la foto, no la que estaba escogida
    s?.querySelector('[data-compra]')?.click()
  }
  d.addEventListener('close', () => apaga(), { once: true })
  d.showModal()
  pon()
  const de = desde?.getBoundingClientRect()
  const m = $('.marco', d)
  if (!de || calma || !m.animate) return
  const a = m.getBoundingClientRect()
  m.animate([
    { transform: `translate(${de.left + de.width / 2 - a.left - a.width / 2}px, ${de.top + de.height / 2 - a.top - a.height / 2}px) rotate(${getComputedStyle(desde).getPropertyValue('--g') || '0deg'}) scale(${de.width / a.width})` },
    { transform: 'rotate(-1.4deg)' },
  ], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' })
}
