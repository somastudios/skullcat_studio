/* Lo que el negocio trae puesto antes de que alguien le mueva. De aquí salen la siembra de la base y el modo de ejemplo.
   Lo que dice `ejemplo: true` se anuncia así en la página hasta que el estudio lo guarde en Ajustes. */
import { COLORES, COSTOS, MODELOS, TARIFAS, sanea } from '../../../motor/index.js'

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
        { p: '¿Y si mi dibujo queda muy raro?', r: 'Se imprime raro. Nomás le quitamos el temblor del dedo y le dejamos lugar al foco.' },
        { p: '¿Cómo veo mi pedido?', r: 'La página se acuerda: toca la cajita de arriba y te dice cómo va. Desde otro celular, toca «Ver mi pedido» hasta abajo y pon tu folio y tu WhatsApp.' },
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

/** Las primeras luces del gato: las cinco lámparas que de verdad ha sacado el estudio. */
export const DEL_ESTUDIO = MODELOS.map((m) => {
  const color = m.id === 'mod-02' ? 'purpura' : m.id === 'mod-03' ? 'azul' : m.id === 'mod-05' ? 'blanco' : m.id === 'mod-04' ? 'naranja' : 'rosa'
  return { nombre: `${m.nombre} ${COLORES.find((k) => k.id === color).nombre.toLowerCase()}`, diseno: sanea({ ...m.diseno, colores: [color] }) }
})
