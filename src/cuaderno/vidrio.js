/* Lo que le toca a la tarjeta: un solo rectángulo del tamaño de la pantalla.
   Cada hoja es una foto en gris y en tres pedazos: arriba cuánta luz hay (T), y abajo de quién es: qué parte es de la lámpara misma (u) y qué
   parte de la luna (v). Lo que sobra es lo que la lámpara le da al papel. Con eso se puede prender, apagar y cambiar de color sin otra foto. */
import { P, S } from './tinte.js'

/** Cuántos colores caben. De cada hoja van dos, el de su lámpara y el que le deja al papel; luego la luna, el día y los que se van. */
export const FILAS = 30
export const LUNA = 18
/** De cuántos puntos es la cola de la luz que corre por el cable. */
export const COLA = 9
/** Cuántos renglones de una foto se suben por cuadro. */
const TIRA = 144

const VERT = `#version 300 es
in vec2 aP; void main() { gl_Position = vec4(aP, 0., 1.); }`

const FRAG = `#version 300 es
precision highp float;
out vec4 sale;
uniform sampler2D uFoto0, uFoto1, uFondo0, uFondo1, uClaro, uRampa, uNiveles, uGato0, uGato1, uPasa;
uniform vec4 uPasea, uPaso, uCaja0, uCaja1, uPose0, uPose1, uEncaja, uFilas0, uFilas1, uSol, uRabo0, uRabo1;
uniform vec3 uCola[${COLA}], uDia, uOro;
uniform vec2 uPantalla, uPrende, uOnda, uAsoma, uHondo;
uniform float uTalla, uMezcla, uLuna, uPulso, uHora, uFilo, uSombra, uLetrero;

const float DT = 2. / 3.;
float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

vec3 foto(sampler2D s, vec2 p, float filo) {
  vec2 t = 1. / vec2(textureSize(s, 0)); float y = min(p.y * DT, DT - t.y);
  float T = texture(s, vec2(p.x, y)).r;
  if (filo > 0.) T = clamp(T + (T * 4. - texture(s, vec2(p.x + t.x, y)).r - texture(s, vec2(p.x - t.x, y)).r - texture(s, vec2(p.x, min(y + t.y, DT - t.y))).r - texture(s, vec2(p.x, y - t.y)).r) * filo, 0., 1.);
  float q = clamp(DT + p.y * .5 * DT, DT + t.y, 1. - t.y), x = clamp(p.x * .5, t.x, .5 - t.x);
  return vec3(T, texture(s, vec2(x, q)).r, texture(s, vec2(x + .5, q)).r);
}
// el gato va en otra imagen, con todas sus posturas en cuadrícula: trae lo que cambia contra la foto, y gris es igual
vec3 conGato(vec3 e, sampler2D g, vec2 p, vec4 caja, vec4 pose) {
  vec2 q = (p - caja.xy) / caja.zw, o = min(q, 1. - q);
  if (pose.z < 1. || o.x < 0. || o.y < 0.) return e;
  vec3 d = (foto(g, (pose.xy + clamp(q, .006, .994)) / pose.zw, uFilo * .72) * 255. - 128.) / 127.; // con el mismo filo que la foto: si no, queda la orilla de donde estaba
  return clamp(e + d * step(.012, max(abs(d.x), max(abs(d.y), abs(d.z)))), 0., 1.);
}
// La sombra del gato que pasa por la pared: le quita al papel la luz de la lámpara y le deja la de la luna. Se dobla sobre lo que está más cerca
float pasa(vec2 p) {
  if (uPaso.z <= 0.) return 1.;
  float z = texture(uFondo0, p).r; vec2 q = (p - uPasea.xy) / uPasea.zw; q.x += (z - .25) * .3;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.;
  return 1. - texture(uPasa, (uPaso.xy + clamp(q, .008, .992)) * .25).r * uPaso.z * smoothstep(.47, .38, z);
}
float luzDe(float T) { float q = pow(min(T, .9995), ${(1 / P).toFixed(5)}); return ${S.toFixed(4)} * q / (1. - q); }
float vista(float l) { return pow(l / (l + ${S.toFixed(4)}), ${P.toFixed(4)}); }
vec3 rampa(float t, float fila) { vec3 c = texture(uRampa, vec2(t * .99609 + .00195, (fila + .5) / ${FILAS}.)).rgb; return c * c; }

// Al cambiar de color, el nuevo sale del foco hacia afuera
vec3 tinte(float l, float ahora, float antes, float onda, vec2 sol, vec2 p) {
  float t = vista(l); vec3 c = rampa(t, ahora);
  if (onda > 0.) {
    float d = length((p - sol) * vec2(uEncaja.z / uEncaja.w, 1.)); d += (azar(floor(p * 240.)) - .5) * .02;
    float r = smoothstep(onda - .11, onda, d); c = mix(c, rampa(t, antes), r) + rampa(min(t * 1.25, 1.), ahora) * .5 * smoothstep(.09, 0., abs(d - onda + .04)) * (1. - r);
  }
  return c;
}
// hondo: qué tan transparente es su plástico. Entre más, más color guarda la pared y mejor se adivina el foco detrás
vec3 revela(vec3 e, vec4 filas, float prende, float onda, vec2 sol, vec2 p, float hondo, float pasa) {
  float l = luzDe(e.x), papel = max(1. - e.y - e.z, 0.) * l * prende * pasa, ella = e.y * l;
  if (hondo > 0.) {
    vec2 q = (p - sol) * vec2(uEncaja.z / uEncaja.w, 1.) / uTalla; q *= q;
    ella *= pow(clamp(ella * .19, .002, 1.), hondo) * (1. + hondo * (16. * exp(-q.x * 1500. - q.y * 70.) + 1.5 * exp(-q.x * 70. - q.y * 22.)));
  }
  ella *= prende;
  vec3 A = papel > 0. ? tinte(papel, filas.z, filas.w, onda, sol, p) : vec3(0.), B = ella > 0. ? tinte(ella, filas.x, filas.y, onda, sol, p) : vec3(0.);
  return 1. - (1. - A) * (1. - B) * (1. - rampa(vista(e.z * l * uLuna), ${LUNA}.));
}
// asomarse: lo de cerca se corre más que lo de lejos
vec2 asoma(sampler2D fondo, vec2 p) {
  vec2 q = p;
  for (int i = 0; i < 4; i++) q = p - uAsoma * (texture(fondo, q).r - .42);
  return q;
}
// la cola del gato: la foto se dobla tantito nomás ahí
vec2 rabo(vec2 p, vec4 r) {
  float m = smoothstep(r.z, 0., length((p - r.xy) * vec2(uEncaja.z / uEncaja.w, 1.)));
  return p - vec2(r.w * m, 0.);
}
// De día las mismas tres partes dicen otra cosa: el sol en el papel, lo que pasó por el plástico y el cielo. uDia: cuánto hay de cada una
vec3 amanece(vec2 p) {
  vec3 e = foto(uClaro, p, uFilo); float l = luzDe(e.x), t = vista(e.y * l * uDia.y); vec3 plas = rampa(t, ${LUNA + 3}.);
  // otro color: la lámpara se vuelve a imprimir, de abajo hacia arriba
  if (uOro.z > 0.) plas = mix(plas, rampa(t, ${LUNA + 4}.), smoothstep(.012, -.012, p.y - uOro.z + (azar(floor(p * 260.)) - .5) * .012));
  vec3 sol = rampa(vista(max(1. - e.y - e.z, 0.) * l * uDia.x), ${LUNA + 1}.) * vec3(1., uOro.xy);
  return 1. - (1. - sol) * (1. - plas) * (1. - rampa(vista(e.z * l * uDia.z), ${LUNA + 2}.));
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uPantalla.y - gl_FragCoord.y), p = (px - uEncaja.xy) / uEncaja.zw, d = max(abs(p - .5) - .5, 0.);
  p = clamp(p, .003, .997);
  bool mira = uAsoma.x != 0. || uAsoma.y != 0.;
  vec3 c = vec3(0.); float papel = 0., m = uMezcla;
  if (uLetrero > 0.) m = texture(uNiveles, p).r; // el letrero se prende letra por letra: cada pedazo de la foto trae cuánto lleva
  if (m < 1.) {
    vec2 q = rabo(mira ? asoma(uFondo0, p) : p, uRabo0); vec3 e = conGato(foto(uFoto0, q, uFilo), uGato0, q, uCaja0, uPose0);
    c = revela(e, uFilas0, uPrende.x, uOnda.x, uSol.xy, p, uHondo.x, pasa(p)) * (1. - m); papel = e.z * luzDe(e.x) * (1. - m);
  }
  if (m > 0.) {
    vec2 q = rabo(mira ? asoma(uFondo1, p) : p, uRabo1); vec3 e = conGato(foto(uFoto1, q, uFilo), uGato1, q, uCaja1, uPose1);
    c += revela(e, uFilas1, uPrende.y, uOnda.y, uSol.zw, p, uHondo.y, 1.) * m; papel += e.z * luzDe(e.x) * m;
  }
  // la luz que va por el cable: un hilo al rojo blanco, y lo que le alcanza a dar al papel de junto
  if (uPulso > 0.) {
    float n = 0., h = 0.;
    vec2 k = vec2(uEncaja.z / uEncaja.w, 1.);
    for (int i = 0; i < ${COLA - 1}; i++) { // de punto a punto va una rayita: así no se ve hecha de bolitas
      vec2 a = (p - uCola[i].xy) * k, b = (uCola[i + 1].xy - uCola[i].xy) * k; float q = clamp(dot(a, b) / max(dot(b, b), 1e-7), 0., 1.), z = mix(uCola[i].z, uCola[i + 1].z, q);
      a -= b * q; n = max(n, z * exp(-dot(a, a) * 30000.)); a.y *= 1.7; h += z * (exp(-dot(a, a) * 420.) + .32 * exp(-dot(a, a) * 40.)) * .8;
    }
    c = 1. - (1. - c) * (1. - rampa(vista(n * 7. + h * (.02 + 2.6 * papel)), uPulso));
  }
  if (uDia.z > 0.) c = 1. - (1. - c) * (1. - amanece(p));
  c *= exp(-d.x * uEncaja.z / uPantalla.x * 9.) * exp(-d.y * 30.) * (1. - uSombra); // afuera de la foto se hace de noche
  c = mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c));
  float n = azar(gl_FragCoord.xy + fract(uHora) * 61.) + azar(gl_FragCoord.xy * 1.31 + fract(uHora * 1.7) * 47.) - 1.;
  sale = vec4(c + n * (.0065 + .016 * dot(c, vec3(.33))), 1.);
}`

