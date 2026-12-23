/* Las dos tomas de la película. De aquí salen el encuadre de Blender (blender/exporta.mjs) y el de la página cuando la recibe. */
export const TOMAS = {
  horizontal: { ancho: 1280, alto: 720, encuadre: { x: 0.12, y: 0.02, zoom: 1.02 } },
  vertical: { ancho: 720, alto: 1280, encuadre: { x: 0, y: -0.015, zoom: 1.34 } },
}
