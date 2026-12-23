/* El compás: antes de ir lento, se pinta más chico.
   Ve cuánto tardan los cuadros y decide qué parte de la resolución se usa. No sabe nada de 3D, así se prueba con aparatos inventados
   (pruebas/compas.mjs). Tres reglas: baja rápido; sube despacio, y si subir falló, la próxima vez espera el doble; y si bajar no sirvió de nada,
   regresa todo a como estaba. */
const tope = (x, a, b) => Math.min(b, Math.max(a, x))

export function hazCompas({ minima = 0.42, inicial = 1, florece = 1 } = {}) {
  let escala = inicial
  let paciencia = 12 // cuántas tandas buenas seguidas hacen falta para subir
  let subio = false
  let paso = 16.7 // lo que tarda un cuadro cuando nada estorba. En ahorro de batería el iPhone va a 30 por segundo y no hay nada que arreglar
  let bajada = null // cómo iba todo cuando empezó a bajar
  let pesados = 0
  let buenos = 0
  const tiempos = []
  return {
    get escala() { return escala },
    get florece() { return florece },
    /** Lo menos que se vale pintar. Depende de la pantalla: la misma parte de una grande son muchos más pixeles. */
    set minima(v) { minima = v },
    get minima() { return minima },
    /** Se detuvo la animación: lo medido hasta aquí ya no cuenta. */
    olvida() {
      tiempos.length = 0
      pesados = 0
    },
    /** Un cuadro más, y lo que tardó. */
    cuida(ms) {
      if (ms > 110) {
        // un cuadro larguísimo puede ser cualquier cosa; dos seguidos ya es que no puede
        if (++pesados > 1) {
          pesados = 0
          if (escala <= minima) florece = 0
          escala = Math.max(minima, escala * 0.62)
          tiempos.length = 0
        }
        return
      }
      pesados = 0
      tiempos.push(ms)
      const tanda = subio && !buenos ? 3 : 7 // recién que sube se fija luego luego si se pudo
      if (tiempos.length < tanda) return
      const m = tiempos.sort((a, b) => a - b)[tanda >> 1]
      tiempos.length = 0
      if (m > paso * 1.23) {
        buenos = 0
        if (subio) paciencia = Math.min(240, paciencia * 2)
        subio = false
        if (!bajada) bajada = { m, escala }
        else if (escala < bajada.escala * 0.75 && m > bajada.m * 0.93) {
          // ya pinta casi la mitad y tarda lo mismo: no es la tarjeta, así va este aparato. Se le regresa su resolución
          paso = m
          escala = bajada.escala
          bajada = null
          return
        }
        if (escala > minima) escala = Math.max(minima, escala * tope(Math.sqrt((paso * 1.02) / m), 0.72, 0.92))
        else florece = 0
      } else if (m < paso * 1.06 && escala < 1) {
        if (++buenos === 3) subio = false
        if (buenos <= paciencia) return
        buenos = 0
        bajada = null
        subio = true
        escala = Math.min(1, escala * 1.07)
      }
    },
  }
}
