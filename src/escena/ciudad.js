/* El gato de luz
   Cada lámpara que publica la gente se para en su lugar sobre la mesa. De cerca es una lámpara; de lejos, un punto
   de luz; y desde arriba, todas juntas son el gato del sello. Las que faltan se ven apagadas.
   Todas salen de un solo dibujo repetido: su forma vive en una imagen de 16 × 16 por lámpara. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DoubleSide, FloatType, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Points, RGBAFormat, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three'
import * as L from '../../motor/index.js'
import { COMUN } from './glsl.js'
import { SELLO } from '../comun/sello.js'
import { E, LUGARES, TOTAL, lugar } from './puestos.js'

const LADO = 16
const COLS = 32
const BROTA = /* glsl */ `
  uniform float uBrota; uniform vec3 uMueve;
  // brotan alrededor de la tuya, las más cercanas primero
  float brota(vec3 p) { return smoothstep(0., 1., (uBrota * 1.5 - length(p.xz + uMueve.xz) * .0105) * 3.2); }`
const LAMPS_V = /* glsl */ `
  precision highp sampler2D;
  attribute vec3 iPos; attribute vec4 iDat; attribute vec3 iAbajo, iArriba; attribute vec2 iTex;
  uniform sampler2D uAtlas;
  varying vec3 vP, vN, vA, vB, vW; varying float vH, vBrillo, vFoco; varying vec2 vUv, vTex;
  ${BROTA}
  vec4 lee(ivec2 t, int c, int r) { return texelFetch(uAtlas, t + ivec2((c + 16) % 16, clamp(r, 0, 15)), 0); }
  void main() {
    int id = int(iDat.x + .5); ivec2 t = ivec2(id % ${COLS}, id / ${COLS}) * 16;
    // 32 por vuelta: la mitad de los puntos va a medio camino entre dos del atlas
    int c = int(position.x + .01), r = int(position.y + .5); float m = fract(position.x + .01) > .25 ? .5 : 0.;
    vec4 q0 = lee(t, c, r), q1 = lee(t, c + 1, r), q = mix(q0, q1, m);
    float rad = mix(length(q0.xz), length(q1.xz), m); q.xz *= rad / max(length(q.xz), .001);
    vec3 du = lee(t, c + 1, r).xyz - lee(t, c - 1, r).xyz, du2 = lee(t, c + 2, r).xyz - lee(t, c, r).xyz;
    vec3 ds = mix(lee(t, c, r + 1).xyz - lee(t, c, r - 1).xyz, lee(t, c + 1, r + 1).xyz - lee(t, c + 1, r - 1).xyz, m);
    vN = normalize(cross(ds, mix(du, du2, m)) + vec3(0., 1e-5, 0.));
    float s = brota(iPos);
    vP = q.xyz + vec3(0., iDat.y, 0.); vH = q.w; vA = iAbajo; vB = iArriba; vBrillo = iDat.w * s; vFoco = iDat.y + iDat.z; vTex = iTex;
    vUv = vec2(position.x / 16., position.y / 15.);
    vec3 w = vP * vec3(s, s, s) + iPos + uMueve; vW = w;
    gl_Position = iDat.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.);
  }`
