/* La pieza de prueba: una trompeta que se va abriendo, de 35 a 70 grados, con una rayita en cada cambio.
   Se imprime una vez y se ve en qué escalón empieza a colgarse. Ese número calibra todo lo demás. */
import { TAU, TOPES } from './lampara.js'

const ANGULOS = [35, 40, 45, 50, 55, 60, 65, 70]
const ESCALON = 7
const CAPA = 0.2

export function piezaDePrueba() {
  const afuera = [[24, 0], [24, 4]]
  const adentro = [[22.8, 0], [22.8, 4]]
  let [r, z] = [24, 4]
  for (const a of ANGULOS) {
    const abre = Math.tan((a * Math.PI) / 180)
    // en cada cambio sobresale medio milímetro, para poder contarlos con el dedo
    afuera.push([r + 0.5, z + 0.3], [r + 0.5, z + 0.7], [r + abre, z + 1])
    r += abre * ESCALON
    z += ESCALON
    afuera.push([r, z])
    adentro.push([r - 1.2, z])
  }
  const perfil = [...afuera, ...adentro.reverse()]
  const n = perfil.length
  const vueltas = 160
  const puntos = []
  const caras = []
  for (let i = 0; i < vueltas; i++) {
    const u = (i / vueltas) * TAU
    for (const [x, h] of perfil) puntos.push(x * Math.cos(u), x * Math.sin(u), h)
    const [a, b] = [i * n, ((i + 1) % vueltas) * n]
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      caras.push(a + j, b + j, b + k, a + j, b + k, a + k)
    }
  }
  return {
    malla: { puntos: Float32Array.from(puntos), caras: Uint32Array.from(caras) },
    ancho: r * 2,
    alto: z,
    /** Qué poner en Ajustes según hasta dónde salió limpia. */
    escalones: ANGULOS.map((angulo, i) => ({ n: i + 1, angulo, cuelga: Math.min(75, Math.max(25, Math.round((CAPA * Math.tan((angulo * Math.PI) / 180) * 100) / TOPES.linea))) })),
  }
}
