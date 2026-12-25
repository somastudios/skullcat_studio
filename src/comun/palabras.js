/* Lo que no se imprime en una lámina ni sale en el gato: insultos, sexo, teléfonos, correos y ligas.
   Se revisa palabra por palabra, sin acentos y sin números disfrazados, para no reñir con «computadora» ni con una perra que se llama Luna. */
const NO = /^(?:put[oa]s?|put(?:it|ot|iz|is|az)\w*|pinches?|ching[au]\w*|verg(?:a|as|on|ona|azo|uda|udo)|pendej\w*|culer\w*|culos?|cabron\w*|mamad\w*|mames|panochas?|jotos?|joteri\w*|maric(?:a|as|on|ona|ones)|prostitu\w*|semen|violad\w*|nazis?|hitler|fuck\w*|shit\w*|bitch\w*|nigg\w*|porn\w*|xxx+|penes?|vaginas?|tetas?|teton\w*|nalg\w*|mierdas?|cagad\w*)$/
const PEGADO = /hijodeput|putamadre|chingatu|chingasu|vetealaverga|comemierda/
const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's').replace(/(.)\1{2,}/g, '$1')

/** Lo que lleva grabado una lámpara. Privada puede decir lo que quieran; en la repisa no. */
export const NO_EN_LA_REPISA = 'Con lo que lleva grabado no puede ser pública. Déjala privada y te la hacemos igual.'
/** Regresa por qué no se puede poner, o null si está bien. */
export function reparo(texto) {
  const t = String(texto || '')
  if (/https?:|www\.|\w\.(?:com|mx|net|org|io|shop)\b/i.test(t)) return 'No se pueden poner ligas.'
  if (/\S+@\S+\.\S+/.test(t) || t.replace(/\D/g, '').length >= 8) return 'No pongas teléfonos ni correos, lo va a ver mucha gente.'
  const p = plano(t).split(/[^a-zñ]+/).filter(Boolean)
  // «p u t o»: letras sueltas que juntas dicen algo
  const sueltas = p.length > 2 && p.every((q) => q.length === 1) ? [p.join('')] : []
  return [...p, ...sueltas].some((q) => NO.test(q)) || PEGADO.test(p.join('')) ? 'Ese texto no se puede poner, prueba con otro.' : null
}
