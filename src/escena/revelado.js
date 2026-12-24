/* El revelado: lo que le pasa a la foto entre la escena y tu pantalla.
   La escena se pinta en un lienzo aparte que siempre mide lo mismo, y de ese lienzo se usa solo la parte que la tarjeta alcanza
   a llenar a tiempo. Así la resolución puede cambiar en cada cuadro sin que nada brinque ni se vuelva a pedir memoria.
   Al final, lo muy claro se derrama como en una foto de noche. Cuesta lo mismo en un celular que en una pantalla enorme:
   el derrame se calcula siempre del mismo tamaño. */
import { BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget } from 'three'

const V = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`
// De pantalla a luz y de regreso: la misma curva de aPantalla() en glsl.js
const CURVA = /* glsl */ `
  precision highp float; varying vec2 vUv;
  vec3 aLuz(vec3 c) { return -log(1. - min(pow(c, vec3(2.2)), vec3(.992))) / 1.12; }
  vec3 aFoto(vec3 c) { return pow(1. - exp(-c * 1.12), vec3(.4545)); }`
const CLARO_F = /* glsl */ `
  ${CURVA}
  uniform sampler2D uFoto; uniform vec2 uParte, uPaso;
  void main() {
    vec3 s = vec3(0.);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec2 q = (vUv + (vec2(float(x), float(y)) - 1.5) * uPaso) * uParte;
      s += min(max(aLuz(texture2D(uFoto, clamp(q, vec2(0.), uParte - .001)).rgb) - .95, 0.), 5.);
    }
    gl_FragColor = vec4(s / 16. * .25, 1.);
  }`
const BAJA_F = /* glsl */ `
  precision highp float; varying vec2 vUv; uniform sampler2D uDe; uniform vec2 uPaso;
  void main() {
    vec3 s = texture2D(uDe, vUv).rgb * 4.;
    s += texture2D(uDe, vUv + uPaso * vec2(-1., -1.)).rgb + texture2D(uDe, vUv + uPaso * vec2(1., -1.)).rgb + texture2D(uDe, vUv + uPaso * vec2(-1., 1.)).rgb + texture2D(uDe, vUv + uPaso).rgb;
    gl_FragColor = vec4(s / 8., 1.);
  }`
const SUBE_F = /* glsl */ `
  precision highp float; varying vec2 vUv; uniform sampler2D uDe, uCon; uniform vec2 uPaso; uniform vec3 uTinteDe, uTinteCon;
  void main() {
    vec3 s = texture2D(uDe, vUv + uPaso * vec2(-1., 0.)).rgb + texture2D(uDe, vUv + uPaso * vec2(1., 0.)).rgb + texture2D(uDe, vUv + uPaso * vec2(0., -1.)).rgb + texture2D(uDe, vUv + uPaso * vec2(0., 1.)).rgb;
    s = (s * 2. + texture2D(uDe, vUv + uPaso * vec2(-1., -1.)).rgb + texture2D(uDe, vUv + uPaso * vec2(1., -1.)).rgb + texture2D(uDe, vUv + uPaso * vec2(-1., 1.)).rgb + texture2D(uDe, vUv + uPaso).rgb + texture2D(uDe, vUv).rgb * 4.) / 16.;
    gl_FragColor = vec4(s * uTinteDe + texture2D(uCon, vUv).rgb * uTinteCon, 1.);
  }`
const LISTA_F = /* glsl */ `
  ${CURVA}
  uniform sampler2D uFoto, uBrillo; uniform vec2 uParte; uniform vec4 uPixel; uniform float uFlorece, uGrano, uAzar, uFondo;
  float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    vec2 q = clamp(vUv * uParte, uPixel.xy * 1.5, uParte - uPixel.xy * 1.5); // el último renglón del lienzo sale a medias: se repite el anterior
    vec4 t = texture2D(uFoto, q); vec3 c = t.rgb;
    // si la foto viene chica, se le devuelve el filo que perdió al crecer
    if (uPixel.z > 0.) {
      vec3 n = texture2D(uFoto, q + vec2(0., uPixel.y)).rgb, s = texture2D(uFoto, q - vec2(0., uPixel.y)).rgb, e = texture2D(uFoto, q + vec2(uPixel.x, 0.)).rgb, o = texture2D(uFoto, q - vec2(uPixel.x, 0.)).rgb;
      vec3 bajo = min(c, min(min(n, s), min(e, o))), alto = max(c, max(max(n, s), max(e, o)));
      c = clamp(c + (c * 4. - n - s - e - o) * uPixel.z, bajo, alto);
    }
    if (uFlorece > 0.) c = aFoto(aLuz(c) + texture2D(uBrillo, vUv).rgb * 4. * uFlorece);
    // grano de película: poquito, y más donde hay luz
    float g = azar(gl_FragCoord.xy + uAzar) + azar(gl_FragCoord.xy * 1.31 + uAzar + 17.) - 1.;
    float a = max(t.a, uFondo);
    gl_FragColor = vec4(c + g * a * (uGrano + .007 * uFlorece * dot(c, vec3(.33))), a);
  }`

export function hazRevelado(gl, { muestras = 4 } = {}) {
  const medio = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')
  const lienzo = (w, h, op) => new WebGLRenderTarget(w, h, { format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, stencilBuffer: false, depthBuffer: false, ...op })
  const foto = lienzo(4, 4, { type: UnsignedByteType, samples: muestras, depthBuffer: true })
  const tipo = medio ? HalfFloatType : UnsignedByteType
  const N = 4
  const baja = Array.from({ length: N }, () => lienzo(4, 4, { type: tipo }))
  const sube = Array.from({ length: N - 1 }, () => lienzo(4, 4, { type: tipo }))

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const ojo = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const cuarto = new Scene()
  const hace = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false })
  const mClaro = hace(CLARO_F, { uFoto: { value: foto.texture }, uParte: { value: new Vector2(1, 1) }, uPaso: { value: new Vector2() } })
  const mBaja = hace(BAJA_F, { uDe: { value: null }, uPaso: { value: new Vector2() } })
  const mSube = hace(SUBE_F, { uDe: { value: null }, uCon: { value: null }, uPaso: { value: new Vector2() }, uTinteDe: { value: null }, uTinteCon: { value: null } })
  const mLista = hace(LISTA_F, { uFoto: { value: foto.texture }, uBrillo: { value: sube[0].texture }, uParte: { value: new Vector2(1, 1) }, uPixel: { value: new Vector4() }, uFlorece: { value: 0 }, uFondo: { value: 1 }, uGrano: { value: 0.0035 }, uAzar: { value: 0 } })
  const hojita = new Mesh(geo, mLista)
  hojita.frustumCulled = false
  cuarto.add(hojita)
  // En un cuarto oscuro lo que se derrama de cerca es blanco y lo que llega lejos ya nomás es rojo.
  // Encima del cuaderno el papel ya trae su propia luz: ahí se derrama menos y del color de la lámpara, o parece letrero de neón
  const tintes = (L) => L.map((t) => ({ x: t[0], y: t[1], z: t[2] }))
  const DE_NOCHE = tintes([[0.1, 0.1, 0.1], [0.08, 0.044, 0.024], [0.08, 0.042, 0.021], [0.16, 0.062, 0.024]])
  const EN_PAPEL = tintes([[0.05, 0.07, 0.07], [0.012, 0.03, 0.026], [0.004, 0.012, 0.01], [0, 0, 0]])
  const UNO = { x: 1, y: 1, z: 1 }
  let w = 4
  let h = 4
  let n = 0

  const pasa = (material, a) => {
    hojita.material = material
    gl.setRenderTarget(a)
    gl.render(cuarto, ojo)
  }
  return {
    foto,
    mide(W, H) {
      w = Math.max(1, Math.floor(W))
      h = Math.max(1, Math.floor(H))
      foto.setSize(w, h)
      const k = 190 / Math.min(w, h)
      baja.forEach((b, i) => {
        const [x, y] = [Math.max(2, Math.round((w * k) / 2 ** i)), Math.max(2, Math.round((h * k) / 2 ** i))]
        b.setSize(x, y)
        if (i < N - 1) sube[i].setSize(x, y)
      })
      mClaro.uniforms.uPaso.value.set(1 / (baja[0].width * 4), 1 / (baja[0].height * 4))
    },
    /** `escala`: qué parte del lienzo se usa, de 0 a 1. `florece`: cuánto se derrama la luz; en 0 ni se calcula. */
    pinta(escena, camara, { escala = 1, florece = 0, fondo = 1, papel = false } = {}) {
      const T = papel ? EN_PAPEL : DE_NOCHE
      const [a, b] = [Math.max(2, Math.round(w * escala)), Math.max(2, Math.round(h * escala))]
      foto.viewport.set(0, 0, a, b)
      foto.scissor.set(0, 0, a, b)
      foto.scissorTest = a < w || b < h
      gl.setRenderTarget(foto)
      gl.render(escena, camara)
      const parte = mLista.uniforms.uParte.value.set(a / w, b / h)
      if (florece > 0.002) {
        mClaro.uniforms.uParte.value.copy(parte)
        pasa(mClaro, baja[0])
        for (let i = 1; i < N; i++) {
          mBaja.uniforms.uDe.value = baja[i - 1].texture
          mBaja.uniforms.uPaso.value.set(1 / baja[i - 1].width, 1 / baja[i - 1].height)
          pasa(mBaja, baja[i])
        }
        for (let i = N - 2; i >= 0; i--) {
          const de = i === N - 2 ? baja[N - 1] : sube[i + 1]
          const u = mSube.uniforms
          u.uDe.value = de.texture
          u.uCon.value = baja[i].texture
          u.uPaso.value.set(1 / de.width, 1 / de.height)
          u.uTinteDe.value = i === N - 2 ? T[N - 1] : UNO
          u.uTinteCon.value = T[i]
          pasa(mSube, sube[i])
        }
      }
      n = (n + 1) % 64
      const u = mLista.uniforms
      u.uFlorece.value = florece > 0.002 ? florece : 0
      u.uFondo.value = fondo
      u.uPixel.value.set(1 / w, 1 / h, escala < 0.97 ? 0.22 : 0, 0)
      u.uAzar.value = n * 7.13
      pasa(mLista, null)
    },
    /** Los materiales del revelado, para tenerlos listos antes del primer cuadro. */
    compila() {
      for (const m of [mClaro, mBaja, mSube, mLista]) {
        hojita.material = m
        gl.setRenderTarget(m === mLista ? null : baja[0])
        gl.compile(cuarto, ojo)
      }
      gl.setRenderTarget(null)
    },
  }
}
