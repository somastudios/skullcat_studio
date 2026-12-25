/* Los shaders de la escena. Una sola luz: la lámpara.
   De día todo es tinta sobre papel; de noche el papel solo existe donde ella lo alumbra. */

export const COMUN = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform float uDia, uLuz, uExpo, uPunto, uLuna;
  uniform vec2 uPantalla;
  uniform vec4 uVelo;
  uniform vec2 uAfuera; // día y luz del lado de afuera de la onda
  uniform vec4 uOnda; // centro en pixeles, radio, y qué tan dispareja es la orilla. Con radio negativo no hay onda
  float azar2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(azar2(i), azar2(i + vec2(1., 0.)), f.x), mix(azar2(i + vec2(0., 1.)), azar2(i + vec2(1., 1.)), f.x), f.y);
  }
  // El día y la noche no cambian parejo: salen del foco. Si se hace de noche, el papel se quema de adentro hacia afuera;
  // si amanece, entra la tinta mojada. Cada pixel sabe de qué lado de la orilla quedó.
  float DIA = 1., LUZ = 0., BRASA = 0., TIZNE = 0.;
  void onda() {
    DIA = uDia; LUZ = uLuz;
    if (uOnda.z < 0.) return;
    vec2 q = (gl_FragCoord.xy - uOnda.xy) / uPunto;
    float n = ruido(mat2(.8, .6, -.6, .8) * q * .013) * .60 + ruido(mat2(.28, .96, -.96, .28) * q * .039 + 9.) * .27 + ruido(mat2(.94, -.34, .34, .94) * q * .12 + 31.) * .13;
    float s = uOnda.z - length(q) + (n - .5) * uOnda.w; // pixeles que lleva adentro
    float dentro = smoothstep(-1., 1., s);
    DIA = mix(uAfuera.x, uDia, dentro); LUZ = mix(uAfuera.y, uLuz, dentro);
    if (uDia < uAfuera.x) {
      BRASA = exp(-abs(s + 1.) * .42) * (.35 + 1.1 * ruido(q * .09 + uOnda.z * .013)) + .22 * exp(-abs(s) * .09);
      TIZNE = s < 0. ? exp(s * .040) * .96 : exp(-s * .075);
    } else TIZNE = s < 0. ? .55 * exp(s * .20) : .80 * exp(-s * .30) + .20 * exp(-s * .022);
  }
  /** Lo último de cada material: la orilla de la onda, ya en pantalla. */
  vec3 conOrilla(vec3 c) { return uOnda.z < 0. ? c : mix(c, vec3(.085, .032, .016), TIZNE) + vec3(1., .43, .10) * BRASA; }
  // De luz a pantalla. Los naranjas fuertes se van a amarillo, como en una foto. Al final, un poco de grano:
  // sin él, los degradados oscuros se ven a rayas en cualquier pantalla de 8 bits.
  vec3 aPantalla(vec3 c) {
    vec2 p = gl_FragCoord.xy / uPantalla;
    float v = max(smoothstep(uVelo.x, uVelo.x * .25, p.y), max(smoothstep(uVelo.y, uVelo.y * .3, p.x), smoothstep(1. - uVelo.z, 1., p.y)));
    vec2 r = p - .5;
    c *= (1. - v * uVelo.w * (1. - DIA)) * (1. - dot(r, r) * .62 * (1. - DIA));
    c = 1. - exp(-c * 1.12 * uExpo);
    c = pow(c, vec3(.4545));
    return c + (azar2(gl_FragCoord.xy) - .5) * (1.6 / 255.);
  }
  const vec3 TINTA = vec3(.026, .011, .007);
  float tinta(float d, float grueso, float aa) { return grueso <= .001 ? 0. : 1. - smoothstep(grueso - aa * .6, grueso + aa * .6, d); }`

// Sobre el cuaderno, de día: el sol entra por la misma ventana con que se rindieron las hojas (de_dia, en blender/rinde.py),
// así que a la lámpara le caen encima las mismas sombras que al papel de junto.
export const VENTANA = /* glsl */ `
  uniform vec4 uAstro; // hacia dónde está el sol, y cuánto alumbra
  uniform float uCielo; // cuánto alumbra lo demás
  uniform vec3 uVentana[3]; // su centro, su derecha y su arriba
  uniform vec4 uVano; // medio ancho, medio alto, medio grueso de sus palos, y a qué distancia del centro están los de pie
  uniform vec2 uVano2; // a qué altura va el acostado, y qué tan suave es la orilla de la sombra
  float ventana(vec3 P) {
    vec3 n = cross(uVentana[1], uVentana[2]), q = P - uVentana[0]; q -= uAstro.xyz * (dot(q, n) / dot(uAstro.xyz, n));
    float x = abs(dot(q, uVentana[1])), y = dot(q, uVentana[2]), s = uVano2.y;
    return smoothstep(-s, s, uVano.x - x) * smoothstep(-s, s, uVano.y - abs(y)) * smoothstep(-s, s, abs(x - uVano.w) - uVano.z) * smoothstep(-s, s, abs(y - uVano2.x) - uVano.z);
  }
  // de cómo se ve a cuánta luz es, para sumarla antes de aPantalla()
  vec3 deVista(vec3 c) { return -log(1. - min(c, vec3(.985))) / 1.12; }`
// Su sombra: la misma malla, aplastada contra la mesa (uPlano 0) o contra la pared (1), que es donde el papel se dobla
export const CAE = /* glsl */ `
  uniform vec4 uAstro; uniform float uFondoZ, uPlano; varying float vFuera;
  vec4 cae(inout vec3 P) {
    vec3 S = uAstro.xyz;
    if (uPlano < .5) { P -= S * (P.y / S.y); vFuera = P.z - uFondoZ; } else { P -= S * ((P.z - uFondoZ) / S.z); vFuera = P.y; }
    return projectionMatrix * viewMatrix * vec4(P, 1.);
  }`

// La misma piel que motor/lampara.js. t: densidad, milímetros de la línea, relieve en mm, tipo. toca: cuánta lleva ese renglón, de texturaEn().
export const PIEL = /* glsl */ `
  const float TAU = 6.2831853;
  float punta_(float q, float x) {
    float e = 2. * fract(x + mod(q, 2.) * .5) - 1.; return q + 1. - .82 * (1. - sqrt(1. - .97 * e * e));
  }
  float escama(float x, float y, float orilla) {
    float r = floor(y), antes = punta_(r - 1., x);
    for (int i = 0; i < 3; i++) {
      float t = punta_(r + float(i), x);
      if (y < t) return mix(1., 1. - .65 * clamp(t - y, 0., 1.2), smoothstep(0., orilla, y - antes));
      antes = t;
    }
    return 0.;
  }
  float dibujo_(vec4 t, vec2 q, vec2 nitido) {
    float a = t.x * q.x * TAU, s = q.y * t.y, k = t.x / 200.;
    int tipo = int(t.w + .5);
    if (tipo == 7) { float n = max(3., floor(t.x / 3. + .5)); return mix(.72, escama(q.x * n, s * n / 240., max(1.6, t.z * 1.2) * n / 240.), nitido.x); }
    if (tipo == 8) {
      float n = max(3., floor(t.x / 3. + .5)), y = s * n / 354., r = floor(y);
      return mix(.25, smoothstep(0., 1., 1. - length(vec2(fract(q.x * n + mod(r, 2.) * .5) - .5, (y - r - .5) * .866)) / .42), nitido.x);
    }
    if (tipo == 9) { float n = max(3., floor(t.x / 5. + .5)), l = 150. / n; return .5 + .5 * min(1., .28 * l / max(.1, t.z)) * cos(TAU * (s / l - .8 * abs(2. * fract(q.x * n) - 1.))) * nitido.x; }
    if (tipo == 1) return .5 + .5 * cos(a) * nitido.x;
    if (tipo == 2) return mix(.64, abs(sin(a * .5)), nitido.x);
    if (tipo == 3) return .5 + .5 * cos(a) * cos(s * 1.9635) * nitido.x * nitido.y;
    if (tipo == 4) return .5 + .5 * cos(a + 2.2 * sin(s * .16)) * nitido.x;
    if (tipo == 5) return .36 + (cos(a * .5) * cos(s * k * 2.6815) * 2. + cos(s * k * 3.1)) * .213 * nitido.x;
    if (tipo == 6) return mix(.8, max(abs(sin(a * .25 + s * k * .8)), abs(sin(a * .25 - s * k * .8))), nitido.x);
    return .5;
  }
  float piel(vec4 t, vec2 q, vec2 nitido, float toca) { return mix(.5, dibujo_(t, q, nitido), toca); }`
// Lo que lleva grabado: el mapa de distancias que hizo motor/grabado.js. a: veces, vuelta en mm, centro en mm, renglones.
// b: lo que mide el mapa a lo ancho y a lo alto, de un renglón al otro, y cuánto sobresale.
export const GRABADO = /* glsl */ `
  float lejos(sampler2D m, vec4 a, vec4 b, float u, float s) {
    float y = s - a.z;
    if (a.w > 1.5) { float q = clamp(floor(y / b.z + a.w * .5), 0., a.w - 1.); y -= (q - (a.w - 1.) * .5) * b.z; u += mod(q, 2.) * .5 / a.x * step(1.5, a.x); }
    float x = u * a.x;
    vec2 q = vec2(-(x - floor(x + .5)) * a.y / a.x, y) / b.xy + .5;
    if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 6.;
    return texture2D(m, q).r * 12. - 6.;
  }`

// ── La pantalla: la forma vive en texturas, así cambiar de lámpara es mover un número ──
export const PANTALLA_V = /* glsl */ `
  precision highp sampler2D;
  uniform sampler2D uFormaA, uFormaB, uNormalA, uNormalB, uVaA, uVaB;
  uniform vec4 uTexA, uTexB; uniform vec3 uMasA, uMasB; // uMas: vueltas que gira, cómo las reparte y cuánto se acomodó para lo grabado
  uniform float uPaso, uAbre, uSube, uFino;
  uniform float uCortes[7];
  uniform vec2 uAltoAB;
  varying vec3 vP, vN;
  varying vec2 vUv;
  varying float vH, vPieza, vM;
  varying vec2 vFrente, vToca;
  ${PIEL}
  // el giro que ya trae la malla, para que las letras no se vayan de lado: vueltaEn(), en motor/lampara.js
  // y repartidas por lo que mide la pared, no por ángulo: si no, en los hundidos de una con lados se apachurran
  float va(sampler2D t, int fila, float u) {
    float g = u * float(COLUMNAS), f = fract(g); int i = int(floor(g));
    int a = ((i % COLUMNAS) + COLUMNAS) % COLUMNAS;
    return u + mix(texelFetch(t, ivec2(a, fila), 0).r, texelFetch(t, ivec2((a + 1) % COLUMNAS, fila), 0).r, f);
  }
  float frente(sampler2D t, vec3 g, float u, float h) { float s = sin(3.14159265 * h); return va(t, 0, u) - va(t, 1, .25 + g.z + g.x * (g.y < .5 ? h : g.y < 1.5 ? s * s : pow(max(h, 0.), 2.2))); }
  #ifdef SOMBRA
  ${CAE}
  #endif
  const ivec2 T = ivec2(COLUMNAS, RENGLONES);
  vec4 lee(sampler2D t, vec2 q) {
    vec2 g = vec2(q.x * float(T.x), q.y * float(T.y - 1));
    ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
    int x0 = i.x % T.x, x1 = (i.x + 1) % T.x, y0 = min(i.y, T.y - 1), y1 = min(i.y + 1, T.y - 1);
    return mix(mix(texelFetch(t, ivec2(x0, y0), 0), texelFetch(t, ivec2(x1, y0), 0), f.x), mix(texelFetch(t, ivec2(x0, y1), 0), texelFetch(t, ivec2(x1, y1), 0), f.x), f.y);
  }
  void main() {
    vec2 q = position.xy;
    // cambia de abajo hacia arriba, como si se volviera a imprimir
    float m = clamp((uPaso * (1. + BANDA) - q.y) / BANDA, 0., 1.);
    m = m * m * (3. - 2. * m);
    vec4 b = lee(uFormaB, q), nb = lee(uNormalB, q), a = b, na = nb;
    if (m < .9995) { a = lee(uFormaA, q); na = lee(uNormalA, q); } // si ya acabó de cambiar, la de antes ni se lee
    vec3 p = mix(a.xyz, b.xyz, m);
    vec3 n = normalize(mix(na.xyz, nb.xyz, m));
    vToca = vec2(na.w, nb.w);
    if (uFino > 0.) {
      vec2 ya = vec2(1.);
      float rb = (piel(uTexB, q, ya, nb.w) - .5) * uTexB.z, ra = m < .9995 ? (piel(uTexA, q, ya, na.w) - .5) * uTexA.z : rb;
      p += n * vec3(1., 0., 1.) * mix(ra, rb, m) * .01 * uFino;
    }
    float pieza = 0.;
    for (int i = 0; i < 7; i++) pieza += step(uCortes[i], q.y);
    vPieza = pieza;
    p.y += uSube + pieza * uAbre;
    vH = mix(a.w, b.w, m);
    vUv = q; vM = m;
    vFrente = vec2(frente(uVaA, uMasA, q.x, a.w), frente(uVaB, uMasB, q.x, b.w));
    vec4 w = modelMatrix * vec4(p, 1.);
    vP = w.xyz; vN = mat3(modelMatrix) * n;
    #ifdef SOMBRA
    gl_Position = cae(vP);
    #else
    gl_Position = projectionMatrix * viewMatrix * w;
    #endif
  }`
/** La sombra ya dibujada se pone encima difuminada: pegadita a la lámpara casi con filo, y más suave entre más lejos cae. */
export const PONE_V = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
export const PONE_F = /* glsl */ `
  precision highp float; varying vec2 vUv; uniform sampler2D uMapa; uniform vec4 uDonde; // el pie de la lámpara en la pantalla, y cuánto se difumina a lo ancho y a lo alto
  void main() {
    float lejos = length((vUv - uDonde.xy) / uDonde.zw), r = .55 + min(lejos * .012, 1.6); vec4 s = texture2D(uMapa, vUv);
    for (int i = 1; i < 14; i++) { float a = float(i) * 2.39996; s += texture2D(uMapa, vUv + vec2(cos(a), sin(a)) * sqrt(float(i) / 13.) * uDonde.zw * r); }
    gl_FragColor = s / 14.;
  }`
/** Lo que tapa la lámpara: ahí el papel se queda sin sol, y el plástico lo pinta tantito. */
export const SOMBRA_F = /* glsl */ `
  precision highp float; varying vec3 vP; varying float vFuera;
  ${VENTANA}
  uniform vec3 uTinta; uniform float uHondo, uHoja; // uHoja: medio ancho del papel
  // la base negra ya viene en la foto y está enfrente: ahí no se pinta
  float libre(vec3 P) {
    vec3 d = P - cameraPosition; vec2 a = (cameraPosition + d * clamp((.34 - cameraPosition.y) / d.y, 0., 1.)).xz, s = P.xz - a;
    float r = length(a + s * clamp(-dot(a, s) / max(dot(s, s), 1e-6), 0., 1.)); return smoothstep(.62, .62 + fwidth(r) * 1.5, r);
  }
  #ifdef SOMBRA_PANTALLA
  varying float vH; uniform float uImpreso;
  #endif
  void main() {
    if (vFuera < 0.) discard;
    #ifdef SOMBRA_PANTALLA
    if (vH > uImpreso) discard;
    #endif
    float a = ventana(vP) * uAstro.w * uHondo * libre(vP) * smoothstep(uHoja, uHoja - .03, abs(vP.x)); gl_FragColor = vec4(uTinta * a, a);
  }`

export const PANTALLA_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN;
  varying vec2 vUv;
  varying float vH, vPieza, vM;
  uniform vec3 uFoco0, uFoco1;
  uniform vec4 uTexA, uTexB, uGrabA1, uGrabA2, uGrabB1, uGrabB2;
  uniform sampler2D uGrabA, uGrabB;
  varying vec2 vFrente, vToca;
  uniform sampler2D uTintesA, uTintesB; // renglones: plástico, luz y orilla, a lo alto de la lámpara
  uniform float uImpreso, uHervor, uAbre;
  ${VENTANA}
  ${PIEL}
  ${GRABADO}
  vec3 tinte(float fila) {
    vec2 q = vec2(vH, (fila + .5) / 3.);
    return mix(texture2D(uTintesA, q).rgb, texture2D(uTintesB, q).rgb, vM);
  }
  float ORILLA = 6.; // a cuántos milímetros quedó la orilla de una letra
  vec4 altura(vec4 t, float toca, vec2 dx, vec2 dy, sampler2D m, vec4 ga, vec4 gb, float u) {
    // altura de la piel y hacia dónde se inclina (por milímetro)
    vec2 fa = t.x * TAU * vec2(length(vec2(dx.x, dy.x)), 0.);
    float fs = t.y * length(vec2(dx.y, dy.y));
    vec2 n = vec2(1. - smoothstep(1.0, 2.8, fa.x * (t.w > 6.5 ? .34 : t.w > 4.5 ? .5 : 1.)), 1. - smoothstep(.55, 1.5, fs));
    float e = .16 / t.x, g = .35 / t.y;
    float h = piel(t, vUv, n, toca);
    float hu = piel(t, vUv + vec2(e, 0.), n, toca) - h, hs = piel(t, vUv + vec2(0., g), n, toca) - h;
    float radio = max(length(vP.xz) * 100., 12.);
    vec4 r = vec4(h, hu * t.z / (e * TAU * radio), hs * t.z / .35, n.x);
    if (ga.x < .5) return r;
    // las letras: alrededor la textura se alisa, y de su orilla para adentro sube
    float s = vUv.y * t.y, w = max(2., gb.w * 1.15), l = lejos(m, ga, gb, u, s);
    if (l > 5.) return r;
    float fino = max(.45, .8 * max(fs, length(vec2(dx.x, dy.x)) * ga.y)), eu = fino / ga.y;
    float lu = lejos(m, ga, gb, u + eu, s), ls = lejos(m, ga, gb, u, s + fino);
    vec3 f = 1. - smoothstep(-.4 * w, .6 * w, vec3(l, lu, ls));
    float queda = smoothstep(.6 * w, .6 * w + 2., l), centro = smoothstep(.2, -.8, l);
    ORILLA = l;
    return vec4(mix(mix(.42, .20, centro), r.x, queda), r.yz * queda + vec2(f.y - f.x, f.z - f.x) * gb.w / fino, r.w);
  }
  void main() {
    onda();
    if (vH > uImpreso) discard;
    if (uAbre > .0005 && abs(fract(vPieza + .5) - .5) > .002) discard;
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    // en la costura la vuelta brinca de 1 a 0
    dx.x = abs(dx.x) > .5 ? 0. : dx.x; dy.x = abs(dy.x) > .5 ? 0. : dy.x;
    // la de antes solo cuenta mientras una se vuelve la otra. Casi siempre ya es la nueva, y esa mitad del trabajo se ahorra
    vec4 pi = vec4(0.); float oa = 6.;
    if (vM < .9995) { pi = altura(uTexA, vToca.x, dx, dy, uGrabA, uGrabA1, uGrabA2, vFrente.x); oa = ORILLA; ORILLA = 6.; }
    if (vM > .0005) pi = mix(pi, altura(uTexB, vToca.y, dx, dy, uGrabB, uGrabB1, uGrabB2, vFrente.y), vM < .9995 ? vM : 1.);
    if (vM < .5) ORILLA = oa;
    float t = pi.x * 2. - 1.;
    vec3 plast = tinte(0.), luz = tinte(1.), orilla = tinte(2.);
    vec3 V = normalize(cameraPosition - vP), N0 = normalize(vN);
    vec3 Tu = normalize(cross(vec3(0., 1., 0.), N0) + vec3(1e-5, 0., 0.)), Ts = cross(N0, Tu);
    float adentro = gl_FrontFacing ? 0. : smoothstep(.03, .16, dot(-N0, V)); // en la mera orilla se asoma la cara de atrás: esa no cuenta como interior
    vec3 N = normalize(N0 - (Tu * pi.y * -1. + Ts * pi.z) * .9);
    float ladoN = adentro > .5 ? -1. : 1.;
    float nv = clamp(dot(N0 * ladoN, V), 0., 1.), nvT = clamp(dot(N * ladoN, V), 0., 1.);

    vec3 noche = vec3(0.), dibujo = vec3(0.); float cubre = 1.;
    float nc = 1. - smoothstep(.6, 1.7, fwidth(vH) * 900.); // capas de la impresión: solo se ven de cerca
    if (DIA < .999) {
    // ── Prendida ──
    // Lo que llega del foco a la pared por dentro, medido en tres alturas del filamento.
    float llega = 0., directo = 0., cerca = 0.;
    for (int i = 0; i < 3; i++) {
      vec3 l = mix(uFoco0, uFoco1, (float(i) + .5) / 3.) - vP;
      float d2 = dot(l, l); l /= sqrt(d2);
      llega += max(dot(-N, l) * .82 + .18, 0.) / (d2 + .05);
      directo += max(dot(N * -1., l), 0.) / (d2 + .05);
      cerca += 1. / (d2 + .12);
    }
    llega = llega / 3. + .055 + cerca * .034;
    // El camino por dentro del plástico: más largo en las crestas y en las orillas. Ahí el color se hace hondo.
    float camino = mix(.66, 1.38, pi.x) * mix(1., 1. / max(nvT, .26), .40);
    // (en una foto el rojo ya viene quemado: el plástico filtra más de lo que se ve, por eso la potencia)
    vec3 pura = pow(luz, vec3(1.34)) * vec3(1., .93, .80);
    vec3 filtra = exp(mix(log(pura + .0012), log(orilla * .80 + .0008), smoothstep(.55, 2.5, camino)));
    // El foco se adivina a través de la pared: se corre con cada costilla, como detrás de un vidrio gajado.
    vec3 rd = -V; vec3 eje = (uFoco0 + uFoco1) * .5; float alto = length(uFoco1 - uFoco0) * .5;
    float k = dot(eje - cameraPosition, rd);
    vec3 q = cameraPosition + rd * k - eje + (N - N0) * .20;
    float qy = max(abs(q.y) - alto, 0.);
    float qx = dot(q.xz, q.xz);
    float tipo = mix(uTexA.w, uTexB.w, step(.5, vM));
    float vidrio = tipo < .5 || abs(tipo - 2.) < .5 ? 1. : abs(tipo - 3.) < .5 ? .28 : .5; // los gajos lisos dejan ver el foco
    float mancha = exp(-qx * 17. - qy * qy * 8.), hilo = exp(-qx * mix(700., 240., vidrio) - qy * qy * 46.) * mix(.4, 1.7, vidrio * vidrio);
    float delgado = exp(-(camino - .62) * 1.15);
    float frente_ = smoothstep(.28, .8, nv); // en una pared vista de canto el foco no se alcanza a adivinar
    noche = filtra * llega * delgado * 3.3;
    noche += pow(pura + .004, vec3(.66)) * vec3(1., .94, .62) * mancha * delgado * 2.9 * mix(.4, 1., frente_);
    noche += vec3(1., .84, .52) * pow(luz + .05, vec3(.35)) * hilo * 2.2 * (1.2 - .5 * pi.x) * frente_;
    noche *= 1. - .13 * nc * (.5 + .5 * cos(vH * 900. * TAU));
    // un filo de luz del cuarto en las crestas
    noche += luz * pow(1. - nvT, 4.) * .035 * (1. - adentro);
    // Por dentro se ve la pared pegándole el foco de frente.
    // Hacia la boca le llega menos: sin esa sombra el hueco parece tapa.
    float hondo = smoothstep(-.015, .15, min(uImpreso, 1.) - vH);
    vec3 lleno = pow(luz, vec3(mix(1.42, 1.08, hondo))) * (directo * .85 + .46) * mix(1.30, .42, pi.x) * mix(.50, 1.34, hondo) * mix(.70, 1., nv) + vec3(1., .74, .40) * luz * .26 * hondo * hondo;
    noche = mix(noche, lleno, adentro);
    }

    // ── De día es un dibujo: rayas que engordan en la sombra y una mancha de acuarela ──
    float tiembla = sin(vUv.y * 31. + vUv.x * 40. + uHervor) * .10 + sin(vUv.y * 67. - uHervor * 1.7) * .06;
    float a2 = vUv.y * 40. + tiembla * 1.4 + sin(vUv.x * TAU * 3.) * .2, fa2 = fwidth(a2) * 2.;
    if (DIA > .001) {
    vec3 S = normalize(vec3(-.52, .74, .62));
    float osc = clamp(1. - smoothstep(-.45, .95, dot(N0 * ladoN, S)) + adentro * .45, 0., 1.);
    vec4 tx = mix(uTexA, uTexB, step(.5, vM));
    float n1 = mix(min(tx.x, 60.), 48., step(80., tx.x));
    float a1 = vUv.x * n1 + tiembla;
    float f1 = n1 * length(vec2(dx.x, dy.x)) + .01;
    float raya = tinta(abs(fract(a1) - .5) * 2., mix(.05, .60, osc * osc), f1 * 2.);
    float cruza2 = tinta(abs(fract(a2) - .5) * 2., .52 * smoothstep(.52, 1., osc), fa2);
    float contorno = smoothstep(.34, .12, nv + tiembla * .12) * (1. - adentro);
    float boca = smoothstep(.988, .993, vUv.y) + smoothstep(.012, .006, vUv.y) + (ORILLA < 5. ? tinta(abs(ORILLA), .45, fwidth(ORILLA) * 1.5) * (1. - adentro) : 0.);
    float negro = clamp(max(max(raya, cruza2), max(contorno, boca)), 0., 1.) * .93;
    float agua = (.30 + .34 * osc) * (.82 + .18 * sin(vUv.x * 13. + vUv.y * 7.) * sin(vUv.y * 11.));
    cubre = 1. - (1. - agua) * (1. - negro);
    dibujo = mix(pow(plast, vec3(1.25)) * .92, TINTA, negro / max(cubre, .001));
    }

    vec3 c = noche * LUZ + plast * .010;
    // sobre el cuaderno entra la luna por la ventana: a la que está apagada le saca su filo
    float deLuna = max(dot(N * ladoN, normalize(vec3(-.60, .66, .45))), 0.);
    c += (plast * .7 + .12) * vec3(.15, .22, .50) * (deLuna * .34 + pow(1. - nv, 3.) * .20) * (1. - adentro * .7) * uLuna * (1. - .86 * LUZ);
    // y de día, el sol: de frente le pega, y por atrás la cruza
    if (uCielo > .001) {
      float v = uAstro.w > .001 ? ventana(vP) * uAstro.w : 0., s = dot(N * ladoN, uAstro.xyz);
      vec3 d = plast * (uCielo * (.36 + .12 * N.y * ladoN) + v * (max(s, 0.) * .76 + max(-s, 0.) * .30 + .05) * vec3(1., .97, .90)) * (1. - .22 * adentro);
      d += v * pow(max(dot(N * ladoN, normalize(V + uAstro.xyz)), 0.), 40.) * .22 * (1. - adentro);
      c += deVista(d * (1. - .10 * nc * (.5 + .5 * cos(vH * 900. * TAU))));
    }
    // la última capa todavía está caliente
    float frente = smoothstep(.022, 0., uImpreso - vH) * step(uImpreso, .999), tibio = smoothstep(.16, 0., uImpreso - vH) * step(uImpreso, .999);
    // y cuando una lámpara se vuelve otra, un anillo al rojo va subiendo por donde cambia
    float anillo = pow(4. * vM * (1. - vM), 5.);
    float calor = frente * frente * 2.6 + tibio * tibio * .55 + anillo * (.75 + .7 * pi.x);
    c += mix(vec3(1., .16, .02), vec3(1., .46, .12), clamp(calor * .8, 0., 1.)) * calor * (1. - DIA);
    vec3 listo = mix(aPantalla(c * (1. - DIA)), pow(dibujo, vec3(.4545)), DIA);
    float roja = max(frente, anillo * .55);
    gl_FragColor = vec4(conOrilla(mix(listo, vec3(.78, .15, .19), roja * DIA)), mix(1., max(max(cubre, roja), TIZNE), DIA));
  }`

