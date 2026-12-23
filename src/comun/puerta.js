/* Por qué puerta entró alguien: la liga que abrió, la página de donde viene o la app que la trae adentro */
const SITIOS = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(facebook\.com|fb\.me|messenger\.com)$/, 'facebook'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
  [/(^|\.)(google\.[a-z.]{2,6}|bing\.com|duckduckgo\.com|yahoo\.com)$/, 'buscador'],
]
// Las apps abren la página adentro de ellas y no siempre dicen de dónde vienen
const APPS = [[/Instagram/, 'instagram'], [/FBAN|FBAV/, 'facebook'], [/musical_ly|BytedanceWebview|TikTok/i, 'tiktok']]

/** La puerta por la que entró, o null si entró escribiendo la dirección. */
export function puerta(q, referencia = '', navegador = '', aqui = '') {
  const de = q.get('de')
  if (de && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(de) && de.length <= 40) return de
  if (q.has('duo')) return 'duo'
  if (q.has('d') || q.has('l')) return 'regalo'
  let casa = ''
  try {
    casa = new URL(referencia).hostname
  } catch {}
  if (casa && casa !== aqui) return SITIOS.find(([r]) => r.test(casa))?.[1] || 'otro'
  return APPS.find(([r]) => r.test(navegador))?.[1] || null
}
