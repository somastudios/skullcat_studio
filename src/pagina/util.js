/* Lo chico que todos usan */
export const $ = (s, donde = document) => donde.querySelector(s)
export const $$ = (s, donde = document) => [...donde.querySelectorAll(s)]
export const raiz = document.documentElement
const q = new URLSearchParams(location.search)
export const pide = q
export const manual = q.has('quieto') // para capturas: nada se mueve solo
export const kiosco = q.has('kiosco')
/** El teléfono ya no pudo con la tarjeta de video en esta visita: lo que sigue va en fotos y dibujos. */
export const ligera = (si) => {
  try {
    if (si) sessionStorage.setItem('skullcat-ligera', '1')
    return sessionStorage.getItem('skullcat-ligera') === '1'
  } catch {
    return false
  }
}
export const calma = manual || matchMedia('(prefers-reduced-motion: reduce)').matches
export const espera = (ms) => new Promise((r) => setTimeout(r, calma ? 0 : ms))
export const pesos = (centavos) => '$' + (centavos / 100).toLocaleString('es-MX', { maximumFractionDigits: centavos % 100 ? 2 : 0 })
export const cm = (mm) => (mm / 10).toLocaleString('es-MX', { maximumFractionDigits: 0 })
/** Lo chiquito sí lleva decimales: 1.6 cm. */
export const cmFino = (mm) => (mm / 10).toLocaleString('es-MX', { maximumFractionDigits: 1 })
/** Hay lugar para poner el texto a un lado de la lámpara: una pantalla ancha o un celular acostado. La misma regla que en los estilos. */
export const ancha = () => innerWidth >= 900 || (innerWidth >= 560 && innerHeight < 520 && innerWidth >= innerHeight * 1.3)
export const escapa = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const tope = (x, a, b) => Math.min(b, Math.max(a, x))
/** 5 h 20 min */
export const duracion = (s) => {
  const m = Math.max(1, Math.round(s / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

/** Corre `f(p)` de 0 a 1 en `ms`. */
export function anima(ms, f) {
  return new Promise((r) => {
    if (calma) {
      f(1)
      return r()
    }
    let t0 = 0
    const paso = (t) => {
      t0 ||= t
      const p = Math.min(1, (t - t0) / ms)
      f(p)
      p < 1 ? requestAnimationFrame(paso) : r()
    }
    requestAnimationFrame(paso)
  })
}

let avisoT
/** Un aviso corto abajo, como nota pegada. */
export function avisa(texto, ms = 3600) {
  const p = $('#avisito')
  p.textContent = texto
  p.hidden = false
  p.classList.remove('sale')
  clearTimeout(avisoT)
  avisoT = setTimeout(() => {
    p.classList.add('sale')
    setTimeout(() => (p.hidden = true), 260)
  }, ms)
}

export function guarda(nombre, blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
export const archivo = (t) => String(t).normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'lampara'

/** Abre el menú de compartir del celular, o copia la liga. */
export async function comparte({ titulo, texto, url, archivos }) {
  try {
    if (archivos && navigator.canShare?.({ files: archivos })) return await navigator.share({ files: archivos, title: titulo, text: texto }), 'compartida'
    if (!archivos && navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: titulo, text: texto, url }), 'compartida'
  } catch (e) {
    if (e.name === 'AbortError') return 'nada'
  }
  if (!url) return 'no'
  try {
    await navigator.clipboard.writeText(url)
    return 'copiada'
  } catch {
    return 'no'
  }
}

/** Guarda y lee sin tronar si el navegador no deja. */
export const memoria = {
  lee(k, si = null) {
    try {
      const v = localStorage.getItem('sk-' + k)
      return v === null ? si : JSON.parse(v)
    } catch {
      return si
    }
  },
  pon(k, v) {
    try {
      v === null ? localStorage.removeItem('sk-' + k) : localStorage.setItem('sk-' + k, JSON.stringify(v))
    } catch {}
  },
}
export const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16))
/** Quién eres para no darle dos veces «me gusta» a lo mismo. No dice nada de ti. */
export const visitante = () => {
  let v = memoria.lee('visitante')
  if (!v) memoria.pon('visitante', (v = uuid()))
  return v
}
/** Una vibración cortita, donde se puede. */
export const vibra = (p) => {
  try {
    if (!calma) navigator.vibrate?.(p)
  } catch {}
}