// ── La hoja ──
export const PAPEL_V = /* glsl */ `
  varying vec3 vP, vN; varying vec2 vUv;
  void main() { vUv = uv; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`

export const PAPEL_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN; varying vec2 vUv;
  uniform sampler2D uPapel, uArrugas, uGatoSD;
  uniform vec4 uEmite[5]; // color y altura de la luz que sale por cada quinta parte de la pantalla
  uniform float uAncho5[5];
  uniform vec4 uCuerpo; // radio, alto de la pantalla, alto de la base, radio de la base
  uniform float uLente; // 1: el foco está en la lámpara y la pared se ve suave
  uniform float uCuarto, uRebote, uDesnudo; // uDesnudo: qué tanto se le ve el foco porque le falta pantalla
  uniform sampler2D uRot; uniform vec4 uRotCel, uRotLugar; uniform vec2 uRotVa; // el letrero de la pared: celdas, dónde va, y cuánto lleva
  uniform vec4 uSombra; // densidad, lados, cuánto se marcan, giro
  uniform vec4 uGato; // dónde cae la sombra (x, y), tamaño y fuerza
  uniform float uGatoSuave;
  uniform vec4 uPulso; // dónde se apoya el dedo y cuánto calienta el papel
  uniform vec4 uPolilla; uniform vec2 uPolillaG; // la sombra de la polilla: dónde cae, tamaño y fuerza; hacia dónde vuela y qué tan abiertas van las alas
  float celda(float cual, vec2 q) {
    if (cual < -.5) return 0.;
    return texture2D(uRot, (vec2(mod(cual, ROT_COLS), floor(cual / ROT_COLS)) + clamp(q, .01, .99)) / vec2(ROT_COLS, ROT_FILAS)).r;
  }
  // Un número de cada lado, pintado con esténcil. Al cambiar se vuelve a pintar de abajo hacia arriba, junto con la lámpara.
  float letrero(vec2 p, float fibra) {
    float lado = step(0., p.x);
    vec2 q = vec2(p.x - mix(-uRotLugar.x, uRotLugar.x, lado), p.y - uRotLugar.y) / (uRotLugar.zw * 2.) + .5;
    vec2 fuera = step(abs(q - .5), vec2(.5));
    float a = celda(mix(uRotCel.x, uRotCel.y, lado), q), b = celda(mix(uRotCel.z, uRotCel.w, lado), q);
    float d = mix(a, b, smoothstep(0., .10, uRotVa.x * 1.22 - .06 - q.y + (fibra - .5) * .10));
    float aa = fwidth(d) * .8 + .012 + uLente * (1. - DIA) * .075;
    float pinta = smoothstep(.5 - aa, .5 + aa, d + (fibra - .5) * .07) * (.80 + .20 * smoothstep(.2, .75, fibra));
    return max(pinta, smoothstep(.16, .5, d) * .20) * fuera.x * fuera.y; // la brisa que se cuela por la orilla
  }
  void main() {
    onda();
    vec3 N0 = normalize(vN), T = vec3(1., 0., 0.), B = normalize(cross(N0, T));
    float suave = uLente * (1. - DIA) * smoothstep(-.1, -2.2, vP.z) * 2.6; // cuántos niveles más chica se lee la textura: así sale el desenfoque, gratis
    vec3 papel = texture2D(uPapel, vUv, suave).rgb;
    float e = 1. / 700., h = texture2D(uArrugas, vUv, suave).r;
    vec2 g = vec2(texture2D(uArrugas, vUv + vec2(e, 0.), suave).r - h, texture2D(uArrugas, vUv + vec2(0., e), suave).r - h);
    vec3 N = normalize(N0 - (T * g.x + B * g.y) * 5.5);
    float R = uCuerpo.x, H = uCuerpo.y, A = uCuerpo.z, Rb = uCuerpo.w;
    float d = length(vP.xz);
    float piso = smoothstep(.55, 1., N0.y);
    vec2 dP = fwidth(vP.xz);
    float pinta = 0.;
    if (uRotVa.y > .002) pinta = letrero(vP.xy, h) * uRotVa.y * (1. - piso);

    // De noche: cada quinta parte de la pantalla alumbra con su color.
    vec3 noche = vec3(0.); float hondo = 1.;
    if (LUZ * uCuarto > .0004) {
    for (int i = 0; i < 5; i++) {
      vec3 c = vec3(0., uEmite[i].w, 0.);
      vec3 l = c - vP; float d2 = dot(l, l);
      // una pared encendida, no un punto: de lejos se porta como foco y de cerca se aplana
      float ang = max(dot(N, l) / sqrt(d2), 0.);
      noche += uEmite[i].rgb * ang / (d2 + uAncho5[i] * uAncho5[i] * .55 + .22);
    }
    // la base hace sombra a su alrededor
    float tapa = mix(1., mix(smoothstep(Rb * .80, Rb + A * 1.05 + .42, d), smoothstep(Rb * 1.54, Rb * 1.90, d), uDesnudo), piso);
    float fi = atan(vP.z, vP.x) - uSombra.w;
    float px = length(dP) / max(d, .2);
    float rayas = cos(fi * uSombra.x) * (1. - smoothstep(1., 2.6, px * uSombra.x)) * exp(-d * .42);
    rayas += .6 * cos(fi * uSombra.x * .5 + 2.1) * exp(-d * .30);
    float gordas = cos(fi * uSombra.y) * uSombra.z * .46 * exp(-d * .26);
    noche *= 2.15; float fuerte = max(noche.r, max(noche.g, noche.b));
    // lejos se va a negro, como en una foto. Un poco por color y un poco pareja: si no, el naranja se vuelve carmín.
    noche *= mix(noche / (noche + .50), vec3(fuerte / (fuerte + .50)), .22);
    // con el foco pelón, a la sombra solo le llega lo que rebota en la pared: de frente, nada
    float cercas = smoothstep(1.02, 1.34, d / Rb), defrente = smoothstep(.1, 1., vP.z / max(d, .001));
    float rebota = mix(mix(.24, .72, cercas) * mix(1., .03, defrente), mix(.46, .72, cercas) * mix(1., .7, defrente), uRebote);
    hondo = mix(1., mix(rebota, 1., tapa), uDesnudo * piso);
    noche *= mix(pow(papel, vec3(1.15)), vec3(.016, .008, .005), pinta) * mix(mix(.10, .014 * rebota, uDesnudo), 1., tapa) * (1. + (.10 * rayas + gordas) * piso * (1. - uDesnudo));
    // la sombra del gato en la pared
    if (uGato.w > .001) {
      vec2 q = (vP.xy - uGato.xy) / uGato.z + .5;
      float sd = texture2D(uGatoSD, clamp(q, 0., 1.)).r - .5;
      float mascara = smoothstep(-uGatoSuave, uGatoSuave, sd) * step(abs(q.x - .5), .5) * step(abs(q.y - .5), .5);
      noche *= 1. - mascara * uGato.w * (1. - piso);
    }
    if (uPolilla.w > .002) {
      vec2 q = (vP.xy - uPolilla.xy) / uPolilla.z; float co = cos(uPolillaG.x), se = sin(uPolillaG.x);
      q = vec2(abs(q.x * co - q.y * se) / uPolillaG.y, q.x * se + q.y * co);
      float ala = min(length((q - vec2(.52, .20)) / vec2(.62, .34)), length((q - vec2(.36, -.34)) / vec2(.42, .40)));
      noche *= 1. - smoothstep(1.35, .35, ala) * uPolilla.w * (1. - piso);
    }
    }

    // De día: luz pareja de ventana, con la sombra larga de la lámpara.
    vec3 claro = vec3(0.);
    if (DIA > .0004) {
    vec3 S = normalize(vec3(-.52, .74, .62));
    float plano = dot(N0, S), dia = .84 + .16 * plano + (dot(N, S) - plano) * .85;
    float sk = max(-dot(vP.xz, S.xz) / dot(S.xz, S.xz), 0.);
    float y = vP.y + sk * S.y, dm = length(vP.xz + S.xz * sk), ancho = y < A ? Rb : R;
    float pen = .05 + sk * .17, tapado = smoothstep(ancho + pen, ancho - pen, dm) * smoothstep(A + H + pen, A + H - pen, y);
    float hay = step(.001, H);
    float som = max(tapado * .62 * hay, exp(-max(d - Rb, 0.) * 4.5) * piso) * uCuarto;
    dia *= 1. - .16 * tapado * hay * uCuarto;
    vec2 c2 = gl_FragCoord.xy / uPantalla - .5;
    float borde = dot(c2, c2);
    dia *= 1. - borde * .55;
    float dx = (gl_FragCoord.x * .8 + gl_FragCoord.y) / (5.2 * uPunto) + sin(vP.x * 5. + vP.z * 3.) * .35;
    float rayado = tinta(abs(fract(dx) - .5) * 2., som * .74, .22) * smoothstep(.05, .22, som);

    vec3 tostado = pow(papel, vec3(1.28)) * vec3(1.02, .915, .765) * mix(vec3(1.), vec3(.74, .55, .38), smoothstep(.16, .52, borde));
    // donde se queda el dedo, el papel se tuesta
    vec2 dq = (vP.xy - uPulso.xy) * (N0.y > .5 ? vec2(1.) : vec2(1.));
    tostado *= 1. - uPulso.w * exp(-dot(dq, dq) / max(uPulso.z * uPulso.z, .0001)) * vec3(.22, .36, .5);
    claro = mix(tostado * dia * 1.34, TINTA, max(rayado * .86, pinta * .90));
    }
    vec3 c = claro * DIA + noche * LUZ * uCuarto + papel * vec3(.0048, .0024, .0008) * (1. - DIA) * hondo;
    gl_FragColor = vec4(conOrilla(aPantalla(c)), 1.);
  }`

// ── Bases, cable y poste ──
export const OSCURO_V = /* glsl */ `
  varying vec3 vP, vN;
  #ifdef SOMBRA
  ${CAE}
  #endif
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal;
    #ifdef SOMBRA
    gl_Position = cae(vP);
    #else
    gl_Position = projectionMatrix * viewMatrix * p;
    #endif
  }`
export const OSCURO_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN;
  uniform vec4 uEmite[5];
  uniform vec4 uCuerpo;
  uniform float uDesnudo, uRebote; // uRebote: en la película horizontal hay más mesa enfrente y le regresa más luz
  ${VENTANA}
  void main() {
    onda();
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP), S = normalize(vec3(-.52, .74, .62));
    float nv = clamp(dot(N, V), 0., 1.);
    float brillo = smoothstep(.42, .95, dot(N, S));
    float peine = tinta(abs(fract(atan(N.z, N.x) * 11.) - .5) * 2., brillo * .62, .2);
    vec3 dia = mix(TINTA, vec3(.50, .36, .20), peine * .5 * (1. - step(.9, N.y)));
    // La pantalla la pinta desde arriba y la mesa le regresa un poco por abajo.
    vec3 arriba = uEmite[0].rgb * .62 + uEmite[1].rgb * .38;
    vec3 l = vec3(0., uEmite[0].w, 0.) - vP; float d2 = dot(l, l);
    float tapa = max(N.y, 0.) * .5 / (.35 + d2);
    float filo = smoothstep(uCuerpo.z - .13, uCuerpo.z, vP.y);
    float mesa = max(-N.y * .3 + .35, 0.) * smoothstep(.55, 0., vP.y);
    vec3 H = normalize(normalize(l) + V);
    float canto = 1. / (1. + 22. * length(fwidth(N))); // en un filo de un pixel el brillo se vuelve puntitos
    float espejo = pow(max(dot(N, H), 0.), 26.) * .05 * canto * canto;
    vec3 noche = arriba * (tapa * .15 * canto + pow(1. - nv, 3.5) * .022 + filo * .020 + mesa * .009 + espejo);
    // con el foco pelón: la tapa con su borde y el costado que se pierde hacia la mesa. Medido en el último cuadro de la película
    if (uDesnudo > .001) {
      float r = length(vP.xz) / uCuerpo.w, sube = clamp(vP.y / uCuerpo.z, 0., 1.), plana = smoothstep(.5, .9, N.y);
      vec3 encima = vec3(.146, .0536, .0081) * exp(-(r - .28) * 2.09) * mix(1., 1.95, smoothstep(.765, .79, r));
      vec3 costado = mix(vec3(.0364, .0121, .0011) * pow(sube * .97 + .03, 2.2) * mix(.45, 1., nv), vec3(.0571, .0199, .0021) * pow(sube * .65 + .35, 2.2) * mix(.8, 1., nv), uRebote);
      vec3 pelon = mix(costado, encima, plana) + vec3(.11, .062, .022) * smoothstep(.25, .6, N.y) * (1. - smoothstep(.8, .97, N.y)) * max(N.z, 0.);
      noche = mix(noche, pelon * mix(1., .16, smoothstep(1.02, 1.15, r)), uDesnudo); // más allá de la base solo queda el cable
    }
    vec3 luna = vec3(.15, .22, .50) * (max(dot(N, normalize(vec3(-.60, .66, .45))), 0.) * .034 + pow(1. - nv, 3.) * .022) * uLuna * (1. - .8 * LUZ);
    if (uCielo > .001) {
      float v = uAstro.w > .001 ? ventana(vP) * uAstro.w : 0.;
      luna += deVista(vec3(.017, .014, .012) * (uCielo * .7 + v * max(dot(N, uAstro.xyz), 0.) * 1.5) + v * pow(max(dot(N, normalize(V + uAstro.xyz)), 0.), 16.) * vec3(.10, .075, .05) + uCielo * vec3(.020, .021, .026) * pow(1. - nv, 3.));
    }
    gl_FragColor = vec4(conOrilla(mix(aPantalla(noche * LUZ + luna + vec3(.0016) * (1. - .96 * uDesnudo * LUZ)), pow(dia, vec3(.4545)), DIA)), 1.);
  }`

