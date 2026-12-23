/* La polilla: donde hay una luz prendida, llega una.
   Cada vez que algo cambia le da unas vueltas a la lámpara y se vuelve a posar en ella. Si le acercas el dedo, se va.
   Son 40 triángulos y un poco de cuentas; mientras está posada no cuesta nada. */
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { COLUMNAS, RENGLONES } from './formas.js'
import { COMUN } from './glsl.js'

// la orilla de las alas de un lado: la de adelante, la muesca y la de atrás. x hacia afuera, y hacia la cabeza
const ALA = [[0.004, 0.026], [0.06, 0.066], [0.13, 0.092], [0.2, 0.1], [0.244, 0.078], [0.236, 0.034], [0.196, -0.012], [0.142, -0.04], [0.166, -0.084], [0.15, -0.134], [0.104, -0.156], [0.05, -0.12], [0.004, -0.05]]
const CUERPO = [[0, 0.075], [0.014, 0.05], [0.017, 0.012], [0.013, -0.045], [0, -0.108], [-0.013, -0.045], [-0.017, 0.012], [-0.014, 0.05]]

const V = /* glsl */ `
  attribute float aLado, aBorde; uniform float uAleteo, uTam;
  varying vec2 vQ; varying float vAla, vBorde; varying vec3 vP;
  void main() {
    float a = uAleteo * abs(aLado);
    vec3 p = vec3(position.x * cos(a), position.y, position.z + abs(position.x) * sin(a)) * uTam;
    vQ = position.xy; vAla = abs(aLado); vBorde = aBorde;
    vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`
const F = /* glsl */ `
  ${COMUN}
  varying vec2 vQ; varying float vAla, vBorde; varying vec3 vP;
  uniform vec4 uEmite[5];
  void main() {
    onda();
    vec2 q = vec2(abs(vQ.x), vQ.y);
    float r = length(q), ojo = length((q - vec2(.158, .046)) * vec2(1., 1.15)), ojo2 = length(q - vec2(.108, -.092));
    float bandas = smoothstep(.25, .75, .5 + .5 * sin(r * 88. + sin(q.y * 60.) * .9));
    float mancha = max(smoothstep(.026, .021, ojo) - smoothstep(.012, .008, ojo), smoothstep(.022, .017, ojo2) - smoothstep(.010, .006, ojo2));
    vec3 ala = mix(vec3(.62, .47, .30), vec3(.30, .18, .10), bandas * .7);
    ala = mix(mix(vec3(.10, .055, .035), ala, vAla), vec3(.07, .03, .02), mancha);
    vec3 luz = vec3(0.);
    for (int i = 0; i < 5; i++) { vec3 l = vec3(0., uEmite[i].w, 0.) - vP; luz += uEmite[i].rgb / (dot(l, l) + .35); }
    // si la lámpara queda atrás de ella, se ve a contraluz: el cuerpo negro y las alas apenas dejan pasar
    float frente = smoothstep(-.35, .55, dot(normalize(vec3(0., uEmite[2].w, 0.) - vP), normalize(cameraPosition - vP)));
    vec3 noche = ala * luz * mix(.10, .36, vAla) * mix(.13, 1., frente) * LUZ + ala * .004;
    float raya = smoothstep(.90, .94, vBorde) * vAla;
    noche *= 1. - raya * .6;
    vec3 dia = mix(TINTA, vec3(.60, .44, .25), vAla * (1. - bandas) * (1. - mancha) * (1. - raya) * .85);
    gl_FragColor = vec4(conOrilla(mix(aPantalla(noche), pow(dia, vec3(.4545)), DIA)), 1.);
  }`

const suave = (x) => x * x * (3 - 2 * x)
const tope = (x, a, b) => Math.min(b, Math.max(a, x))