const MENOR_F = `#version 300 es
precision highp float; uniform sampler2D uDe; uniform vec2 uMide; uniform float uDesde; out vec4 sale;
void main() { sale = vec4(texture(uDe, vec2(gl_FragCoord.x, gl_FragCoord.y - uDesde) / uMide).r); }`

/** El programa y sus texturas. Regresa null si el aparato no puede: entonces la página enseña fotos. */
export function vidrio(canvas, { manual = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual, desynchronized: false })
  if (!gl) return null
  const hace = (v, f) => {
    const p = gl.createProgram()
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'aP')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]) || gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name
      u[n.replace('[0]', '')] = gl.getUniformLocation(p, n)
    }
    return { p, u }
  }
  const FIJAS = ['uFoto0', 'uFoto1', 'uFondo0', 'uFondo1', 'uClaro', 'uRampa', 'uNiveles', 'uGato0', 'uGato1', 'uPasa']
  let G
  let M
  let marco
  let paso
  let vacia
  const suaves = () => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  const una = (w, h) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D, t)
    suaves()
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w, h)
    return t
  }
  /** Pasa un pedazo de imagen a su lugar, ya en un solo tono. */
  const copia = (t, que, y, w, h) => {
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D, paso)
    suaves()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, que)
    gl.bindFramebuffer(gl.FRAMEBUFFER, marco)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    gl.viewport(0, y, w, h)
    gl.useProgram(M.p)
    gl.uniform1i(M.u.uDe, 15)
    gl.uniform2f(M.u.uMide, w, h)
    gl.uniform1f(M.u.uDesde, y)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null) // la de paso ya no hace falta
  }
  const arma = () => {
    G = hace(VERT, FRAG)
    M = hace(VERT, MENOR_F)
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.useProgram(G.p)
    FIJAS.forEach((n, i) => gl.uniform1i(G.u[n], i))
    marco = gl.createFramebuffer()
    paso = gl.createTexture()
    vacia = una(1, 1)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  }
  arma()
  return {
    gl,
    arma,
    suelta: (t) => t && gl.deleteTexture(t),
    /** Guarda una foto en un solo tono: ocupa la cuarta parte. */
    guarda(que, w, h) {
      const t = una(w, h)
      copia(t, que, 0, w, h)
      return t
    },
    /** Lo mismo, de a tiritas: `turno` dice cuándo va la que sigue. Una imagen grande de un jalón le quita varios cuadros a la página. */
    async guardaDePoco(que, w, h, turno) {
      const t = una(w, h)
      for (let y = 0; y < h; y += TIRA) {
        const alto = Math.min(TIRA, h - y)
        const tira = await createImageBitmap(que, 0, y, w, alto, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
        await turno()
        copia(t, tira, y, w, alto)
        tira.close?.()
      }
      return t
    },
    rampas(pixeles) {
      const t = gl.createTexture()
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, t)
      suaves()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, FILAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixeles)
      return t
    },
    /** Una foto chiquita en un solo tono, que se vuelve a llenar cuando haga falta. */
    chica: (w, h) => una(w, h),
    llena(t, w, h, que) {
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, que)
    },
    fila(t, y, pixeles) {
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixeles)
    },
    pinta(tex, u) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(G.p)
      FIJAS.forEach((n, i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, tex[n] || vacia)
      })
      for (const n in u) {
        const v = u[n]
        const donde = G.u[n]
        if (donde === undefined) continue
        if (typeof v === 'number') gl.uniform1f(donde, v)
        else if (n === 'uCola') gl.uniform3fv(donde, v)
        else gl[`uniform${v.length}fv`](donde, v)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