const LAMPS_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN, vA, vB, vW; varying float vH, vBrillo, vFoco; varying vec2 vUv, vTex;
  uniform float uNoche;
  void main() {
    onda();
    vec3 luz = mix(vA, vB, smoothstep(.35, .65, vH));
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    float adentro = gl_FrontFacing ? 0. : 1.;
    float nv = clamp(dot(N * (adentro > .5 ? -1. : 1.), V), 0., 1.);
    float a = vUv.x * vTex.x * 6.2831853, f = fwidth(vUv.x * vTex.x) > .4 ? 1. - smoothstep(1., 2.8, fwidth(a)) : 1. - smoothstep(1., 2.8, fwidth(a));
    float t = vTex.y > .5 ? .5 + .5 * cos(a) * cos(vUv.y * 420.) * f * (1. - smoothstep(.6, 1.6, fwidth(vUv.y * 420.))) : .5 + .5 * cos(a) * f;
    vec3 l = vec3(0., vFoco, 0.) - vP; float d2 = dot(l, l); l /= sqrt(d2);
    float llega = max(dot(-N, l) * .82 + .18, 0.) / (d2 + .05) + .055 + .1 / (d2 + .12);
    float camino = mix(.66, 1.38, t) * mix(1., 1. / max(nv, .26), .40);
    vec3 pura = pow(luz, vec3(1.34)) * vec3(1., .93, .80);
    vec3 filtra = pow(pura + .001, vec3(mix(.92, 1.5, smoothstep(.55, 2.5, camino))));
    float delgado = exp(-(camino - .62) * 1.15);
    vec3 rd = -V, eje = vW - vP + vec3(0., vFoco, 0.); vec3 q = cameraPosition + rd * dot(eje - cameraPosition, rd) - eje;
    float mancha = exp(-dot(q.xz, q.xz) * 17. - max(abs(q.y) - .13, 0.) * max(abs(q.y) - .13, 0.) * 8.);
    vec3 c = filtra * llega * delgado * 3.1 + pow(pura + .004, vec3(.66)) * vec3(1., .94, .62) * mancha * delgado * 2.7;
    c = mix(c, luz * (max(dot(-N, l), 0.) / (d2 + .05) * .9 + .75) * mix(1.1, .76, t), adentro);
    gl_FragColor = vec4(aPantalla(c * vBrillo * uNoche), 1.);
  }`
const BASE_V = /* glsl */ `
  attribute vec3 iPos; attribute vec4 iDat; attribute vec3 iAbajo; attribute float iPie;
  varying vec3 vC; varying float vY; varying vec3 vN;
  ${BROTA}
  void main() {
    float s = brota(iPos);
    vec3 p = vec3(position.x * iPie, position.y * max(iDat.y, .05), position.z * iPie) * s;
    vC = iAbajo * iDat.w * s; vY = position.y; vN = normal;
    gl_Position = iDat.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p + iPos + uMueve, 1.);
  }`
const BASE_F = /* glsl */ `
  ${COMUN}
  varying vec3 vC; varying float vY; varying vec3 vN; uniform float uNoche;
  void main() { onda(); gl_FragColor = vec4(aPantalla(vC * (.010 + .07 * max(vN.y, 0.) + .02 * smoothstep(.8, 1., vY)) * uNoche + .0010), 1.); }`
// El charco de luz de cada una. Se suman en un mapa aparte, en luz de verdad, y se revelan hasta el final.
const ANCHO = 176
const FONDO = 154
const CHARCO_V = /* glsl */ `
  attribute vec3 iPos; attribute vec4 iDat; attribute vec3 iAbajo, iArriba; attribute float iPie;
  varying vec2 vQ; varying vec3 vC; varying float vPie, vB;
  void main() {
    vQ = position.xy * 9.; vPie = iPie; vB = max(iDat.w, iDat.w < .01 ? 1. : 0.);
    vC = mix(iAbajo, iArriba, .35);
    gl_Position = projectionMatrix * viewMatrix * vec4(iPos.x + vQ.x, 0., iPos.z + vQ.y, 1.);
  }`
const CHARCO_F = /* glsl */ `
  precision highp float; varying vec2 vQ; varying vec3 vC; varying float vPie, vB;
  void main() {
    float d = length(vQ); if (d > 8.9) discard;
    float e = pow(1. + d * d * .40, -1.55) * mix(.12, 1., smoothstep(vPie * .7, vPie + .8, d)) * smoothstep(8.9, 5., d);
    gl_FragColor = vec4(pow(vC, vec3(1.15)) * vec3(1., .80, .58) * e * vB, 1.);
  }`
const SUELO_V = /* glsl */ `
  uniform vec3 uMueve; varying vec2 vUvL; varying vec3 vW;
  void main() { vec3 p = vec3(position.x * ${ANCHO.toFixed(1)} * .5, 0., -position.y * ${FONDO.toFixed(1)} * .5); vUvL = position.xy * .5 + .5; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p + uMueve, 1.); }`
const SUELO_F = /* glsl */ `
  ${COMUN}
  varying vec2 vUvL; varying vec3 vW; uniform sampler2D uMapa, uPapel, uSello; uniform float uNoche, uLejos;
  ${BROTA}
  void main() {
    onda();
    vec3 luz = texture2D(uMapa, vUvL).rgb * brota(vW);
    vec3 papel = pow(mix(texture2D(uPapel, vW.xz / 8.4 + .5).rgb, vec3(.60, .43, .21), uLejos * .8), vec3(1.15));
    vec3 c = papel * luz * mix(1.5, 1.05, uLejos);
    vec2 s = (vW.xz / ${E.toFixed(2)} + vec2(200., 172.)) / vec2(400., 345.); // el sello, apenas impreso: así se sabe qué se está llenando
    float t = s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. ? texture2D(uSello, vec2(s.x, 1. - s.y)).r : 0.;
    gl_FragColor = vec4(aPantalla(c * uNoche + papel * vec3(.012, .008, .006) * uNoche * (1. - uLejos) + vec3(.040, .020, .017) * t * uNoche * uLejos), 1.);
  }`
// De lejos: puntos de luz
const PUNTO_V = /* glsl */ `
  attribute vec3 aColor; attribute vec2 aDat;
  uniform float uPunto, uNoche, uAlto, uCentro; varying vec3 vC; varying float vA, vPrendida;
  ${BROTA}
  void main() {
    vec4 q = viewMatrix * vec4(position + uMueve, 1.); gl_Position = projectionMatrix * q;
    float px = uAlto / max(-q.z, 1.); // pixeles por unidad
    vPrendida = step(.01, aDat.x);
    gl_PointSize = uPunto * mix(max(2.7, px * .5), clamp(px * 5.2, 8., 90.), vPrendida);
    vC = aColor;
    float lejos = smoothstep(40., 11., px);
    vA = uNoche * mix(.95 * smoothstep(17., 8., px), lejos * aDat.x, vPrendida) * brota(position);
  }`
const PUNTO_F = /* glsl */ `
  precision highp float; varying vec3 vC; varying float vA, vPrendida;
  void main() {
    float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = mix(smoothstep(1., .5, r), pow(1. - r, 3.) * .34 + exp(-r * r * 34.) * .95, vPrendida) * vA;
    gl_FragColor = vec4(mix(vC, pow(vC, vec3(.55)) * vec3(1., .96, .86), vPrendida) * a, 1.);
  }`

/** El sello en blanco sobre negro, para imprimirlo apenas en la mesa. */
function selloEnTela() {
  const c = Object.assign(document.createElement('canvas'), { width: 800, height: 690 })
  const x = c.getContext('2d')
  x.fillRect(0, 0, 800, 690)
  x.scale(2, 2)
  x.fillStyle = '#fff'
  x.fill(new Path2D(SELLO), 'evenodd')
  return new CanvasTexture(c)
}

export function hazCiudad(escena) {
  const { U, L: M } = escena
  const grupo = new Group()
  grupo.visible = false
  escena.escena.add(grupo)
  const atlas = new Float32Array(LADO * COLS * LADO * COLS * 4)
  const texAtlas = new DataTexture(atlas, LADO * COLS, LADO * COLS, RGBAFormat, FloatType)
  texAtlas.minFilter = texAtlas.magFilter = NearestFilter
  const uMueve = { value: new Vector3() }
  const uNoche = { value: 0 }
  const uBrota = { value: 0 }
  const comun = { ...U, uMueve, uNoche, uBrota, uAtlas: { value: texAtlas } }

  const maximo = 1024
  const datos = {
    iPos: new Float32Array(maximo * 3),
    iDat: new Float32Array(maximo * 4), // cuál es, alto de la base, altura del foco, brillo
    iAbajo: new Float32Array(maximo * 3),
    iArriba: new Float32Array(maximo * 3),
    iPie: new Float32Array(maximo),
    iTex: new Float32Array(maximo * 2),
  }
  const atributos = {}
  for (const k in datos) atributos[k] = new InstancedBufferAttribute(datos[k], { iPie: 1, iTex: 2, iDat: 4 }[k] || 3)
  const instancia = (geo) => {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', geo.getAttribute('position'))
    if (geo.getAttribute('normal')) g.setAttribute('normal', geo.getAttribute('normal'))
    if (geo.index) g.setIndex(geo.index)
    for (const k in atributos) g.setAttribute(k, atributos[k])
    g.instanceCount = 0
    return g
  }
  const rejilla = (() => {
    const P = []
    const I = []
    const n = LADO * 2
    for (let r = 0; r < LADO; r++) for (let c = 0; c <= n; c++) P.push(c / 2, r, 0)
    for (let r = 0; r < LADO - 1; r++) for (let c = 0; c < n; c++) {
      const a = r * (n + 1) + c
      I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setIndex(I)
    return g
  })()
  const cilindro = (() => {
    const P = []
    const N = []
    const I = []
    const n = 14
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      for (const y of [0, 1]) {
        P.push(Math.cos(a) * 0.95, y, Math.sin(a) * 0.95)
        N.push(Math.cos(a), 0, Math.sin(a))
      }
    }
    for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    const c = P.length / 3
    P.push(0, 1, 0)
    N.push(0, 1, 0)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      P.push(Math.cos(a) * 0.95, 1, Math.sin(a) * 0.95)
      N.push(0, 1, 0)
    }
    for (let i = 0; i < n; i++) I.push(c, c + 2 + i, c + 1 + i)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    g.setIndex(I)
    return g
  })()
  const malla = (geo, v, f, extra = {}, orden = 3) => {
    const m = new Mesh(instancia(geo), new ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: comun, side: DoubleSide, ...extra }))
    m.frustumCulled = false
    m.renderOrder = orden
    grupo.add(m)
    return m
  }
  const uLejos = { value: 0 }
  // El mapa de luz: se vuelve a pintar solo cuando entra una lámpara
  const mapa = new WebGLRenderTarget(1024, 896, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
  const cuartoLuz = new Scene()
  const ojo = new OrthographicCamera(-ANCHO / 2, ANCHO / 2, FONDO / 2, -FONDO / 2, 0.1, 20)
  ojo.position.set(0, 10, 0)
  ojo.up.set(0, 0, -1)
  ojo.lookAt(0, 0, 0)
  const charcos = new Mesh(instancia(new PlaneGeometry(2, 2)), new ShaderMaterial({ vertexShader: CHARCO_V, fragmentShader: CHARCO_F, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending }))
  charcos.frustumCulled = false
  cuartoLuz.add(charcos)
  let sucio = true
  const uPapel = { value: null }
  const suelo = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: SUELO_V, fragmentShader: SUELO_F, side: DoubleSide, uniforms: { ...comun, uMapa: { value: mapa.texture }, uPapel, uSello: { value: selloEnTela() }, uLejos } }))
  suelo.frustumCulled = false
  suelo.renderOrder = -1
  grupo.add(suelo)
  const lamparas = malla(rejilla, LAMPS_V, LAMPS_F)
  const bases = malla(cilindro, BASE_V, BASE_F)

  // Un punto por lugar: prendido si ya hay lámpara, apenas visible si falta
  const pP = new Float32Array(maximo * 3)
  const pC = new Float32Array(maximo * 3)
  const pD = new Float32Array(maximo * 2)
  const geoP = new BufferGeometry()
  geoP.setAttribute('position', new BufferAttribute(pP, 3))
  geoP.setAttribute('aColor', new BufferAttribute(pC, 3))
  geoP.setAttribute('aDat', new BufferAttribute(pD, 2))
  const uP = { ...U, uMueve, uNoche, uBrota, uAlto: { value: 900 }, uCentro: { value: -1 } }
  const puntos = new Points(geoP, new ShaderMaterial({ vertexShader: PUNTO_V, fragmentShader: PUNTO_F, uniforms: uP, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }))
  puntos.frustumCulled = false
  puntos.renderOrder = 7
  grupo.add(puntos)

  const lista = [] // { id, puesto, diseno, x, z, color, … }
  const porPuesto = new Map()
  const c1 = new Color()
  let mia = null // la que está dibujada en grande, si ya es del gato
  let puestoMio = 0
  const mueve = new Vector3()
  const meta = new Vector3()
  let p = 0
  let metaP = 0
  let rapidez = 2.2
  let encendido = 1 // las luces entran de a poco la primera vez
  let ultimo = 0

  /** Mete lámparas al gato. `luces`: [{ id, puesto, diseno, gustos }] */
  function pon(luces) {
    for (const l of luces) {
      if (porPuesto.has(l.puesto) || lista.length >= maximo - 1) continue
      const n = lista.length
      const { x, z, zona } = lugar(l.puesto)
      const d = l.diseno
      const s = L.superficie(d, { nu: LADO, nv: LADO - 1 })
      const ox = (n % COLS) * LADO
      const oy = Math.floor(n / COLS) * LADO
      for (let r = 0; r < LADO; r++)
        for (let c = 0; c < LADO; c++) {
          const a = (r * LADO + c) * 3
          const b = ((oy + r) * LADO * COLS + ox + c) * 4
          atlas[b] = s.pos[a] * 0.01
          atlas[b + 1] = s.pos[a + 1] * 0.01
          atlas[b + 2] = s.pos[a + 2] * 0.01
          atlas[b + 3] = s.pos[a + 1] / s.alto
        }
      const F = L.franjas(d)
      const abajo = c1.set(L.colorDe(F[0].color).luz).toArray()
      const arriba = c1.set(L.colorDe(F[F.length - 1].color).luz).toArray()
      const pie = L.radioBase(d) * 0.01
      const x_ = { ...l, n, x, z, zona, abajo, arriba, pie, altoBase: L.ALTO_BASE[d.base] * 0.01, foco: Math.min(0.75, s.alto * 0.0035), brillo: 1, tex: [d.textura === 'lisa' ? 0 : d.densidad, d.textura === 'tejida' || d.textura === 'panal' || d.textura === 'rombo' ? 1 : 0], gira: (l.puesto * 2.399) % 6.283 }
      lista.push(x_)
      porPuesto.set(l.puesto, x_)
    }
    texAtlas.needsUpdate = true
    refresca()
  }
  function refresca() {
    lista.forEach((l, i) => {
      l.brillo = 0.8 + Math.min(0.75, Math.log2(1 + (l.gustos || 0)) * 0.13) // las más queridas brillan más
      datos.iPos.set([l.x, 0, l.z], i * 3)
      datos.iDat.set([l.n, l.altoBase, l.foco, l === mia ? 0 : l.brillo], i * 4)
      datos.iAbajo.set(l.abajo, i * 3)
      datos.iArriba.set(l.arriba, i * 3)
      datos.iPie[i] = l.pie
      datos.iTex.set(l.tex, i * 2)
    })
    for (const k in atributos) atributos[k].needsUpdate = true
    // la tuya también alumbra la mesa aunque todavía no esté en la lista
    let n = lista.length
    if (!mia && puestoMio && escena.diseno) {
      const F = L.franjas(escena.diseno)
      const { x, z } = lugar(puestoMio)
      datos.iPos.set([x, 0, z], n * 3)
      datos.iDat.set([0, 0.5, 0.6, 0], n * 4)
      datos.iAbajo.set(c1.set(L.colorDe(F[0].color).luz).toArray(), n * 3)
      datos.iArriba.set(c1.set(L.colorDe(F[F.length - 1].color).luz).toArray(), n * 3)
      datos.iPie[n] = 0.6
      n++
    }
    for (const m of [lamparas, bases, charcos]) m.geometry.instanceCount = n
    sucio = true
    let k = 0
    for (let q = 1; q <= Math.max(TOTAL, ...lista.map((l) => l.puesto)); q++) {
      if (k >= maximo) break
      const l = porPuesto.get(q)
      const { x, z } = lugar(q)
      pP.set([x, l ? l.altoBase + 0.8 : 0.3, z], k * 3)
      pC.set(l ? l.abajo.map((v, i) => (v + l.arriba[i]) / 2) : [0.5, 0.36, 0.22], k * 3)
      pD.set([l ? l.brillo : 0, q], k * 2)
      k++
    }
    geoP.setDrawRange(0, k)
    for (const a of ['position', 'aColor', 'aDat']) geoP.attributes[a].needsUpdate = true
  }

  const centro = new Vector3()
  const api = {
    grupo,
    lista,
    pon,
    refresca,
    get p() { return p },
    get mia() { return mia },
    lampara: (puesto) => porPuesto.get(puesto),
    /** Para la lámpara grande en su lugar: el resto del gato se acomoda alrededor de ella. */
    parate(puesto, { ya = false } = {}) {
      const { x, z } = lugar(puesto)
      meta.set(-x, 0, -z)
      if (ya) mueve.copy(meta)
      mia = porPuesto.get(puesto) || null
      puestoMio = puesto
      uP.uCentro.value = puesto
      refresca()
      escena.pide()
    },
    /** 0: tu lámpara de cerca. 1: el gato completo. `ya` para atarlo al scroll. */
    vuela(q, { ya = false, seg = 1.9 } = {}) {
      metaP = q
      rapidez = 3.4 / seg
      if (ya) p = q
      grupo.visible = p > 0.0005 || metaP > 0.0005
      acomodaVuelo()
      escena.pide()
    },
    /** La lámpara más cercana a un pixel, o null. */
    cerca(px, py, radio = 34) {
      let m = null
      for (const l of lista) {
        const [x, y] = escena.proyecta((l.x + mueve.x) * 100, 60, (l.z + mueve.z) * 100)
        const d = Math.hypot(x - px, y - py)
        if (d < radio && (!m || d < m.d)) m = { l, d, x, y }
      }
      return m
    },
    grupo,
    /** Lo único que no vive en la escena grande: el mapa de luz. */
    compila(gl) {
      gl.setRenderTarget(mapa)
      gl.compile(cuartoLuz, ojo)
      gl.setRenderTarget(null)
    },
    donde: (l) => escena.proyecta((l.x + mueve.x) * 100, 110, (l.z + mueve.z) * 100),
    dondePuesto: (q) => {
      const { x, z } = lugar(q)
      return escena.proyecta((x + mueve.x) * 100, 60, (z + mueve.z) * 100)
    },
    /** Todas entran prendiéndose desde el ojo. */
    enciende() {
      encendido = 0
      escena.pide()
    },
    avanza(dt) {
      let sigue = false
      const dif = metaP - p
      if (Math.abs(dif) > 0.0004) {
        p += dif * (1 - Math.exp(-dt * rapidez))
        sigue = true
      } else if (p !== metaP) p = metaP
      if (mueve.distanceToSquared(meta) > 1e-5) {
        mueve.lerp(meta, 1 - Math.exp(-dt * 2.6))
        sigue = true
      } else mueve.copy(meta)
      if (encendido < 1) {
        encendido = Math.min(1, encendido + dt / 1.6)
        sigue = true
      }
      if (sigue || p !== ultimo) acomodaVuelo()
      ultimo = p
      return sigue
    },
    antes(camara, { H, dpr }) {
      if (!grupo.visible) return
      uMueve.value.copy(mueve)
      uPapel.value ||= escena.papel
      if (sucio) {
        sucio = false
        const { gl } = escena
        const era = gl.getRenderTarget()
        const tapa = gl.getClearAlpha() // sobre el cuaderno el fondo es transparente, y así se tiene que quedar
        gl.setRenderTarget(mapa)
        gl.setClearColor(0, 1)
        gl.clear()
        gl.render(cuartoLuz, ojo)
        gl.setRenderTarget(era)
        gl.setClearColor(0x050302, tapa)
      }
      uP.uAlto.value = (H / (2 * Math.tan((camara.fov * Math.PI) / 360))) * (camara.view ? camara.view.fullHeight / H : 1)
      // de lejos ya no hacen falta las lámparas, solo sus luces
      const detalle = p < 0.72
      lamparas.visible = bases.visible = detalle
    },
  }
  function acomodaVuelo() {
    grupo.visible = p > 0.0005
    const k = L.suave(L.tope((p - 0.02) / 0.3, 0, 1))
    uNoche.value = k * encendido * U.uLuz.value
    uLejos.value = L.suave(L.tope((p - 0.45) / 0.4, 0, 1))
    uBrota.value = L.tope((p - 0.05) / 0.62, 0, 1) * encendido
    escena.cuarto(1 - L.suave(L.tope((p - 0.01) / 0.2, 0, 1)))
    const { ancho, alto } = escena
    const asp = ancho / alto
    // que quepa completo, con aire para el texto
    const vertical = asp < 1
    const visto = Math.max((345 * E * 1.02) / 0.9, (400 * E * (vertical ? 1.08 : 1.26)) / asp)
    centro.set(mueve.x, 0, mueve.z)
    escena.vuelo(p > 0.0005 ? { p, dist: visto, el: 1.12, az: 0, mira: centro.clone(), cx: vertical ? 0.5 : 0.66, cy: vertical ? 0.42 : 0.52 } : null)
    U.uLuz && (uNoche.value = k * encendido)
  }
  escena.capa(api)
  return api
}
