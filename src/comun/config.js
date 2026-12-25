/* Dónde viven los datos. La llave es la pública: va en cualquier página y solo abre lo que las reglas de la base dejan. */
export const NUBE = {
  url: import.meta.env?.VITE_SUPABASE_URL || 'https://utvcssgvtsnmmzepdbgj.supabase.co',
  llave: import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_YS9FzrFfdc90BH0PbFxo-Q_husiA_AB',
}
/** La tienda de Shopify, si se cobra con ella: con escribir aquí su dominio («skullcat.shop») la página manda a pagar allá. Vacío, se cobra como hoy. */
export const SHOPIFY = import.meta.env?.VITE_SHOPIFY || ''
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search)
/** El modo de ejemplo guarda todo en este navegador: sirve para enseñarlo sin tocar el negocio de verdad. */
export const EJEMPLO = import.meta.env?.VITE_MODO === 'ejemplo' || q.has('ejemplo')
/** Dónde se guarda. Al cambiar la forma de los datos de ejemplo se sube el número y todos empiezan de nuevo. */
export const LLAVE_EJEMPLO = 'skullcat-ejemplo-9'