export const FOCO_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN;
  uniform float uRosca, uEscalaFoco;
  void main() {
    onda();
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float nv = clamp(dot(N, V), 0., 1.);
    float yy = (vP.y - uRosca) / uEscalaFoco;
    float contorno = smoothstep(.40, .27, nv), rosca = step(yy, .27);
    float hilos = tinta(abs(fract(yy * 26.) - .5) * 2., .5, .3) * rosca;
    vec3 dia = mix(vec3(.93, .82, .60), TINTA, clamp(max(contorno, hilos), 0., 1.));
    float centro = smoothstep(.2, 1., nv);
    vec3 noche = mix(vec3(1., .72, .38) * mix(1.4, 5.2, centro), vec3(.086, .029, .0022) * mix(1.12, .94, nv), rosca) * LUZ + mix(vec3(.01), vec3(.003, .002, .001), rosca);
    gl_FragColor = vec4(conOrilla(mix(aPantalla(noche), pow(dia, vec3(.4545)), DIA)), 1.);
  }`

export const HALO_V = /* glsl */ `varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`
export const HALO_F = /* glsl */ `
  ${COMUN}
  varying vec2 vUv; uniform vec3 uColor; uniform float uFuerza;
  void main() { onda(); float r = length(vUv * vec2(1.12, 1.)); float a = pow(max(1. - r, 0.), 2.6) * uFuerza * LUZ * (1. - DIA);
    vec3 c = pow(uColor, vec3(.85)) * a; gl_FragColor = vec4(c + (azar2(gl_FragCoord.xy) - .5) * (1.4 / 255.) * step(.0005, a), 1.); }`

// ── La boquilla que imprime ──
export const BOQUILLA_F = /* glsl */ `
  ${COMUN}
  varying vec3 vP, vN;
  uniform float uPunta;
  void main() {
    onda();
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP), S = normalize(vec3(-.52, .74, .62));
    float nv = clamp(dot(N, V), 0., 1.), y = vP.y - uPunta;
    float contorno = smoothstep(.42, .24, nv);
    float peine = tinta(abs(fract(vP.y * 34.) - .5) * 2., (1. - smoothstep(-.2, .8, dot(N, S))) * .7, .25);
    vec3 dia = mix(vec3(.62, .43, .16), TINTA, max(contorno, peine) * .95);
    float brillo = pow(max(dot(reflect(-V, N), normalize(vec3(-.3, .5, .8))), 0.), 18.);
    vec3 noche = vec3(.26, .15, .045) * (.05 + .16 * nv) + vec3(1., .7, .3) * brillo * .35 + vec3(1., .40, .10) * exp(-max(y, 0.) * 16.) * 1.5;
    gl_FragColor = vec4(conOrilla(mix(aPantalla(noche), pow(dia, vec3(.4545)), DIA)), 1.);
  }`

// ── Polvo en la luz ──
export const POLVO_V = /* glsl */ `
  attribute vec4 aVida;
  uniform float uTiempo, uPunto, uLuz, uDia;
  uniform vec4 uEmite[5];
  varying float vA; varying vec3 vC;
  void main() {
    float t = uTiempo * aVida.x + aVida.y;
    vec3 p = position + vec3(sin(t * .7 + aVida.z) * .22, mod(t * .11 + aVida.w, 1.) * 1.6 - .5, cos(t * .5 + aVida.w * 9.) * .2);
    vec3 c = vec3(0.);
    for (int i = 0; i < 5; i++) { vec3 l = vec3(0., uEmite[i].w, 0.) - p; c += uEmite[i].rgb / (dot(l, l) + .35); }
    float f = fract(t * .11 + aVida.w);
    vC = pow(c, vec3(.7));
    vA = smoothstep(0., .2, f) * smoothstep(1., .75, f) * uLuz * (1. - uDia) * (.35 + .65 * aVida.x);
    vec4 q = viewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * q;
    gl_PointSize = uPunto * (1.1 + 2.2 * aVida.x) * 9. / max(-q.z, 1.);
  }`
export const POLVO_F = /* glsl */ `
  precision highp float; varying float vA; varying vec3 vC;
  void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * vA * pow(max(1. - r, 0.), 1.6) * .34, 1.); }`
