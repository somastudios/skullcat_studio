/* Lo que se arma al construir: ligas completas, lo que leen los buscadores, la página de «no existe» y las licencias de lo que usamos.
   VITE_SITIO=https://…     la dirección donde va a vivir. Sin ella todo funciona, pero las vistas previas no llevan foto
   VITE_INDICE=index.html   para lugares donde el servidor no abre solo la carpeta */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import * as L from '../motor/index.js'
import { SELLO } from '../src/comun/sello.js'

const raiz = path.resolve(import.meta.dirname, '..')
const SECRETAS = ['panel/', 'sigue/', 'l/', 'presenta/'] // son de alguien en particular, o para enseñar

export default function sitio() {
  const casa = process.env.VITE_SITIO?.replace(/\/?$/, '/')
  const indice = process.env.VITE_INDICE
  return {
    name: 'sitio',
    transformIndexHtml(h) {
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
    },
  }
}

/** La primera lámpara, apagada. Se prende jalando la cadena. */
export function noExiste(casa) {
  const d = L.PRIMERA
  const k = 1.5
  const [x, piso] = [850, 772]
  const pie = L.ALTO_BASE[d.base]
  const P = ([a, b]) => `${(x + a * k).toFixed(1)} ${(piso - (b + pie) * k).toFixed(1)}`
  const traza = (l) => 'M' + l.map(P).join('L')
  const lineas = L.dibujo(d, { meridianos: 22 })
  const [der, izq] = lineas
  const boca = lineas.at(-2).pts
  const r = L.radioBase(d) * k * 0.95
  const alto = pie * k
  const hoja = readFileSync(path.join(raiz, 'herramientas/404.html'), 'utf8')
  const pon = {
    raiz: casa,
    sello: SELLO,
    cuerpo: traza([...der.pts, ...[...izq.pts].reverse()]) + 'Z',
    boca: traza(boca) + 'Z',
    lineas: lineas.filter((l) => l.tipo === 'fina').map((l) => traza(l.pts)).join('') + traza(boca),
    base: `M${x - r} ${piso - alto}V${piso - 4}Q${x} ${piso + 14} ${x + r} ${piso - 4}V${piso - alto}Z`,
  }
  return hoja.replace(/\{\{(\w+)\}\}/g, (_, q) => pon[q])
}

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
