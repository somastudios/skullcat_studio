/* Escena · una hoja de papel, una lámpara y una sola luz
   Todo pasa en un canvas. Solo dibuja cuando algo cambió. 1 unidad = 100 mm. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CustomBlending, CylinderGeometry, DoubleSide, Group, LatheGeometry,
  LinearMipmapLinearFilter, LinearSRGBColorSpace, MaxEquation, Mesh, MirroredRepeatWrapping, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Points, Scene,
  ShaderMaterial, SRGBColorSpace, TextureLoader, TubeGeometry, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import * as L from '../../motor/index.js'
import * as G from './glsl.js'
import { BANDA, COLUMNAS, RENGLONES, SIN_GRABAR, formaDe, formaEntre, mm, suelta } from './formas.js'
import { hazCompas } from './compas.js'
import { hazPolilla } from './polilla.js'
import { CAMARA } from '../cuaderno/camara.js'
import { hazRevelado } from './revelado.js'
import { COLS, FILAS, hazRotulos } from './rotulo.js'

const { tope, suave, mezcla } = L
const v4 = (...a) => new Vector4(...a)

export const CAMPO = 26 // grados de la cámara, los mismos que en Blender
export const INCLINA = 0.155
export const MIRA = 1.28

/** `ruta`: dónde viven las imágenes. `quieto`: sin animaciones. `manual`: solo dibuja cuando se le pide. */
export function crea(canvas, { ruta = './', alPintar = () => {}, quieto = false, manual = false, detalle = 1, fijo = null, conPolilla = false, solo = false } = {}) {
  let gl
  try {
    gl = new WebGLRenderer({ canvas, antialias: false, alpha: solo, powerPreference: 'high-performance', preserveDrawingBuffer: manual })
  } catch {
    return null // sin WebGL la página es pura tinta
  }
  if (!gl.capabilities.maxVertexTextures) return null
  gl.outputColorSpace = LinearSRGBColorSpace // el paso a pantalla lo hacen los shaders
  // Sin tarjeta de video, el navegador la imita con el procesador: ahí va una versión con menos pixeles y menos malla.
  // Se ve casi igual y corre muchas veces más rápido
  const ligera = !manual && (() => {
    const x = gl.getContext().getExtension('WEBGL_debug_renderer_info')
    return !!x && /swiftshader|llvmpipe|software|basic render/i.test(gl.getContext().getParameter(x.UNMASKED_RENDERER_WEBGL))
  })()
  gl.setClearColor(0x050302, solo ? 0 : 1)
  const escena = new Scene()
  const camara = new PerspectiveCamera(CAMPO, 1, 0.1, 900)

  const U = {
    uDia: { value: 1 },
    uLuz: { value: 0 },
    uLuna: { value: 0 },
    uExpo: { value: 1 },
    uPantalla: { value: new Vector2(1, 1) },
    uVelo: { value: v4(0.001, 0.001, 0.001, 0) },
    uCuerpo: { value: v4(0.7, 0, 0.5, 0.5) },
    uSombra: { value: v4(90, 0, 0, 0) },
    uEmite: { value: Array.from({ length: 5 }, () => v4()) },
    uAncho5: { value: [0.6, 0.6, 0.6, 0.6, 0.6] },
    uFoco0: { value: new Vector3() },
    uFoco1: { value: new Vector3() },
    uPunto: { value: 1 },
    uHervor: { value: 0 },
    uCuarto: { value: 1 },
    uGato: { value: v4(0, 0, 1, 0) },
    uGatoSuave: { value: 0.12 },
    uPulso: { value: v4(0, 0, 0.1, 0) },
    uTiempo: { value: 0 },
    uAfuera: { value: new Vector2(1, 0) },
    uOnda: { value: v4(0, 0, -1, 1) },
    uRebote: { value: 0 }, uDesnudo: { value: 0 },
    uLente: { value: 0 },
    uPolilla: { value: v4(0, 0, 1, 0) },
    uPolillaG: { value: new Vector2(0, 1) },
    // el sol del cuaderno: ver VENTANA en glsl.js
    uAstro: { value: v4(0, 1, 0, 0) }, uCielo: { value: 0 }, uFondoZ: { value: -2.28 }, uHoja: { value: 2 },
    uVentana: { value: [new Vector3(), new Vector3(), new Vector3()] }, uVano: { value: v4(1, 1, 0.1, 0) }, uVano2: { value: new Vector2(0, 0.09) },
  }
  const rotulos = hazRotulos()
  const RU = { uRot: { value: rotulos.textura }, uRotCel: { value: v4(-1, -1, -1, -1) }, uRotLugar: { value: v4(1.7, 2, 0.8, 1.1) }, uRotVa: { value: new Vector2(1, 0) } }

  // — La hoja: un pliego que baja por la pared y sigue por la mesa, sin orilla a la vista
  const carga = new TextureLoader()
  let faltan = 0
  let avisaListo
  const texturas = new Promise((r) => (avisaListo = r))
  const textura = (src, esColor) => {
    faltan++
    const listo = () => {
      if (--faltan === 0) avisaListo()
      pide()
    }
    const t = carga.load(ruta + src, listo, undefined, listo)
    t.wrapS = t.wrapT = MirroredRepeatWrapping
    t.colorSpace = esColor ? SRGBColorSpace : NoColorSpace
    t.minFilter = LinearMipmapLinearFilter
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    return t
  }
  const uPapel = { value: textura('img/papel.webp', true) }
  const hoja = (() => {
    const { P, N, Uv, I } = pliego()
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(Uv), 2))
    geo.setIndex(I)
    return new Mesh(geo, new ShaderMaterial({ defines: { ROT_COLS: COLS.toFixed(1), ROT_FILAS: FILAS.toFixed(1) }, vertexShader: G.PAPEL_V, fragmentShader: G.PAPEL_F, side: DoubleSide, uniforms: { ...U, ...RU, uPapel, uArrugas: { value: textura('img/arrugas.webp', false) }, uGatoSD: { value: textura('img/gato-sd.png', false) } } }))
  })()
  hoja.frustumCulled = false
  escena.add(hoja)

  const halo = (fuerza, orden, z) => {
    const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ vertexShader: G.HALO_V, fragmentShader: G.HALO_F, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: { ...U, uColor: { value: new Color() }, uFuerza: { value: fuerza } } }))
    m.renderOrder = orden
    m.userData = { z, fuerza }
    m.frustumCulled = false
    escena.add(m)
    return m
  }
  const halos = [halo(0.1, 1, -0.4), halo(0.022, 9, 1.4)]

  // — La pantalla
  const lampara = new Group()
  escena.add(lampara)
  const PU = {
    ...U,
    uFormaA: { value: null }, uFormaB: { value: null },
    uNormalA: { value: null }, uNormalB: { value: null },
    uTintesA: { value: null }, uTintesB: { value: null },
    uTexA: { value: v4(90, 200, 1, 1) }, uTexB: { value: v4(90, 200, 1, 1) }, uMasA: { value: new Vector3() }, uMasB: { value: new Vector3() },
    uGrabA: { value: SIN_GRABAR.mapa }, uGrabB: { value: SIN_GRABAR.mapa }, uVaA: { value: SIN_GRABAR.va }, uVaB: { value: SIN_GRABAR.va }, uGrabA1: { value: v4(0, 1, 0, 1) }, uGrabA2: { value: v4(1, 1, 1, 0) }, uGrabB1: { value: v4(0, 1, 0, 1) }, uGrabB2: { value: v4(1, 1, 1, 0) },
    uPaso: { value: 1 }, uImpreso: { value: 1 }, uAbre: { value: 0 }, uSube: { value: 0.5 }, uFino: { value: 0 },
    uCortes: { value: [2, 2, 2, 2, 2, 2, 2] },
    uAltoAB: { value: new Vector2(1, 1) },
  }
  const rejilla = (nu, nv) => {
    const P = new Float32Array((nu + 1) * (nv + 1) * 3)
    const I = new Uint32Array(nu * nv * 6)
    let k = 0
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) (P[k] = i / nu), (P[k + 1] = j / nv)
    k = 0
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i
        I.set([a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2], k)
        k += 6
      }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(P, 3))
    g.setIndex(new BufferAttribute(I, 1))
    return g
  }
  const fina = detalle > 0.7 && !ligera
  const mallaPantalla = ligera ? rejilla(96, 80) : rejilla(fina ? 480 : 256, fina ? 288 : 176)
  PU.uFino.value = fina ? 1 : 0
  const defs = { COLUMNAS, RENGLONES, BANDA: BANDA.toFixed(3) }
  const pantalla = new Mesh(mallaPantalla, new ShaderMaterial({ defines: defs, vertexShader: G.PANTALLA_V, fragmentShader: G.PANTALLA_F, side: DoubleSide, transparent: true, uniforms: PU }))
  pantalla.frustumCulled = false
  pantalla.renderOrder = 4
  // El dibujo es transparente (se ve el papel), pero lo de adelante tapa a lo de atrás:
  // primero se marca solo la profundidad y luego se pinta.
  const fondo = new Mesh(mallaPantalla, new ShaderMaterial({ defines: defs, vertexShader: G.PANTALLA_V, fragmentShader: 'precision highp float; varying float vH, vPieza; uniform float uImpreso, uAbre; void main() { if (vH > uImpreso) discard; if (uAbre > .0005 && abs(fract(vPieza + .5) - .5) > .002) discard; gl_FragColor = vec4(0.); }', side: DoubleSide, colorWrite: false, uniforms: PU }))
  fondo.frustumCulled = false
  fondo.renderOrder = 1.5
  lampara.add(fondo, pantalla)

  // — Las bases, el poste, el foco y el cable
  const oscuro = new ShaderMaterial({ vertexShader: G.OSCURO_V, fragmentShader: G.OSCURO_F, side: DoubleSide, uniforms: U })
  const bases = hazBases(oscuro)
  for (const k in bases) {
    bases[k].visible = false
    bases[k].traverse((o) => ((o.renderOrder = 3), (o.frustumCulled = false)))
    lampara.add(bases[k])
  }
  const poste = new Mesh(new CylinderGeometry(0.075, 0.09, 1, 28), oscuro)
  poste.renderOrder = 3
  poste.frustumCulled = false
  poste.visible = false
  lampara.add(poste)
  // — Su sombra de día, en la mesa y en la pared. Se queda con lo más oscuro: donde se enciman dos pedazos no se hace más negra.
  // Se dibuja aparte, a la mitad de tamaño (la capa 3 de la cámara), y al ponerla se difumina
  const sombras = []
  const mapa = solo ? new WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: false, generateMipmaps: false }) : null
  const uTinta = { value: new Color() }
  if (solo) for (const plano of [0, 1]) {
    const hazla = (de, uniforms, defines, vertexShader, hondo) => {
      const m = new Mesh(de.geometry, new ShaderMaterial({ defines: { SOMBRA: 1, ...defines }, vertexShader, fragmentShader: G.SOMBRA_F, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { ...uniforms, uPlano: { value: plano }, uTinta: hondo < 0.8 ? uTinta : { value: new Color(0, 0, 0) }, uHondo: { value: hondo } } }))
      m.frustumCulled = false
      m.layers.set(3)
      m.visible = false
      if (de.parent) de.parent.add(m)
      m.position.copy(de.position)
      m.rotation.copy(de.rotation)
      sombras.push(m)
      return m
    }
    hazla(pantalla, PU, { ...defs, SOMBRA_PANTALLA: 1 }, G.PANTALLA_V, 0.72)
    for (const k in bases) for (const p of bases[k].isGroup ? [...bases[k].children].filter((q) => q.material === oscuro) : [bases[k]]) {
      const m = hazla(p, U, {}, G.OSCURO_V, 0.82)
      if (!bases[k].isGroup) m.userData.de = bases[k] // no es su hija: copia su tamaño en cada cuadro
    }
  }
  const pone = solo ? new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: G.PONE_V, fragmentShader: G.PONE_F, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uMapa: { value: mapa.texture }, uDonde: { value: v4() } } })) : null
  if (pone) {
    pone.frustumCulled = pone.visible = false
    pone.renderOrder = 0.5
    escena.add(pone)
  }
  const FU = { ...U, uRosca: { value: 0 }, uEscalaFoco: { value: 1 } }
  const matFoco = new ShaderMaterial({ vertexShader: G.OSCURO_V, fragmentShader: G.FOCO_F, side: DoubleSide, uniforms: FU })
  const focos = hazFocos(matFoco)
  for (const k in focos) {
    focos[k].renderOrder = 1
    focos[k].frustumCulled = false
    focos[k].visible = false
    lampara.add(focos[k])
  }
  const cable = new Mesh(new TubeGeometry(new CatmullRomCurve3(CABLE.map((p) => new Vector3(...p))), 120, 0.021, 8), oscuro)
  cable.renderOrder = 2
  cable.frustumCulled = false
  escena.add(cable)

  // — La boquilla que corre por la orilla mientras se imprime
  const boquilla = new Mesh(new LatheGeometry([[0, 0], [0.016, 0], [0.055, 0.075], [0.055, 0.13], [0.1, 0.13], [0.1, 0.24], [0.04, 0.24], [0.04, 0.46], [0.075, 0.46], [0.075, 0.5], [0, 0.5]].map(([x, y]) => new Vector2(x, y)), 26), new ShaderMaterial({ vertexShader: G.OSCURO_V, fragmentShader: G.BOQUILLA_F, uniforms: { ...U, uPunta: { value: 0 } } }))
  boquilla.renderOrder = 6
  boquilla.frustumCulled = false
  boquilla.visible = false
  lampara.add(boquilla)

  // — Polvo: solo se ve donde le pega la luz
  const polvo = (() => {
    const n = fina ? 80 : 36
    const P = new Float32Array(n * 3)
    const V = new Float32Array(n * 4)
    const r = L.azar(5)
    for (let i = 0; i < n; i++) {
      P.set([(r() - 0.5) * 3.6, 0.3 + r() * 2.4, r() * 2 - 0.7], i * 3)
      V.set([0.25 + r() * 0.75, r() * 60, r() * 6.28, r()], i * 4)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(P, 3))
    g.setAttribute('aVida', new BufferAttribute(V, 4))
    const m = new Points(g, new ShaderMaterial({ vertexShader: G.POLVO_V, fragmentShader: G.POLVO_F, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: U }))
    m.frustumCulled = false
    m.renderOrder = 8
    escena.add(m)
    return m
  })()

  const polilla = conPolilla && !quieto && !ligera ? hazPolilla(U) : null
  if (polilla) escena.add(polilla.malla)

  // ── Estado y animación ──────────────────────────────────────────────────────────────────
  let A = null
  let B = null
  let diseno = null
  const an = { paso: 1, dur: 1, dia: 1, luz: 0, impreso: 1, abre: 0, gato: 0 } // lo que se ve
  const meta = { dia: 1, luz: 0, impreso: 1, abre: 0, gato: 0 } // a dónde va
  const ritmo = { impreso: 1 / 1.25, gato: 1.4, abre: 5 }
  let fuerza = 1 // la voz mueve la luz
  let giro = 0
  let vel = 0
  let prende = 0
  let adapta = 0 // los ojos se acostumbran cuando se prende
  let encuadre = { x: 0, y: 0, zoom: 1 }
  const vista = { x: 0, y: 0, zoom: 1 }
  const ladea = { x: 0, y: 0, mx: 0, my: 0 } // el paralaje del mouse o del celular
  const velo = v4(0.001, 0.001, 0.001, 0) // a dónde va lo que se oscurece
  let lente = 0
  let empuje = 0
  let empujeMeta = 0
  let cine = null // { alto, k, cx, cy } de la película, y cuánto manda
  let marco = 0
  let antes = 0
  let vivo = !manual
  let W = 1
  let H = 1
  let dpr = 1
  let onda = null // { p, va, dur, adentro, afuera }: el día y la noche salen del foco
  let golpe = 0 // al terminar de cambiar, la luz se pasa tantito y regresa
  const letras = { paso: 1, dur: 0.9, fuerza: 0, meta: 0 }
  // La resolución se ajusta sola para nunca bajar de velocidad
  const compas = hazCompas({ minima: ligera ? 0.5 : 0.42, inicial: manual ? 1 : ligera ? 0.5 : detalle > 0.7 ? 1 : 0.8, florece: ligera ? 0 : 1 })
  let ultimoToque = performance.now()
  let alterna = false
  let capa = null // otra escena que se dibuja encima o en lugar de esta (el gato de luz)

  const poca = (globalThis.navigator?.deviceMemory || 8) <= 3 // gigas de memoria
  const foto = hazRevelado(gl, { muestras: ligera ? 0 : poca ? 2 : 4 })
  const pide = () => {
    if (!marco && vivo) marco = requestAnimationFrame(cuadro)
  }

  let puesto = ''
  function mide() {
    W = canvas.clientWidth || innerWidth
    H = canvas.clientHeight || innerHeight
    dpr = Math.min(globalThis.devicePixelRatio || 1, ligera ? 1 : poca ? 1.5 : W < 800 ? 2 : 1.6)
    if (fijo) { // para un video: siempre los mismos pixeles, sin importar la pantalla
      ;[W, H] = fijo.map((v) => v / 2)
      dpr = 2
    }
    // la barra del navegador aparece y se va al deslizar, y cada vez avisa que cambió el tamaño. Si aquí no cambió, no se toca nada:
    // volver a pedir la memoria es un tirón a la vista
    const k = `${W}×${H}×${dpr}`
    if (k === puesto) return pide()
    puesto = k
    gl.setPixelRatio(dpr)
    gl.setSize(W, H, false)
    foto.mide(W * dpr, H * dpr)
    compas.minima = tope(Math.sqrt((ligera ? 1e5 : 2.3e5) / (W * H * dpr * dpr)), 0.3, ligera ? 0.5 : 0.42) // hasta cien mil pixeles sin tarjeta de video, y el doble con una floja
    U.uRebote.value = W / H > 0.86 ? 1 : 0 // la misma raya con la que index.html escoge la película
    pide()
  }

  /** Dónde queda la lámpara para un encuadre: distancia, pixeles por unidad y centro en la pantalla. */
  const receta = (v, w = W, h = H) => {
    const alto = Math.max(4.25, 3.5 / (w / h)) / v.zoom
    return { alto, k: h / alto, cx: w * (0.5 + v.x), cy: h * (0.5 - v.y) }
  }
  const mira = new Vector3(0, MIRA, 0)
  const rato = globalThis.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1200 }) : (f) => setTimeout(f, 60)
  // Sobre el cuaderno la lámpara va sola y sin fondo, vista con la misma cámara con que se rindieron las hojas
  let sitio = null // dónde quedó la foto en la pantalla: { lado, x, y, w, h }
  let vuelo = null // { p, dist, el, az, mira, cx, cy }: de la lámpara de cerca al gato completo
  function acomoda() {
    if (sitio && !(vuelo && vuelo.p > 0)) {
      const c = CAMARA[sitio.lado]
      const campo = 2 * Math.atan((18 / c.lente) / (c.foto > 1 ? c.foto : 1))
      const e = c.escala || 1 // más grande la lámpara es lo mismo que más cerca la cámara
      camara.position.set(...c.de.map((v) => v / e))
      camara.lookAt(mira.set(...c.a.map((v) => v / e)))
      camara.rotateY(-ladea.x * 0.012)
      camara.near = 1
      camara.fov = (campo * 180) / Math.PI
      camara.aspect = c.foto
      camara.setViewOffset(sitio.w, sitio.h, -sitio.x, -sitio.y - c.sube * Math.max(sitio.w, sitio.h), W, H)
      camara.updateProjectionMatrix()
      camara.updateMatrixWorld()
      camara.matrixWorldInverse.copy(camara.matrixWorld).invert()
      return
    }
    if (camara.fov !== CAMPO) camara.fov = CAMPO
    let r = receta(vista)
    let elV = INCLINA
    let azV = 0
    mira.set(0, MIRA, 0)
    if (vuelo && vuelo.p > 0) {
      const p = vuelo.p
      const d0 = r.alto
      const d1 = vuelo.dist
      const alto = Math.exp(mezcla(Math.log(d0), Math.log(d1), p))
      const q = (alto - d0) / (d1 - d0) // se corre al paso que se aleja: tu lámpara nunca brinca en la pantalla
      const c = { cx: mezcla(r.cx, vuelo.cx * W, q), cy: mezcla(r.cy, vuelo.cy * H, q) }
      r = { alto, k: H / alto, ...c }
      elV = mezcla(INCLINA, vuelo.el, suave(tope(p * 1.9, 0, 1)))
      azV = mezcla(0, vuelo.az, p)
      mira.lerp(vuelo.mira, q)
    }
    if (cine && cine.p > 0) {
      const c = cineEn(cine)
      const p = cine.p
      r = { alto: mezcla(r.alto, c.alto, p), k: mezcla(r.k, c.k, p), cx: mezcla(r.cx, c.cx, p), cy: mezcla(r.cy, c.cy, p) }
    }
    const dist = (r.alto / 2 / Math.tan((CAMPO * Math.PI) / 360)) * (1 - empuje * 0.05)
    const az = azV + ladea.x * 0.05
    const el = elV + ladea.y * 0.03 + empuje * 0.035
    camara.position.set(mira.x + Math.sin(az) * Math.cos(el) * dist, mira.y + Math.sin(el) * dist, mira.z + Math.cos(az) * Math.cos(el) * dist)
    camara.near = Math.max(0.1, dist * 0.02)
    camara.lookAt(mira)
    const full = r.k * r.alto
    camara.aspect = W / H
    camara.setViewOffset(full * camara.aspect, full, (full * camara.aspect) / 2 - r.cx, full / 2 - r.cy, W, H)
    camara.updateProjectionMatrix()
    camara.updateMatrixWorld()
    camara.matrixWorldInverse.copy(camara.matrixWorld).invert()
  }
  /** El cuadro de la película recortado como `object-fit: cover`. */
  const cineEn = ({ ancho, alto, encuadre: e }) => {
    const s = Math.max(W / ancho, H / alto)
    const r = receta(e, ancho * s, alto * s)
    return { alto: r.alto, k: r.k, cx: r.cx - (ancho * s - W) / 2, cy: r.cy - (alto * s - H) / 2 }
  }

  // El sol y la ventana de de_dia, en blender/rinde.py: las mismas medidas
  const SOL = { fin: [-0.74, -0.56, 0.6], ini: [-0.95, -0.26, 0.17], mira: [0, -1.7, 1.3], lejos: 9.5, lampara: 3.1, acostado: 0.75, alta: { ancho: 2.75, alto: 3.4, palo: 0.1, de: 0, hoja: 2.43 }, ancha: { ancho: 5, alto: 3.6, palo: 0.11, de: 1.7, hoja: 5.88 } }
  const calor = new Color('#ffd9a8')
  const PELON = new Color(0.62, 0.36, 0.135) // lo que alumbra el foco solo, por cada quinta parte. Medido contra el último cuadro de la película
  const tmpC = new Color()
  function ponMeta() {
    if (!A || !B) return
    const p = an.paso
    const t = suave(p)
    const m = (k) => mezcla(A[k], B[k], t)
    const cambia = A.base !== B.base
    const cual = cambia && p < 0.5 ? A : B
    const bajo = 0.05
    const altoBase = !cambia ? m('altoBase') : p < 0.5 ? mezcla(A.altoBase, bajo, suave(p * 2)) : mezcla(bajo, B.altoBase, suave(p * 2 - 1))
    const alto = m('alto')
    const cuello = m('cuello')
    const pie = cambia ? cual.pie : m('pie')
    PU.uSube.value = altoBase
    for (const k in bases) bases[k].visible = k === cual.base
    bases[cual.base].scale.set(pie, Math.max(0.01, altoBase - (cual.base === 'disco' ? 0 : 0.004)), pie)
    const f = p < 0.5 ? A.foco : B.foco
    const sube = mezcla(A.foco.sube, B.foco.sube, t)
    const poste_ = Math.max(cuello, sube)
    poste.visible = poste_ > 0.03
    poste.scale.set(1, Math.max(0.01, poste_), 1)
    poste.position.y = altoBase + poste_ / 2
    for (const k in focos) focos[k].visible = k === f.id
    focos[f.id].position.y = altoBase + sube
    FU.uRosca.value = altoBase + sube
    U.uFoco0.value.set(0, altoBase + mezcla(A.foco.y0, B.foco.y0, t), 0)
    U.uFoco1.value.set(0, altoBase + mezcla(A.foco.y1, B.foco.y1, t), 0)
    const abre = an.abre * 0.32
    PU.uAbre.value = abre
    const ancho = m('ancho')
    U.uCuerpo.value.set(ancho * 0.92, alto * an.impreso, altoBase, pie * (cual.base === 'cono' ? 0.65 : 0.95))
    const s = p < 0.5 ? A.sombra : B.sombra
    U.uSombra.value.set(s[0], s[1], s[2], U.uSombra.value.w)
    let suma = 0
    tmpC.setRGB(0, 0, 0)
    const foco = altoBase + (mezcla(A.foco.y0, B.foco.y0, t) + mezcla(A.foco.y1, B.foco.y1, t)) / 2
    U.uDesnudo.value = 1 - suave(tope(an.impreso * 2.2, 0, 1))
    pantalla.visible = fondo.visible = an.impreso > 0.002 // sin nada impreso quedaba un anillo de un pixel
    for (let i = 0; i < 5; i++) {
      const a = A.emite[i]
      const b = B.emite[i]
      const prendida = suave(tope(an.impreso * 5 - i, 0, 1))
      const pelon = 1 - prendida // por donde todavía no hay pantalla sale la luz del foco, sin color
      const e = U.uEmite.value[i]
      e.set(mezcla(a.r, b.r, t) * prendida * calor.r + PELON.r * pelon, mezcla(a.g, b.g, t) * prendida * calor.g + PELON.g * pelon, mezcla(a.b, b.b, t) * prendida * calor.b + PELON.b * pelon, mezcla(foco, altoBase + mezcla(a.y, b.y, t) + abre * 0.5, prendida))
      U.uAncho5.value[i] = mezcla(0.2, mezcla(a.ancho, b.ancho, t), prendida)
      tmpC.r += e.x
      tmpC.g += e.y
      tmpC.b += e.z
      suma += Math.max(e.x, e.y, e.z)
    }
    if (suma > 0) tmpC.multiplyScalar(1 / suma)
    halos.forEach((h, i) => {
      h.visible = U.uCuarto.value > 0.02
      h.position.set(0, altoBase + alto * 0.5, h.userData.z)
      h.scale.setScalar(i ? alto * 2.6 : alto * 3.4 + 1.2)
      h.updateMatrixWorld()
      h.material.uniforms.uColor.value.copy(tmpC)
      h.material.uniforms.uFuerza.value = h.userData.fuerza * tope(suma / 3, 0, 1.4) * mezcla(0.35, 1, an.impreso) * U.uCuarto.value
    })
    const cortes = p >= 1 ? B.cortes : []
    for (let i = 0; i < 7; i++) PU.uCortes.value[i] = cortes[i] ?? 2
  }

  function ponFormas(a, b) {
    if (A !== a) suelta(A)
    A = a
    B = b
    PU.uFormaA.value = a.pos
    PU.uFormaB.value = b.pos
    PU.uNormalA.value = a.nor
    PU.uNormalB.value = b.nor
    PU.uTintesA.value = a.tin
    PU.uTintesB.value = b.tin
    PU.uTexA.value.set(...a.tex)
    PU.uTexB.value.set(...b.tex)
    PU.uMasA.value.set(...a.mas)
    PU.uMasB.value.set(...b.mas)
    for (const [k, f] of [['A', a.grabado], ['B', b.grabado]]) {
      PU['uGrab' + k].value = f.mapa
      PU['uVa' + k].value = f.va
      PU[`uGrab${k}1`].value.set(...f.uno)
      PU[`uGrab${k}2`].value.set(...f.dos)
    }
  }

  /** Cambia de lámpara. `ms: 0` la pone de golpe; `rapido` no calcula el foco (para arrastrar un control). */
  function pon(d, { ms = 1150, rapido = false } = {}) {
    const nueva = formaDe(d, rapido)
    // si ya es esa, o ya va para allá, se deja terminar
    if (B === nueva && ms && !quieto) {
      diseno = d
      return pide()
    }
    if (!B) ponFormas(nueva, nueva)
    else if (B !== nueva || an.paso < 1) ponFormas(an.paso >= 1 ? B : an.paso <= 0 ? A : formaEntre(A, B, an.paso), nueva)
    diseno = d
    an.paso = ms && !quieto ? 0 : 1
    an.dur = Math.max(1, ms)
    PU.uPaso.value = an.paso
    ponMeta()
    pide()
  }

  /** Entre dos lámparas, en el punto exacto que diga el scroll: 0 es la primera, 1 la segunda. */
  function entre(d1, d2, p) {
    const a = formaDe(d1)
    const b = formaDe(d2)
    if (A !== a || B !== b) ponFormas(a, b)
    an.paso = p
    PU.uPaso.value = p
    diseno = p < 0.5 ? d1 : d2
    ponMeta()
    pide()
  }

  function cuadro(t) {
    marco = 0
    const ms = antes ? t - antes : 0
    const dt = Math.min(0.05, ms / 1000 || 0.016)
    if (ms && !document.hidden && !manual) compas.cuida(ms)
    antes = t
    const sigue = avanza(dt)
    const flota = !quieto && fina && compas.escala > 0.8 && an.dia < 0.5 && an.luz > 0.3 && t - ultimoToque < 14000 && !api.oculta
    alterna = !alterna
    if (sigue || !flota || alterna) pinta(sigue || flota ? compas.escala : 1) // cuando ya nada se mueve, el último cuadro va con toda la resolución
    if (sigue || flota) pide()
    else {
      antes = 0
      compas.olvida()
    }
  }
  const orillaDe = new Vector3()
  function correBoquilla(dt) {
    const imprime = an.impreso > 0.002 && an.impreso < 0.999 && B
    boquilla.visible = !!imprime
    if (!imprime) return
    boquilla.userData.u = ((boquilla.userData.u || 0) + dt * 1.35) % 1
    let j = 0
    while (j < RENGLONES - 1 && B.P[j * COLUMNAS * 4 + 3] < an.impreso) j++
    const k = (j * COLUMNAS + Math.floor(boquilla.userData.u * COLUMNAS)) * 4
    orillaDe.set(B.P[k], an.impreso * B.alto + PU.uSube.value, B.P[k + 2])
    boquilla.position.lerp(orillaDe, dt > 0.04 ? 1 : 0.55)
    boquilla.position.y = orillaDe.y + 0.004
    boquilla.material.uniforms.uPunta.value = boquilla.position.y
  }

  function avanza(dt) {
    // lo que va pegado al dedo no se mueve solo, pero mientras se mueve cuenta igual: si no, cada cuadro saldría a toda resolución
    let sigue = toco > 0
    if (toco) toco--
    U.uTiempo.value += dt
    if (an.paso < 1 && an.dur > 1) {
      an.paso = Math.min(1, an.paso + (dt * 1000) / an.dur)
      if (an.paso >= 1) golpe = 1
      PU.uPaso.value = an.paso
      ponMeta()
      sigue = true
    }
    if (an.impreso !== meta.impreso) {
      const v = dt * ritmo.impreso
      an.impreso = an.impreso < meta.impreso ? Math.min(meta.impreso, an.impreso + v) : Math.max(meta.impreso, an.impreso - v * 1.6)
      PU.uImpreso.value = an.impreso >= 1 ? 1.01 : an.impreso
      ponMeta()
      sigue = true
    }
    correBoquilla(dt)
    const acerca = (k, rapidez, o = an, m = meta) => {
      const dif = m[k] - o[k]
      if (Math.abs(dif) < 0.0015) {
        if (o[k] !== m[k]) o[k] = m[k]
        return false
      }
      o[k] += dif * (1 - Math.exp(-dt * rapidez))
      return (sigue = true)
    }
    if (onda) {
      onda.p += (dt / onda.dur) * onda.va
      if (onda.p >= 1 || onda.p <= 0) {
        Object.assign(an, onda.p >= 1 ? onda.adentro : onda.afuera)
        onda = null
      }
      sigue = true
    } else {
      acerca('dia', meta.dia < an.dia ? 5.5 : 3.2)
      acerca('luz', meta.luz > an.luz ? 9 : 7)
    }
    if (golpe > 0) {
      golpe = Math.max(0, golpe - dt * 2.4)
      sigue = true
    }
    if (letras.paso < 1) {
      letras.paso = Math.min(1, letras.paso + dt / letras.dur)
      sigue = true
    }
    acerca('fuerza', letras.meta > letras.fuerza ? 5 : 7, letras, { fuerza: letras.meta })
    if (acerca('abre', ritmo.abre)) ponMeta()
    acerca('gato', ritmo.gato)
    if (prende > 0) {
      prende = Math.max(0, prende - dt) // el titubeo del foco al prender
      sigue = true
    }
    if (adapta > 0) {
      adapta = Math.max(0, adapta - dt * 0.75)
      sigue = true
    }
    for (const k of ['x', 'y', 'zoom']) {
      const dif = encuadre[k] - vista[k]
      if (Math.abs(dif) < 0.0004) vista[k] = encuadre[k]
      else {
        vista[k] += dif * (1 - Math.exp(-dt * 4.6))
        sigue = true
      }
    }
    if (Math.abs(lente - U.uLente.value) < 0.004) U.uLente.value = lente
    else {
      U.uLente.value += (lente - U.uLente.value) * (1 - Math.exp(-dt * 4))
      sigue = true
    }
    if (Math.abs(empujeMeta - empuje) < 0.001) empuje = empujeMeta
    else {
      empuje += (empujeMeta - empuje) * (1 - Math.exp(-dt * 5))
      sigue = true
    }
    const uv = U.uVelo.value
    if (Math.abs(uv.x - velo.x) + Math.abs(uv.y - velo.y) + Math.abs(uv.z - velo.z) + Math.abs(uv.w - velo.w) < 0.004) uv.copy(velo)
    else {
      uv.lerp(velo, 1 - Math.exp(-dt * 6))
      sigue = true
    }
    for (const [k, m] of [['x', 'mx'], ['y', 'my']]) {
      const dif = ladea[m] - ladea[k]
      if (Math.abs(dif) < 0.002) ladea[k] = ladea[m]
      else {
        ladea[k] += dif * (1 - Math.exp(-dt * 3.4))
        sigue = true
      }
    }
    if (cine && cine.va) {
      cine.t = Math.min(1, cine.t + dt / cine.dur)
      cine.p = 1 - suave(cine.t)
      if (cine.t >= 1) cine = null
      sigue = true
    }
    if (Math.abs(vel) > 0.004) {
      giro += vel * dt
      vel *= Math.pow(0.055, dt)
      sigue = true
    } else vel = 0
    if (capa?.avanza(dt)) sigue = true
    if (polilla && B) {
      if (compas.escala < 0.55 || (vuelo && vuelo.p > 0.01) || an.impreso < 0.05) polilla.seVa()
      const t = suave(an.paso)
      if (polilla.avanza(dt, { B, giro, altoBase: PU.uSube.value, alto: mezcla(A.alto, B.alto, t), ancho: mezcla(A.ancho, B.ancho, t), foco: (U.uFoco0.value.y + U.uFoco1.value.y) / 2 })) sigue = true
    }
    return sigue
  }

  const donde = new Vector3()
  let toco = 0
  let callado = false // se está dibujando algo que nadie debe ver
  let compilada = null // la promesa de que ya están los materiales
  let yaCompilo = manual
  let piso = 0 // sobre el cuaderno, 0: atrás se ve la hoja. 1: la noche del gato
  let punto = 0 // para una foto, las líneas van más gruesas que un pixel
  let regulador = 1 // la luz de la hoja donde está parada
  function pinta(e = 1) {
    const k = dpr * e
    U.uPantalla.value.set(Math.round(W * k), Math.round(H * k))
    U.uPunto.value = punto || k
    const parpadeo = prende > 0 ? (prende > 0.3 ? 0.5 : prende > 0.23 ? 0.06 : prende > 0.15 ? 0.85 : prende > 0.12 ? 0.3 : 1) : 1
    const cambia = an.paso < 1 && an.dur > 1 ? 1 - 0.24 * Math.sin(an.paso * Math.PI) : 1 + 0.2 * golpe * golpe
    const va = onda ? onda.adentro : an
    U.uDia.value = va.dia
    U.uLuz.value = va.luz * parpadeo * fuerza * cambia * regulador
    if (onda) U.uAfuera.value.set(onda.afuera.dia, onda.afuera.luz * fuerza)
    RU.uRotVa.value.set(letras.paso, letras.fuerza)
    U.uExpo.value = 1 + 0.75 * adapta * adapta
    U.uGato.value.w = an.gato * parpadeo
    lampara.rotation.y = giro
    U.uSombra.value.w = -giro
    acomoda()
    if (onda) {
      donde.set(0, (U.uFoco0.value.y + U.uFoco1.value.y) / 2, 0).project(camara)
      const [x, y] = [((donde.x + 1) / 2) * W, ((donde.y + 1) / 2) * H]
      const lejos = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 120
      U.uOnda.value.set(x * k, y * k, 6 + lejos * Math.pow(onda.p, onda.adentro.dia ? 1.25 : 1.6), 60 + 0.24 * lejos * onda.p)
    } else U.uOnda.value.z = -1
    // antes de tiempo, dibujar detendría la página hasta que la tarjeta termine de compilar. El papel ya se ve: es el fondo
    if (!yaCompilo) return alPintar(api)
    const conSol = U.uAstro.value.w > 0.002
    if (conSol && diseno && uTinta.de !== diseno) {
      uTinta.de = diseno
      uTinta.value.setStyle(L.colorDe(diseno.colores[Math.floor((diseno.colores.length - 1) / 2)]).plastico, NoColorSpace).multiplyScalar(0.68)
    }
    for (const m of sombras) {
      m.visible = conSol && (m.userData.de ? m.userData.de.visible : true)
      if (m.userData.de) m.scale.copy(m.userData.de.scale)
    }
    if (pone) pone.visible = conSol
    if (conSol) {
      const [w, h] = [Math.max(2, Math.round(W * 0.6)), Math.max(2, Math.round(H * 0.6))]
      if (mapa.width !== w || mapa.height !== h) mapa.setSize(w, h)
      donde.set(0, 0, 0).project(camara)
      const r = (sitio ? sitio.h : H) * 0.0058
      pone.material.uniforms.uDonde.value.set(donde.x * 0.5 + 0.5, donde.y * 0.5 + 0.5, r / W, r / H)
      const era = camara.layers.mask
      camara.layers.set(3)
      gl.setRenderTarget(mapa)
      gl.render(escena, camara)
      camara.layers.mask = era
    }
    polvo.visible = (!sitio || !solo) && an.dia < 0.6 && an.luz > 0.05 && !quieto
    capa?.antes(camara, { W, H, dpr: k })
    foto.pinta(escena, camara, { escala: e, florece: compas.florece * (onda ? 1 : (1 - an.dia) * tope(an.luz * 1.4, 0, 1)), fondo: solo ? piso : 1, papel: solo && Boolean(sitio) })
    if (!callado) alPintar(api)
  }

  const tmp = new Vector3()
  const api = {
    gl, camara, escena, U, PU, lampara, L,
    get papel() { return uPapel.value },
    texturas,
    pon,
    entre,
    pide,
    mide,
    acomoda,
    get diseno() { return diseno },
    get ancho() { return W },
    get alto() { return H },
    get noche() { return meta.dia < 0.5 },
    /** Qué tan de día se ve, también a media onda: 1 de día, 0 de noche. */
    get dia() { return onda ? mezcla(onda.afuera.dia, onda.adentro.dia, suave(onda.p)) : an.dia },
    get giro() { return giro },
    get formas() { return [A, B] },
    get medidas() {
      const t = suave(an.paso)
      return { alto: PU.uSube.value + mezcla(A.alto, B.alto, t), radio: Math.max(mezcla(A.ancho, B.ancho, t), mezcla(A.pie, B.pie, t)), base: PU.uSube.value }
    },
    /** Dónde está la luz en la pantalla y de qué color sale: con eso la página alumbra sus letras. */
    get foco() {
      const [x, y] = api.proyecta(0, ((U.uFoco0.value.y + U.uFoco1.value.y) / 2) * 100)
      return { x, y, r: tmpC.r, g: tmpC.g, b: tmpC.b, fuerza: U.uLuz.value * an.impreso * (1 - an.dia), px: receta(vista).k, alcance: (3.1 * H * vista.zoom) / 4.25 }
    },
    /** Dónde está la foto del cuaderno: ahí mismo se para la lámpara. */
    sitio(s) {
      sitio = s
      U.uLuna.value = s ? 1 - U.uCielo.value : 0
      api.vaSol = -1
      toco = 2
      pide()
    },
    /** De día en el cuaderno: qué tan claro está y por dónde va el sol, de 0 a 1. */
    sol(claro, va) {
      if (claro === U.uCielo.value && (!claro || va === api.vaSol)) return
      api.vaSol = va
      const e = (sitio && CAMARA[sitio.lado].escala) || 1
      const enEscena = (x, y, z) => new Vector3(x, z, -y) // de los ejes de Blender a los de aquí
      const fin = enEscena(...SOL.fin).normalize()
      const s = enEscena(...SOL.ini).normalize().lerp(fin, va).normalize()
      U.uAstro.value.set(s.x, s.y, s.z, claro)
      U.uCielo.value = claro
      U.uLuna.value = sitio ? 1 - claro : 0
      const [c, x, y] = U.uVentana.value
      c.copy(enEscena(...SOL.mira)).addScaledVector(fin, SOL.lejos)
      c.z -= SOL.lampara
      if (sitio) c.x += CAMARA[sitio.lado].de[0] // la lámpara no está en medio de la hoja
      c.divideScalar(e)
      x.set(0, 1, 0).cross(fin).normalize()
      y.copy(fin).cross(x).normalize()
      const w = SOL[sitio?.lado || 'alta']
      U.uVano.value.set(w.ancho / e, w.alto / e, w.palo / e, w.de / e)
      U.uVano2.value.set(SOL.acostado / e, 0.09 / e)
      U.uFondoZ.value = -SOL.lampara / e
      U.uHoja.value = w.hoja / e
      toco = 2
      pide()
    },
    /** Qué tanto tapa lo de atrás, de 0 a 1. */
    fondo(k) {
      if (piso === k) return
      piso = k
      toco = 2
      pide()
    },
    /** De noche o de día. Prender hace titubear el foco un instante. */
    luz(noche, { ya = false, segundos = noche ? 1.05 : 1.2 } = {}) {
      const igual = meta.dia === (noche ? 0 : 1)
      if (noche && meta.luz < 0.5 && !ya) {
        prende = 0.46
        adapta = 1
      }
      const afuera = { dia: an.dia, luz: an.luz }
      meta.dia = noche ? 0 : 1
      meta.luz = noche ? 1 : 0
      if (ya || quieto) {
        an.dia = meta.dia
        an.luz = meta.luz
        prende = adapta = 0
        onda = null
      } else if (!igual) {
        if (onda) onda.va *= -1 // se arrepintió a medio camino: la onda se regresa por donde vino
        else onda = { p: 0.0001, va: 1, dur: segundos, adentro: { dia: meta.dia, luz: meta.luz }, afuera }
        Object.assign(an, { dia: meta.dia, luz: meta.luz })
      }
      ultimoToque = performance.now()
      pide()
    },
    /** La misma luz que la hoja donde está parada: se baja con el dedo y se prende junto con ella. */
    regula(v) {
      if (v === regulador) return
      regulador = v
      toco = 2
      pide()
    },
    /** Solo la luz, sin cambiar de día a noche: para apagar la lámpara y quedarse a oscuras. */
    foquito(si, { ya = false } = {}) {
      if (si && meta.luz < 0.5) prende = 0.46
      meta.luz = si ? 1 : 0
      if (ya) an.luz = meta.luz
      pide()
    },
    /** Lo que va pintado en la pared, un pedazo de cada lado de la lámpara. Sin nada, se despinta. */
    letrero(partes, { ya = false, segundos = 0.95, lugar } = {}) {
      if (lugar) RU.uRotLugar.value.set(...lugar)
      if (!partes) letras.meta = 0
      else {
        const c = RU.uRotCel.value
        const [i, d] = partes.map((p) => rotulos.celda(p))
        if (letras.fuerza < 0.02 || ya) c.set(i, d, i, d)
        else if (c.z !== i || c.w !== d) {
          // si iba a la mitad, se queda con lo que más se veía
          if (letras.paso > 0.5) c.set(c.z, c.w, i, d)
          else c.set(c.x, c.y, i, d)
          letras.paso = 0
          letras.dur = segundos
        }
        letras.meta = 1
      }
      if (ya || quieto) {
        letras.paso = 1
        letras.fuerza = letras.meta
        if (partes) RU.uRotCel.value.set(...partes.map((p) => rotulos.celda(p)), ...partes.map((p) => rotulos.celda(p)))
      }
      pide()
    },
    /** La polilla da unas vueltas y se posa. */
    polilla(seg) {
      if (!polilla || compas.escala < 0.55) return
      polilla.vuela(seg)
      pide()
    },
    /** Algo se acercó a ese punto de la pantalla: si ahí está posada, se va. */
    espanta(x, y) {
      if (polilla?.modo !== 'posada') return
      const p = polilla.pos
      const [a, b] = api.proyecta(p.x * 100, p.y * 100, p.z * 100)
      if (polilla.espanta(Math.hypot(a - x, b - y))) pide()
    },
    /** Un bajón de luz. */
    parpadea() {
      prende = 0.46
      pide()
    },
    /** 0: no hay nada sobre el papel. 1: la lámpara completa. `segundos`: lo que tarda. */
    imprime(hasta, { ya = false, segundos = 1.25 } = {}) {
      ritmo.impreso = 1 / segundos
      if (ya || quieto) {
        an.impreso = meta.impreso = hasta
        PU.uImpreso.value = hasta >= 1 ? 1.01 : hasta
        boquilla.visible = false
        ponMeta()
      } else meta.impreso = hasta
      pide()
    },
    encuadra(e, ya = false) {
      encuadre = { x: 0, y: 0, zoom: 1, ...e }
      if (ya || quieto) Object.assign(vista, encuadre)
      if (ya) toco = 2
      pide()
    },
    /** Se pone en el lugar de la cámara de la película. `suelta()` la regresa sola a su lugar. */
    cine(c) {
      cine = { ...c, p: 1, t: 0, va: false }
      pide()
      return { suelta: (seg = 1.4) => cine && Object.assign(cine, { va: true, dur: quieto ? 0.001 : seg }) && pide() }
    },
    /** Oscurece donde va el texto: abajo, a la izquierda o arriba (0 a 1). */
    velo({ abajo = 0.001, izquierda = 0.001, arriba = 0.001, fuerza: f = 0.9 } = {}, ya = false) {
      velo.set(abajo, izquierda, arriba, f)
      if (ya || quieto) U.uVelo.value.copy(velo)
      pide()
    },
    /** 1: la lámpara enfocada y la pared suave. 0: todo nítido. */
    enfoca(k, ya = false) {
      lente = k
      if (ya || quieto) U.uLente.value = k
      pide()
    },
    /** Un acercamiento leve que va con el dedo, de −0.5 a 0.5. */
    empuja(q) {
      if (q === empujeMeta) return
      empujeMeta = quieto ? 0 : q
      pide()
    },
    /** Por dónde va la onda, de 0 a 1. Sin onda, 1. */
    get onda() { return onda ? (onda.va > 0 ? onda.p : 1 - onda.p) : 1 },
    /** Cuánto va impreso, de 0 a 1. */
    get impreso() { return meta.impreso === 0 ? 0 : an.impreso },
    gira(delta, inercia = 0) {
      giro += delta
      toco = 2
      vel = tope(inercia, -7, 7)
      ultimoToque = performance.now()
      pide()
    },
    ponGiro(g) {
      giro = g
      vel = 0
      pide()
    },
    /** El mouse o la inclinación del celular, de −1 a 1. */
    asoma(x, y) {
      if (quieto || api.oculta) return
      ladea.mx = tope(x, -1, 1)
      ladea.my = tope(y, -1, 1)
      ultimoToque = performance.now()
      pide()
    },
    /** Separa las piezas para enseñar cómo se arma. 0 es armada. */
    abre(si) {
      meta.abre = si ? 1 : 0
      if (quieto) {
        an.abre = meta.abre
        ponMeta()
      }
      pide()
    },
    /** La sombra del gato en la pared. */
    gato({ x = -1.6, y = 2.1, tam = 2.6, fuerza: f = 0.8, suave: s = 0.12, rapidez = 1.4, ya = false } = {}) {
      U.uGato.value.set(x, y, tam, U.uGato.value.w)
      U.uGatoSuave.value = s
      ritmo.gato = rapidez
      meta.gato = f
      if (ya) an.gato = f
      pide()
    },
    mueveGato(x, y) {
      U.uGato.value.x = x
      U.uGato.value.y = y
      toco = 2
      pide()
    },
    /** La voz mueve la luz: 1 es lo normal. */
    pulso(f) {
      fuerza = f
      pide()
    },
    tuesta(px, py, cuanto) {
      const [x, y] = api.aMundo(px, py)
      U.uPulso.value.set(x * mm, y * mm, 0.05 + 0.12 * cuanto, tope(cuanto, 0, 0.75))
      pide()
    },
    /** De milímetros en la lámpara a pixeles de la pantalla. */
    proyecta(x, y, z = 0) {
      tmp.set(x * mm, y * mm, z * mm).project(camara)
      return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H]
    },
    /** Dónde caerían unos puntos con otro encuadre, sin mover nada de lo que se ve. */
    supone(e, puntos) {
      const era = [{ ...vista }, { ...ladea }, vuelo, cine, empuje]
      Object.assign(vista, { x: 0, y: 0, zoom: 1, ...e })
      Object.assign(ladea, { x: 0, y: 0 })
      vuelo = cine = null
      empuje = 0
      acomoda()
      const r = puntos.map(([x, y]) => api.proyecta(x, y))
      Object.assign(vista, era[0])
      Object.assign(ladea, era[1])
      ;[vuelo, cine, empuje] = era.slice(2)
      acomoda()
      return r
    },
    /** De un pixel a [distancia al eje, altura] en milímetros, en el plano de la lámpara. */
    aMundo(px, py) {
      tmp.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camara).sub(camara.position)
      const k = -camara.position.z / tmp.z
      return [(camara.position.x + tmp.x * k) / mm, (camara.position.y + tmp.y * k) / mm]
    },
    /** De un pixel a un punto de la mesa, visto desde arriba, en milímetros. */
    aMesa(px, py, altura = 0) {
      tmp.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camara).sub(camara.position)
      const k = (altura * mm - camara.position.y) / tmp.y
      return [(camara.position.x + tmp.x * k) / mm, (camara.position.z + tmp.z * k) / mm]
    },
    /** Deja listo lo que viene, de a pedacito por rato libre: cuando toca cambiar ya no hay nada que calcular. */
    calienta(disenos, letreros = []) {
      const cola = [...disenos.filter(Boolean).map((d) => () => {
        const f = formaDe(d)
        for (const t of [f.pos, f.nor, f.tin]) gl.initTexture(t)
      }), ...letreros.map((t) => () => rotulos.celda(t))]
      const una = () => {
        const f = cola.shift()
        if (!f) return
        f()
        rato(una)
      }
      rato(una)
    },
    /** Todos los materiales compilados antes de necesitarlos, sin detener la página. */
    compila() {
      return (compilada ||= (() => {
        gl.setRenderTarget(foto.foto)
        const listo = gl.compileAsync(escena, camara)
        gl.setRenderTarget(null)
        foto.compila()
        capa?.compila?.(gl)
        return Promise.race([listo, new Promise((r) => setTimeout(r, 6000))]).then(() => {
          yaCompilo = true
          pide()
        })
      })())
    },
    /** La primera vez que dibuja un material, la tarjeta termina de prepararlo, y eso es un tirón. En el primer cambio le tocarían ocho
        juntos, justo cuando se quema el papel. Aquí se dibujan todos una vez, chiquitos, en un rato en que nada se mueve, y encima va el
        cuadro de verdad en el mismo instante: nadie los ve. */
    estrena() {
      if (manual) return
      if (!yaCompilo || !B || (marco && vivo)) return void setTimeout(api.estrena, 300)
      const era = { ...an }
      const [o, impreso] = [onda, PU.uImpreso.value]
      const piezas = [boquilla, polilla?.malla, capa?.grupo].filter(Boolean).map((m) => [m, m.visible])
      Object.assign(an, { dia: 0, luz: 1, impreso: 0.6 })
      PU.uImpreso.value = 0.6
      onda = { p: 0.5, va: 1, dur: 1, adentro: { dia: 0, luz: 1 }, afuera: { dia: 1, luz: 0 } }
      ponMeta()
      for (const [m] of piezas) m.visible = true
      callado = true
      pinta(0.08)
      callado = false
      Object.assign(an, era)
      onda = o
      PU.uImpreso.value = impreso
      for (const [m, si] of piezas) m.visible = si
      ponMeta()
      pinta()
    },
    get calidad() { return { escala: compas.escala, florece: compas.florece, dpr, ligera } },
    /** Se cumple cuando terminó de imprimirse, aunque el celular vaya lento. */
    async listo() {
      while (an.impreso !== meta.impreso) await new Promise((r) => setTimeout(r, 30))
    },
    /** Otra cosa que vive en la misma escena y se mueve sola (el gato de luz). */
    capa(c) {
      capa = c
      pide()
    },
    vuelo(v) {
      vuelo = v
      toco = 2
      pide()
    },
    /** Cambia el papel por una foto (el cuarto de alguien) o lo regresa. */
    esconde(si) {
      if (si) polilla?.seVa()
      hoja.visible = !si
      cable.visible = !si
      pide()
    },
    /** 1: el cuarto de papel. 0: se fue la pared y queda la noche. */
    cuarto(k) {
      if (sitio) k = 0 // sobre el cuaderno, la pared y la mesa ya son las de la hoja
      U.uCuarto.value = k
      hoja.visible = k > 0.004
      cable.visible = k > 0.5
      ponMeta()
      pide()
    },
    /** Mientras la aprietas con el dedo, el foco se hace flaquito para no asomarse. Al soltarla el motor escoge otro que quepa. */
    adelgaza(k = 1) {
      for (const f of Object.values(focos)) f.scale.x = f.scale.z = k
    },
    pausa(si) {
      vivo = !si
      if (vivo) pide()
    },
    despierta() {
      ultimoToque = performance.now()
      pide()
    },
    /** Para capturas y pruebas: termina todo de golpe y dibuja una vez. */
    ya() {
      if (an.dur > 1) an.paso = 1
      PU.uPaso.value = an.paso
      Object.assign(an, { dia: meta.dia, luz: meta.luz, impreso: meta.impreso, abre: meta.abre, gato: meta.gato })
      PU.uImpreso.value = an.impreso >= 1 ? 1.01 : an.impreso
      Object.assign(vista, encuadre)
      onda = null
      U.uVelo.value.copy(velo)
      U.uLente.value = lente
      empuje = empujeMeta
      letras.paso = 1
      letras.fuerza = letras.meta
      prende = adapta = vel = golpe = 0
      boquilla.visible = false
      ponMeta()
      pinta()
    },
    /** Avanza y dibuja un cuadro a mano: para grabar video. */
    cuadroManual(dt, pasos = 1) {
      for (let i = 0; i < pasos; i++) avanza(dt)
      pinta()
    },
    /** Una foto de lo que se ve, para compartir. */
    foto(ancho = 1080, alto = 1350, tipo = 'image/jpeg') {
      const era = [W, H, dpr]
      gl.setPixelRatio(1)
      gl.setSize(ancho, alto, false)
      ;[W, H, dpr] = [ancho, alto, 1]
      foto.mide(ancho, alto)
      punto = 1.6
      const poli = [polilla?.malla.visible, U.uPolilla.value.w] // la polilla no sale en las fotos
      if (polilla) polilla.malla.visible = false
      U.uPolilla.value.w = 0
      const [pa, ad] = [prende, adapta]
      prende = adapta = 0
      pinta()
      const url = canvas.toDataURL(tipo, 0.92)
      ;[prende, adapta] = [pa, ad]
      if (polilla) polilla.malla.visible = poli[0]
      U.uPolilla.value.w = poli[1]
      punto = 0
      ;[W, H, dpr] = era
      puesto = ''
      mide()
      pinta()
      return url
    },
  }

  mide()
  Object.assign(vista, encuadre)
  acomoda()
  document.addEventListener('visibilitychange', () => {
    antes = 0
    if (!document.hidden) pide()
  })
  let perdidas = 0 // se vuelve a pedir dos veces; a la tercera el teléfono no puede, y pelearse lo haría parpadear
  canvas.addEventListener('webglcontextlost', (e) => ++perdidas < 3 && e.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => pide())
  if (!manual) Promise.resolve().then(() => api.compila())
  // De día la tinta hierve a 8 dibujos por segundo, como en una libreta animada.
  if (!quieto)
    setInterval(() => {
      if (!vivo || document.hidden || an.dia < 0.5 || an.impreso <= 0 || api.oculta || compas.escala < 0.8) return
      U.uHervor.value = (U.uHervor.value + 2.4) % 628
      pide()
    }, 125)
  return api
}

