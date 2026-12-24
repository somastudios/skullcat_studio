/* Deja la página guardada en el aparato, cuando ya no estorba. Lo que hace con ella está en public/guarda.js */
export function guardate() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  setTimeout(async () => {
    try {
      await navigator.serviceWorker.register('./guarda.js')
      const { active } = await navigator.serviceWorker.ready
      const mias = performance.getEntriesByType('resource').map((x) => x.name).filter((u) => /\/(assets|fuentes|img|fotos|cuaderno)\//.test(u) && !/\.mp4$|\/cuaderno\/mesa\//.test(u) && u.startsWith(location.origin))
      navigator.serviceWorker.addEventListener('message', (e) => e.data?.guardada && (document.documentElement.dataset.guardada = ''), { once: true })
      active.postMessage({ guarda: [location.origin + location.pathname, ...new Set(mias)] })
    } catch {
      // en ventana privada o adentro de otra página puede no dejar: todo sigue igual, nomás no se guarda
    }
  }, 5000)
}