export function hazPolilla(U) {
  const P = []
  const L = []
  const O = [] // qué tan en la orilla está cada punto: con eso se dibuja el contorno
  const I = []
  for (const s of [1, -1]) {
    const c = P.length / 3
    P.push(0, -0.016, 0)
    L.push(s)
    O.push(0)
    for (const [x, y] of ALA) P.push(x * s, y, 0), L.push(s), O.push(1)
    for (let i = 1; i < ALA.length; i++) I.push(c, c + i, c + i + 1)
  }
  const c = P.length / 3
  P.push(0, 0, 0.012)
  L.push(0)
  O.push(0)
  for (const [x, y] of CUERPO) P.push(x, y, 0.006), L.push(0), O.push(0)
  for (let i = 1; i <= CUERPO.length; i++) I.push(c, c + i, c + (i % CUERPO.length) + 1)
  // las antenas
  for (const s of [1, -1]) {
    const k = P.length / 3
    P.push(0.004 * s, 0.07, 0.006, 0.009 * s, 0.07, 0.006, 0.052 * s, 0.132, 0.02)
    L.push(0, 0, 0)
    O.push(0, 0, 0)
    I.push(k, k + 1, k + 2)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
  geo.setAttribute('aLado', new BufferAttribute(new Float32Array(L), 1))
  geo.setAttribute('aBorde', new BufferAttribute(new Float32Array(O), 1))
  geo.setIndex(I)
  const uAleteo = { value: 0.2 }
  const uTam = { value: 0 }
  const m = new Mesh(geo, new ShaderMaterial({ vertexShader: V, fragmentShader: F, side: DoubleSide, uniforms: { ...U, uAleteo, uTam } }))
  m.frustumCulled = false
  m.renderOrder = 2.5
  m.visible = false

  let modo = 'fuera' // fuera, vuela, baja, posada
  let t = 0
  let hasta = 0
  let ang = 2.2
  let sentido = 1
  let tam = 0
  let sitio = null // { giro, h, gira }: dónde se posó, en la lámpara
  let aletea = 0
  const pos = new Vector3(1.9, 2.6, -1.4)
  const vel = new Vector3()
  const de = new Vector3()
  const meta = new Vector3()
  const normal = new Vector3()
  const arriba = new Vector3()
  const lado = new Vector3()
  const M = new Matrix4()
  const q = new Quaternion()
  const qMeta = new Quaternion()

  /** El punto de la pared donde está posada: sigue a la lámpara aunque gire o cambie de forma. */
  function enLaPared(s, e) {
    const f = e.B
    const j = tope(Math.round(s.h * (RENGLONES - 1)), 1, RENGLONES - 2)
    const i = ((Math.round((s.giro / (Math.PI * 2)) * COLUMNAS) % COLUMNAS) + COLUMNAS) % COLUMNAS
    const k = (j * COLUMNAS + i) * 4
    const [co, se] = [Math.cos(e.giro), Math.sin(e.giro)]
    const gira = (x, y, z, v) => v.set(x * co + z * se, y, z * co - x * se)
    gira(f.P[k], f.P[k + 1] + e.altoBase, f.P[k + 2], meta)
    gira(f.N[k], f.N[k + 1], f.N[k + 2], normal)
    if (normal.x * meta.x + normal.z * meta.z < 0) normal.negate()
    normal.normalize()
    meta.addScaledVector(normal, 0.03)
    arriba.set(Math.sin(s.gira), Math.cos(s.gira), 0).addScaledVector(normal, -normal.dot(arriba)).normalize()
    lado.crossVectors(arriba, normal)
    q.setFromRotationMatrix(M.makeBasis(lado, arriba, normal))
  }
  /** Busca un lugar de este lado de la lámpara, donde se vea. */
  function escoge(e) {
    const f = e.B
    const [co, se] = [Math.cos(e.giro), Math.sin(e.giro)]
    // prueba sesenta lugares al azar y se queda con el que mejor da la cara, tantito a un lado del centro
    let mejor = -9
    for (let n = 0; n < 60; n++) {
      const h = 0.42 + Math.random() * 0.46
      const i = Math.floor(Math.random() * COLUMNAS)
      const k = (Math.round(h * (RENGLONES - 1)) * COLUMNAS + i) * 4
      const [x, z, nx, nz] = [f.P[k], f.P[k + 2], f.N[k], f.N[k + 2]]
      const s = nx * x + nz * z < 0 ? -1 : 1
      const de = Math.abs((x * co + z * se) / (e.ancho || 1))
      const v = s * (nz * co - nx * se) - Math.abs(de - 0.34) * 0.7 - Math.abs(f.N[k + 1]) * 0.5
      if (v > mejor) (mejor = v), (sitio = { h, giro: (i / COLUMNAS) * Math.PI * 2, gira: (Math.random() - 0.5) * 1.5 })
    }
  }

  return {
    malla: m,
    get modo() { return modo },
    get pos() { return pos },
    /** Que dé unas vueltas. `seg`: cuánto anda en el aire antes de posarse. */
    vuela(seg = 3.4) {
      if (modo === 'fuera') {
        // llega de lo oscuro
        sentido = Math.random() < 0.5 ? 1 : -1
        ang = sentido > 0 ? -2.3 : 2.3
        pos.set(Math.sin(ang) * 3.4, 2.9, Math.cos(ang) * 1.6 - 0.6)
        vel.set(0, 0, 0)
      }
      if (modo !== 'vuela') t = 0
      modo = 'vuela'
      hasta = t + seg
    },
    seVa() {
      modo = 'fuera'
    },
    /** Un dedo o el mouse cerca: se espanta. */
    espanta(d) {
      if (modo !== 'posada' || d > 62) return false
      this.vuela(2.6)
      vel.set((Math.random() - 0.5) * 3, 2.4, 2.2)
      return true
    },
    /** e: { B, altoBase, alto, ancho, giro, foco }. Regresa si se sigue moviendo. */
    avanza(dt, e) {
      tam += ((modo === 'fuera' ? 0 : 1) - tam) * (1 - Math.exp(-dt * (modo === 'fuera' ? 9 : 3)))
      if (modo === 'fuera' && tam < 0.02) {
        m.visible = false
        U.uPolilla.value.w = 0
        return false
      }
      m.visible = true
      uTam.value = 1.2 * tam
      t += dt
      let sigue = true
      if (modo === 'vuela') {
        // da vueltas disparejas: se acerca, se aleja, sube y baja
        const n = Math.sin(t * 1.9 + 1) * 0.6 + Math.sin(t * 3.7) * 0.4
        ang += sentido * dt * (2.5 + n)
        const r = e.ancho + 0.34 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.3 + 2))
        meta.set(Math.sin(ang) * r, e.altoBase + e.alto * (0.62 + 0.42 * Math.sin(t * 1.45 + 0.6)), Math.cos(ang) * r * 0.92)
        vel.multiplyScalar(Math.exp(-dt * 3.2)).addScaledVector(meta.sub(pos), dt * 17)
        pos.addScaledVector(vel, dt)
        pos.y += Math.sin(t * 21) * dt * 0.5
        lado.copy(vel).normalize()
        arriba.set(0, 1, 0).addScaledVector(lado, -lado.y).normalize()
        q.setFromRotationMatrix(M.makeBasis(normal.crossVectors(lado, arriba), lado, arriba))
        aletea = 0.35 + 0.95 * Math.sin(t * 58)
        if (t > hasta && pos.z > -0.4) {
          escoge(e)
          modo = 'baja'
          de.copy(pos)
          qMeta.copy(m.quaternion)
          t = 0
        }
      } else if (modo === 'baja') {
        const p = Math.min(1, t / 0.85)
        enLaPared(sitio, e)
        const k = suave(p)
        const afuera = Math.sin(p * Math.PI) * 0.22
        pos.lerpVectors(de, meta, k).addScaledVector(normal, afuera)
        q.slerpQuaternions(qMeta, q.clone(), k)
        aletea = (0.35 + 0.95 * Math.sin(t * 58)) * (1 - k * k) + 0.16 * k * k
        if (p >= 1) {
          modo = 'posada'
          t = 0
        }
      } else if (modo === 'posada') {
        enLaPared(sitio, e)
        pos.copy(meta)
        // al posarse abre y cierra las alas dos veces, y se queda
        const w = Math.max(0, 1 - t / 1.9)
        aletea = 0.16 + w * 0.75 * (0.5 - 0.5 * Math.cos(t * 6.6))
        sigue = t < 1.9
      }
      m.position.copy(pos)
      m.quaternion.slerp(q, modo === 'vuela' ? 1 - Math.exp(-dt * 11) : 1)
      uAleteo.value = aletea
      // su sombra en la pared: solo si anda entre la luz y la pared
      const s = U.uPolilla.value
      const dz = pos.z
      const f = dz < -0.12 ? Math.min(6, -2.5 / dz) : 0
      if (f) {
        s.set(pos.x * f, e.foco + (pos.y - e.foco) * f, 0.24 * Math.min(4.2, f) * tam, 0.62 * tope((-dz - 0.12) * 2.4, 0, 1) * tam)
        U.uPolillaG.value.set(Math.atan2(lado.x, lado.y) * 0.6, Math.max(0.2, Math.abs(Math.cos(aletea))))
      } else s.w = 0
      return sigue
    },
  }
}
