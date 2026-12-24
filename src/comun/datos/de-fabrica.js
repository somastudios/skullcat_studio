/* Lo que el negocio trae puesto antes de que alguien le mueva. De aquí salen la siembra de la base y el modo de ejemplo.
   Lo que dice `ejemplo: true` se anuncia así en la página hasta que el estudio lo guarde en Ajustes. */
import { COLORES, COSTOS, MODELOS, TARIFAS, inventa, sanea } from '../../../motor/index.js'

export const AJUSTES = {
  negocio: { publico: true, valor: { nombre: 'Skullcat Studio', ciudad: 'Ciudad Guzmán, Jalisco', instagram: 'skullcat_studio', whatsapp: null, correo: null } },
  tarifas: { publico: true, valor: { ...TARIFAS, ejemplo: true } },
  envio: { publico: true, valor: { centavos: 15000, gratis_desde: 100000, ejemplo: true, recoger: true, donde: 'En Ciudad Guzmán. Te decimos el lugar cuando esté lista.' } },
  tiempos: { publico: true, valor: { min: 1, max: 10 } },
  capacidad: { publico: true, valor: { por_semana: null } },
  gato: { publico: true, valor: { credito_pct: 0 } },
  textos: {
    publico: true,
    valor: {
      trae: '', // material, foco, cable: solo el estudio lo sabe. Mientras no lo escriba, la página no lo dice
      dudas: [
        { p: '¿Hacen envíos?', r: 'Sí, a todo México. De $1,000 para arriba el envío va gratis.' },
        { p: '¿Y si mi dibujo queda muy raro?', r: 'Se imprime raro. Si hace falta la hacemos en piezas y la armamos, la forma no se toca.' },
        { p: '¿Puedo cambiar mi pedido?', r: 'Sí, mientras no te la hayamos mandado. Entre más pronto nos escribas, mejor.' },
        { p: '¿Y si algo llega dañado?', r: 'Te hacemos otra o te regresamos tu dinero, tú escoges. Mándanos una foto en cuanto la abras.' },
      ],
    },
  },
  cobro: { publico: false, valor: { anticipo_pct: 100, horas_apartado: 48 } },
  costos: { publico: false, valor: { ...COSTOS, ejemplo: true } },
  impresora: { publico: false, valor: { nombre: 'Elegoo Centauri 2 Combo', cama: 240, alto_max: 245, cuelga: 50, horario: { de: 8, a: 23 } } },
  mensajes: {
    publico: false,
    valor: {
      cobro: 'Hola, {nombre}. Tu pedido {folio} sigue apartado, se paga aquí: {liga}',
      recibido: 'Hola, {nombre}. Ya quedó tu pedido {folio}. Aquí puedes ver tu lámpara conforme se imprime: {liga}',
      imprimiendo: 'Hola, {nombre}. Tu lámpara se está imprimiendo, va capa por capa aquí: {liga}',
      listo: 'Hola, {nombre}. Tu lámpara ya está lista. ¿Cuándo pasas por ella?',
      en_camino: 'Hola, {nombre}. Tu lámpara va en camino con {paqueteria}, la guía es {guia}.',
      resena: 'Hola, {nombre}. ¿Cómo se ve tu lámpara en su lugar? Si le tomas una foto prendida, mándanosla.',
      regreso: 'Hola, {nombre}. Hace {meses} meses te llevaste una lámpara nuestra. Dibujaste {lampara}, por si quieres hacerle una hermana: {liga}',
      dibujo: 'Hola, {nombre}. La lámpara que dibujaste sigue guardada, por si todavía la quieres: {liga}',
    },
  },
}

export const COBROS = [
  { forma: 'mercadopago', activo: false, publico: { dice: 'Tarjeta, OXXO o SPEI' } },
  { forma: 'transferencia', activo: false, publico: { dice: 'Te damos la CLABE y nos mandas la foto', banco: '', clabe: '', titular: '' } },
  { forma: 'efectivo', activo: true, publico: { dice: 'Cuando pases por ella' } },
]

const NOMBRES = { 5: 'Fogata', 6: 'Buenas noches', 7: 'La sentada', 9: 'Hongo de sala', 12: 'Mandarina', 13: 'Vestido largo', 15: 'Faro', 18: 'Medio vaso', 19: 'Acordeón', 20: 'Reloj de arena', 22: 'Almohadas', 23: 'Escamas', 24: 'Champiñón', 26: 'Servilleta', 28: 'Trompo', 31: 'Medusa', 33: 'Abrazo', 35: 'Tres lonjas', 36: 'Algodón', 39: 'Pulpo', 40: 'Chicle', 42: 'Falda', 44: 'Martes', 45: 'Platillo volador', 46: 'Carrusel', 47: 'Calabacita' }
/** Las primeras luces del gato: las cinco en todos sus colores y los diseños del estudio. */
export const DEL_ESTUDIO = (() => {
  const mods = MODELOS.flatMap((m) => m.colores.map((c) => ({ nombre: `${m.nombre} ${COLORES.find((k) => k.id === c).nombre.toLowerCase()}`, diseno: sanea({ ...m.diseno, colores: [c] }) })))
  const otras = Object.entries(NOMBRES).map(([s, nombre]) => ({ nombre, diseno: inventa(+s) }))
  // revueltas, para que los colores no salgan formados
  const todas = [...mods, ...otras]
  return todas.map((x, i) => [((i * 17) % todas.length) + i / 1000, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
})()
