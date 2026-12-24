/* Lo que le toca a la tarjeta: un solo rectángulo del tamaño de la pantalla.
   Cada foto llega en gris y en tres pedazos: arriba cuánta luz hay (T), abajo de quién es (u de la lámpara que llega, v de la luna). */
import { P, S } from './tinte.js'

/** Cuántos colores caben: del 0 al 15 los de noche, del 16 al 19 los de día. */
export const FILAS = 20

const VERT = `#version 300 es
in vec2 aP; void main() { gl_Position = vec4(aP, 0., 1.); }`

const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
out vec4 sale;
uniform sampler2DArray uCinta, uPata0, uPata1, uAlba;
uniform sampler2D uTira, uQuieta0, uQuieta1, uFondo0, uFondo1, uRampa, uClaro, uFondoC;
uniform vec4 uEncaja, uCuadro, uFilas, uOnda, uRect0, uRect1, uPata, uSol, uHoras;
uniform vec3 uPeso, uPrende, uDia, uOro;
uniform vec2 uPantalla, uAsoma, uTrama;
uniform float uHora, uFiloC, uFiloQ, uSombra;

const float DT = 2. / 3.;
float azar(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

vec3 foto(sampler2D s, vec2 p, float filo) {
  vec2 t = 1. / vec2(textureSize(s, 0)); float y = min(p.y * DT, DT - t.y);
  float T = texture(s, vec2(p.x, y)).r;
  if (filo > 0.) T = clamp(T + (T * 4. - texture(s, vec2(p.x + t.x, y)).r - texture(s, vec2(p.x - t.x, y)).r - texture(s, vec2(p.x, min(y + t.y, DT - t.y))).r - texture(s, vec2(p.x, y - t.y)).r) * filo, 0., 1.);
  float q = clamp(DT + p.y * .5 * DT, DT + t.y, 1. - t.y), x = clamp(p.x * .5, t.x, .5 - t.x);
  return vec3(T, texture(s, vec2(x, q)).r, texture(s, vec2(x + .5, q)).r);
}
vec3 capa(sampler2DArray s, vec2 p, float k, float filo) {
  vec2 t = 1. / vec2(textureSize(s, 0).xy); float y = min(p.y * DT, DT - t.y);
  float T = texture(s, vec3(p.x, y, k)).r;
  if (filo > 0.) T = clamp(T + (T * 4. - texture(s, vec3(p.x + t.x, y, k)).r - texture(s, vec3(p.x - t.x, y, k)).r - texture(s, vec3(p.x, min(y + t.y, DT - t.y), k)).r - texture(s, vec3(p.x, y - t.y, k)).r) * filo, 0., 1.);
  float q = clamp(DT + p.y * .5 * DT, DT + t.y, 1. - t.y), x = clamp(p.x * .5, t.x, .5 - t.x);
  return vec3(T, texture(s, vec3(x, q, k)).r, texture(s, vec3(x + .5, q, k)).r);
}
// la tira de respaldo: doce cuadros chiquitos en una sola foto
vec3 celda(vec2 p, float k) {
  vec2 c = vec2(mod(k, uTrama.x), floor(k / uTrama.x)), m = 1. / uTrama, t = .5 / vec2(textureSize(uTira, 0));
  #define EN(z) (c * m + clamp((z) * m, t * 1.5, m - t * 1.5))
  return vec3(texture(uTira, EN(vec2(p.x, p.y * DT))).r, texture(uTira, EN(vec2(clamp(p.x * .5, .004, .496), DT + p.y * .5 * DT))).r, texture(uTira, EN(vec2(clamp(p.x * .5, .004, .496) + .5, DT + p.y * .5 * DT))).r);
}
float luzDe(float T) { float q = pow(min(T, .9995), ${(1 / P).toFixed(5)}); return ${S.toFixed(4)} * q / (1. - q); }
float vista(float l) { return pow(l / (l + ${S.toFixed(4)}), ${P.toFixed(4)}); }
vec3 rampa(float t, float fila) { vec3 c = texture(uRampa, vec2(t * .99609 + .00195, (fila + .5) / ${FILAS}.)).rgb; return c * c; }
// la luz de una lámpara. Al cambiar de color, el nuevo sale del foco hacia afuera
vec3 lampara(float l, float ahora, float antes, float onda, vec2 sol, vec2 p) {
  float t = vista(l); vec3 c = rampa(t, ahora);
  if (onda > 0.) {
    float d = length((p - sol) * vec2(uEncaja.z / uEncaja.w, 1.)); d += (azar(floor(p * 240.)) - .5) * .02;
    float r = smoothstep(onda - .11, onda, d); c = mix(c, rampa(t, antes), r) + rampa(min(t * 1.25, 1.), ahora) * .5 * smoothstep(.09, 0., abs(d - onda + .04)) * (1. - r);
  }
  return c;
}
vec3 revela(vec3 e, float cual, vec2 p) {
  float l = luzDe(e.x), u = e.y, v = e.z, a = max(1. - u - v, 0.) * l, b = u * l;
  float la = cual > .5 ? 0. : a, lb = cual > .5 ? a : b;
  vec3 A = la * uPrende.x > 0. ? lampara(la * uPrende.x, uFilas.x, uFilas.y, uOnda.x, uSol.xy, p) : vec3(0.);
  vec3 B = lb * uPrende.y > 0. ? lampara(lb * uPrende.y, uFilas.z, uFilas.w, uOnda.y, uSol.zw, p) : vec3(0.);
  return 1. - (1. - A) * (1. - B) * (1. - rampa(vista(v * l * uPrende.z), 15.));
}
// asomarse: lo de cerca se corre más que lo de lejos
vec2 asoma(sampler2D fondo, vec2 p) {
  vec2 q = p;
  for (int i = 0; i < 4; i++) q = p - uAsoma * (texture(fondo, q).r - .42);
  return q;
}
vec3 quieta(sampler2D s, sampler2D fondo, sampler2DArray pata, vec4 rect, vec3 cual, float hayFondo, vec2 p) {
  vec2 q = hayFondo > 0. ? asoma(fondo, p) : p;
  vec3 e = foto(s, q, uFiloQ);
  if (rect.z > 0.) {
    vec2 r = (q - rect.xy) / rect.zw; vec2 o = min(r, 1. - r) * rect.zw; float m = smoothstep(0., .018, min(o.x, o.y));
    if (m > 0.) e = mix(e, mix(capa(pata, r, cual.x, uFiloQ), capa(pata, r, cual.y, uFiloQ), cual.z), m);
  }
  return e;
}
// De día las mismas tres luces dicen otra cosa: el sol en el papel, lo que pasó por el plástico y el cielo.
// uDia: cuánto hay de cada una. uHoras: por qué cuadros va el sol, cuánto pesa ya la foto fina
vec3 amanece(vec2 p) {
  vec2 q = uAsoma.x != 0. || uAsoma.y != 0. ? asoma(uFondoC, p) : p;
  vec3 e = vec3(0.);
  if (uHoras.w < 1.) e = mix(capa(uAlba, q, uHoras.x, uFiloC), capa(uAlba, q, uHoras.y, uFiloC), uHoras.z);
  if (uHoras.w > 0.) e = mix(e, foto(uClaro, q, uFiloQ), uHoras.w);
  float l = luzDe(e.x), t = vista(e.y * l * uDia.y); vec3 plas = rampa(t, 18.);
  // otro color: la lámpara se vuelve a imprimir, de abajo hacia arriba
  if (uOro.z > 0.) plas = mix(plas, rampa(t, 19.), smoothstep(.012, -.012, p.y - uOro.z + (azar(floor(p * 260.)) - .5) * .012));
  vec3 sol = rampa(vista(max(1. - e.y - e.z, 0.) * l * uDia.x), 16.) * vec3(1., uOro.xy);
  return 1. - (1. - sol) * (1. - plas) * (1. - rampa(vista(e.z * l * uDia.z), 17.));
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uPantalla.y - gl_FragCoord.y), p = (px - uEncaja.xy) / uEncaja.zw, d = max(abs(p - .5) - .5, 0.);
  p = clamp(p, .005, .995); // la orilla de una foto comprimida nunca sale limpia
  vec3 c = vec3(0.);
  if (uPeso.z > 0.) {
    vec3 e = uCuadro.w > 1.5 ? (uCuadro.z > 0. ? mix(capa(uCinta, p, uCuadro.x, uFiloC), capa(uCinta, p, uCuadro.y, uFiloC), uCuadro.z) : capa(uCinta, p, uCuadro.x, uFiloC)) : mix(celda(p, uCuadro.x), celda(p, uCuadro.y), uCuadro.z);
    c += revela(e, 0., p) * uPeso.z;
  }
  float f = fract(uPata.x), g = fract(uPata.z);
  if (uPeso.x > 0.) c += revela(quieta(uQuieta0, uFondo0, uPata0, uRect0, vec3(floor(uPata.x), mod(floor(uPata.x) + 1., max(uPata.y, 1.)), f), uAsoma.x != 0. || uAsoma.y != 0. ? 1. : 0., p), 0., p) * uPeso.x;
  if (uPeso.y > 0.) c += revela(quieta(uQuieta1, uFondo1, uPata1, uRect1, vec3(floor(uPata.z), mod(floor(uPata.z) + 1., max(uPata.w, 1.)), g), uAsoma.x != 0. || uAsoma.y != 0. ? 1. : 0., p), 1., p) * uPeso.y;
  if (uDia.z > 0.) c = 1. - (1. - c) * (1. - amanece(p));
  c *= exp(-d.x * uEncaja.z / uPantalla.x * 9.) * exp(-d.y * 30.) * (1. - uSombra); // afuera de la foto se hace de noche
  c = mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c));
  float n = azar(gl_FragCoord.xy + fract(uHora) * 61.) + azar(gl_FragCoord.xy * 1.31 + fract(uHora * 1.7) * 47.) - 1.;
  sale = vec4(c + n * (.0065 + .016 * dot(c, vec3(.33))), 1.);
}`

const MENOR_F = `#version 300 es
precision highp float; uniform sampler2D uDe; uniform vec2 uMide; out vec4 sale;
void main() { vec2 q = gl_FragCoord.xy / uMide; sale = vec4(texture(uDe, vec2(q.x, q.y)).r); }`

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
      u[n] = gl.getUniformLocation(p, n)
    }
    return { p, u }
  }
  let G
  let M
  let marco
  let paso
  const FIJAS = ['uCinta', 'uTira', 'uQuieta0', 'uQuieta1', 'uFondo0', 'uFondo1', 'uPata0', 'uPata1', 'uRampa', 'uAlba', 'uClaro', 'uFondoC']
  const SERIE = new Set(['uCinta', 'uPata0', 'uPata1', 'uAlba'])
  let vacia
  let vaciaS
  const suaves = (t) => {
    gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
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
    vaciaS = serie(1, 1, 1)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  }
  const una = (w, h) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D, t)
    suaves(gl.TEXTURE_2D)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w, h)
    return t
  }
  const serie = (w, h, n) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)
    suaves(gl.TEXTURE_2D_ARRAY)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, w, h, n)
    return t
  }
  arma()
  return {
    gl,
    arma,
    una,
    serie,
    suelta: (t) => t && gl.deleteTexture(t),
    /** Pasa una foto o un cuadro de video a un solo tono, en su lugar de la serie (o en una textura suelta). */
    copia(que, a, w, h, k = -1) {
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, paso)
      suaves(gl.TEXTURE_2D)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, que)
      gl.bindFramebuffer(gl.FRAMEBUFFER, marco)
      if (k < 0) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0)
      else gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, a, 0, k)
      gl.viewport(0, 0, w, h)
      gl.useProgram(M.p)
      gl.uniform1i(M.u.uDe, 15)
      gl.uniform2f(M.u.uMide, w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    },
    /** La textura de paso ya no hace falta cuando nada está llegando. */
    recoge() {
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, paso)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    },
    rampas(pixeles) {
      const t = gl.createTexture()
      gl.activeTexture(gl.TEXTURE15)
      gl.bindTexture(gl.TEXTURE_2D, t)
      suaves(gl.TEXTURE_2D)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, FILAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixeles)
      return t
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
        gl.bindTexture(SERIE.has(n) ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex[n] || (SERIE.has(n) ? vaciaS : vacia))
      })
      for (const n in u) {
        const v = u[n]
        const donde = G.u[n]
        if (donde === undefined) continue
        if (typeof v === 'number') gl.uniform1f(donde, v)
        else gl[`uniform${v.length}fv`](donde, v)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
