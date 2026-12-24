/* La cámara con que se rindieron las hojas (blender/hojas2.py). Con ella, lo que se dibuja encima cae justo en su lugar: la línea en el papel
   y la lámpara en vivo sobre su base. Todo contado desde el pie de la lámpara, en decímetros: x a la derecha, y hacia arriba, z hacia ti.
   `escala`: cuánto más grande va la lámpara que el papel. `sube`: qué tanto se recorrió la foto. `foto`: su ancho entre su alto. */
export const CAMARA = {
  alta: { de: [-0.46, 5.3, 12.1], a: [-0.46, 1.62, -1.15], lente: 59, sube: 0, foto: 1176 / 1728, escala: 1.28 },
  ancha: { de: [-1.35, 5.3, 12.1], a: [-1.35, 1.62, -1.15], lente: 38, sube: 0.0225, foto: 16 / 9, escala: 1.28 },
}

/** De un punto del cuarto a su lugar en la foto, de 0 a 1. */
export function enFoto(lado, x, y, z = 0) {
  const c = CAMARA[lado]
  const [dy, dz] = [c.a[1] - c.de[1], c.a[2] - c.de[2]] // hacia dónde mira; no gira a los lados
  const n = Math.hypot(dy, dz)
  const [px, py, pz] = [x - c.de[0], y - c.de[1], z - c.de[2]]
  const lejos = (py * dy + pz * dz) / n
  const arriba = (pz * dy - py * dz) / n
  const mayor = Math.max(1, c.foto)
  const k = (c.lente / 36) * mayor
  return [0.5 + ((px / lejos) * k) / c.foto, 0.5 - (arriba / lejos) * k + c.sube * mayor]
}
