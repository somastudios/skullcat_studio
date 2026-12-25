/* Lo que se arma al construir: ligas completas, lo que leen los buscadores, la página de «no existe» y las licencias de lo que usamos.
   VITE_SITIO=https://…     la dirección donde va a vivir. Sin ella todo funciona, pero las vistas previas no llevan foto
   VITE_INDICE=index.html   para lugares donde el servidor no abre solo la carpeta */
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { lados } from './programa.mjs'

const raiz = path.resolve(import.meta.dirname, '..')
const SECRETAS = ['studio/', 'panel/', 'sigue/', 'l/', 'presenta/'] // son de alguien en particular, o para enseñar

/** La huella de todas las fotos de las hojas juntas. Ver src/cuaderno/tanda.js */
const LADOS = ['alta', 'ancha']
const huella = () => {
  const h = createHash('sha256')
  for (const l of LADOS) for (const f of readdirSync(path.join(raiz, 'public/cuaderno', l)).sort()) h.update(l + f).update(readFileSync(path.join(raiz, 'public/cuaderno', l, f)))
  return h.digest('hex').slice(0, 8)
}

export default function sitio() {
  const casa = process.env.VITE_SITIO?.replace(/\/?$/, '/')
  const indice = process.env.VITE_INDICE
  let tanda = ''
  let sale = ''
  return {
    name: 'sitio',
    config(_, { command }) {
      if (command === 'build') tanda = huella() + '/'
      return { define: { __TANDA__: JSON.stringify(tanda) } }
    },
    configResolved(c) {
      sale = path.resolve(c.root, c.build.outDir)
    },
    // Una copia en la carpeta de su tanda. Las de siempre se quedan: las pide quien tenga abierta o guardada una versión de antes
    closeBundle() {
      if (tanda) for (const l of LADOS) if (existsSync(path.join(sale, 'cuaderno', l))) cpSync(path.join(sale, 'cuaderno', l), path.join(sale, 'cuaderno', tanda, l), { recursive: true })
    },
    // al desarrollar, lo que baja la computadora del estudio sale del código de este momento
    configureServer(s) {
      s.middlewares.use((q, r, sigue) => {
        const f = /\/puente\/([\w.]+)(?:\?|$)/.exec(q.url)?.[1]
        const l = f && !/^\/@/.test(q.url) && lados()
        return l && f in l && !/import/.test(q.url) ? r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end(l[f]) : sigue()
      })
    },
    transformIndexHtml(h) {
      if (tanda) h = h.replace(/(cuaderno\/)((?:alta|ancha)\/)/g, `$1${tanda}$2`)
      if (indice) h = h.replaceAll('href="../"', `href="../${indice}"`).replaceAll('href="letras/"', `href="letras/${indice}"`)
      if (!casa) return h
      // las apps que enseñan una vista previa piden la imagen con su dirección completa
      h = h.replace(/(property="og:image" content=")(?:\.\.?\/)+/g, `$1${casa}`).replace('"image":"./', `"url":"${casa}","image":"${casa}`)
      return h.includes('ld+json') ? h.replace('</head>', `<link rel="canonical" href="${casa}">\n</head>`) : h
    },
    generateBundle(_, trozos) {
      const deja = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      const base = new URL(casa || 'https://x/').pathname
      deja('robots.txt', `User-agent: *\n${SECRETAS.map((c) => `Disallow: ${base}${c}`).join('\n')}\n${casa ? `\nSitemap: ${casa}sitemap.xml\n` : ''}`)
      if (casa) deja('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'letras/'].map((r) => `  <url><loc>${casa}${r}</loc></url>`).join('\n')}\n</urlset>\n`)
      deja('404.html', noExiste(casa || '/'))
      deja('licencias.txt', licencias(trozos))
      for (const [n, t] of Object.entries(lados())) deja(`puente/${n}`, t)
    },
  }
}

/** Una hoja en blanco, a oscuras. Se prende tocando el foco. */
const noExiste = (casa) => readFileSync(path.join(raiz, 'herramientas/404.html'), 'utf8').replaceAll('{{raiz}}', casa)

/** De cada paquete que de verdad terminó en el sitio, su licencia completa. */
function licencias(trozos) {
  const usados = new Set(Object.values(trozos).flatMap((t) => t.moduleIds || []).map((i) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(i)?.[1]).filter(Boolean))
  const una = (n) => {
    const dir = path.join(raiz, 'node_modules', n)
    const p = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
    const f = readdirSync(dir).find((a) => /^licen[cs]e/i.test(a))
    const autor = typeof p.author === 'string' ? p.author : p.author?.name
    const fuente = (typeof p.repository === 'string' ? p.repository : p.repository?.url || p.homepage || '').replace(/^git\+|\.git$/g, '')
    return `${'─'.repeat(78)}\n${p.name} ${p.version}, licencia ${p.license}${fuente ? `\n${fuente}` : ''}\n\n${f ? readFileSync(path.join(dir, f), 'utf8').trim() : `Copyright (c) ${autor || 'sus autores'}`}\n`
  }
  const letras = path.join(raiz, 'public/fuentes/OFL.txt')
  return `Este sitio usa trabajo de otras personas. Aquí está lo que cada quien pide que se diga.\n\n${[...usados].sort().map(una).join('\n')}\n${existsSync(letras) ? `${'─'.repeat(78)}\nLas letras: Stardos Stencil, Alegreya Sans y Reenie Beanie\n\n${readFileSync(letras, 'utf8').trim()}\n` : ''}`
}