// ── Geometría que también usa Blender ───────────────────────────────────────────────────────
export const CABLE = [[0.2, 0.03, -0.3], [0.9, 0.03, -0.95], [1.9, 0.03, -0.55], [2.9, 0.03, -0.95], [4.6, 0.03, -0.3], [8, 0.03, -0.9]]

/** El pliego de papel: pared, curva y mesa. */
export function pliego() {
  const P = []
  const N = []
  const Uv = []
  const I = []
  const perfil = []
  const fondo = -2.5
  const curva = 1.7
  const frente = 16
  for (let i = 0; i <= 24; i++) perfil.push([0, mezcla(frente, fondo + curva, i / 24), 0, 1])
  for (let i = 1; i <= 20; i++) {
    const a = ((i / 20) * Math.PI) / 2
    perfil.push([curva - Math.cos(a) * curva, fondo + curva - Math.sin(a) * curva, Math.sin(a), Math.cos(a)])
  }
  for (let i = 1; i <= 16; i++) perfil.push([curva + (i / 16) * 9, fondo, 1, 0])
  let s = 0
  const nx = 24
  perfil.forEach(([y, z, nz, ny], j) => {
    if (j) s += Math.hypot(y - perfil[j - 1][0], z - perfil[j - 1][1])
    for (let i = 0; i <= nx; i++) {
      const x = mezcla(-11, 11, i / nx)
      P.push(x, y, z)
      N.push(0, ny, nz)
      Uv.push(0.52 + x / 8.4, 0.985 - (s - 4.4 - (frente - 9)) / 8.4)
    }
  })
  const f = nx + 1
  for (let j = 0; j < perfil.length - 1; j++) for (let i = 0; i < nx; i++) I.push(j * f + i, j * f + i + 1, (j + 1) * f + i, j * f + i + 1, (j + 1) * f + i + 1, (j + 1) * f + i)
  return { P, N, Uv, I }
}

export function hazBases(material) {
  const torno = (pts, n = 72) => new Mesh(new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n), material)
  const bloque = new CylinderGeometry(1, 1, 1, 96, 8, false)
  const p = bloque.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const y = p.getY(i) + 0.5
    const r = Math.hypot(p.getX(i), p.getZ(i)) * (1.02 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4.5) + Math.pow(Math.abs(Math.sin(a)), 4.5), 1 / 4.5)) * (1 - 0.07 * Math.pow(Math.abs(y * 2 - 1), 7))
    p.setXYZ(i, Math.cos(a) * r * 0.93, y, Math.sin(a) * r * 0.93)
  }
  bloque.computeVertexNormals()
  const patas = new Group()
  for (let i = 0; i < 3; i++) {
    const m = new Mesh(new CylinderGeometry(0.115, 0.05, 1.03, 20), material)
    const a = (i / 3) * Math.PI * 2 + 0.35
    m.position.set(Math.cos(a) * 0.86, 0.5, Math.sin(a) * 0.86)
    m.rotation.set(Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3)
    patas.add(m)
  }
  patas.add(torno([[0, 0.93], [0.9, 0.93], [0.92, 1], [0, 1]]))
  return {
    disco: torno([[0, 0], [0.94, 0], [1, 0.3], [1, 0.8], [0.96, 1], [0, 1]]),
    cilindro: torno([[0, 0], [0.92, 0], [0.95, 0.04], [0.95, 0.95], [0.92, 1], [0, 1]]),
    cono: torno([[0, 0], [0.62, 0], [0.65, 0.03], [0.58, 0.97], [0.55, 1], [0, 1]]),
    bloque: new Mesh(bloque, material),
    patas,
  }
}

function hazFocos(material) {
  const vidrio = (pts) => [new Vector2(0, 0), new Vector2(0.135, 0), new Vector2(0.135, 0.27), ...new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))).getPoints(44).map((p) => new Vector2(Math.max(0, p.x), p.y))]
  const hace = (pts) => new Mesh(new LatheGeometry(vidrio(pts), 64), material)
  return {
    bulbo: hace([[0.137, 0.28], [0.16, 0.36], [0.215, 0.47], [0.278, 0.6], [0.3, 0.75], [0.278, 0.89], [0.215, 1.0], [0.115, 1.07], [0.001, 1.09]]),
    globo: hace([[0.137, 0.28], [0.17, 0.34], [0.215, 0.44], [0.226, 0.55], [0.2, 0.67], [0.13, 0.76], [0.001, 0.79]]),
    tubo: hace([[0.137, 0.28], [0.15, 0.32], [0.15, 0.6], [0.15, 1.05], [0.12, 1.15], [0.001, 1.19]]),
    tira: hace([[0.08, 0.28], [0.08, 0.3], [0.08, 0.5], [0.08, 0.64], [0.05, 0.69], [0.001, 0.7]]),
  }
}
