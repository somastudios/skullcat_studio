/* Escribe la migración con lo que ya trae puesto el negocio: catálogo, colores, ajustes y los diseños del estudio.
   Los códigos salen del motor, así nunca se despegan de la forma. La primera ya se aplicó y no se toca: esto
   escribe otra, para revisarla antes. Uso: node herramientas/siembra.mjs nueva.sql */
import { writeFileSync } from 'node:fs'
import * as L from '../motor/index.js'
import { AJUSTES, COBROS, DEL_ESTUDIO } from '../src/comun/datos/de-fabrica.js'

const t = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const j = (v) => t(JSON.stringify(v)) + '::jsonb'
const lista = (v) => `array[${v.map(t).join(', ')}]::text[]`
const S = ['-- Lo que ya viene puesto. Lo escribe herramientas/siembra.mjs: no se edita a mano.\n']

S.push('insert into public.ajustes (clave, publico, valor) values')
S.push(Object.entries(AJUSTES).map(([k, { publico, valor }]) => `  (${t(k)}, ${publico}, ${j(valor)})`).join(',\n') + '\non conflict (clave) do nothing;\n')
S.push('insert into public.colores (id, numero, nombre, plastico, luz, orilla) values')
S.push(L.COLORES.map((c, i) => `  (${t(c.id)}, ${i}, ${t(c.nombre)}, ${t(c.plastico)}, ${t(c.luz)}, ${t(c.orilla)})`).join(',\n') + '\non conflict (id) do nothing;\n')
S.push('insert into public.modelos (id, nombre, dice, centavos, colores, fotos, orden, codigo, diseno, gramos, minutos) values')
S.push(L.MODELOS.map((m, i) => {
  const p = L.planea(m.diseno)
  return `  (${t(m.id)}, ${t(m.nombre)}, ${t(m.dice)}, ${m.precio}, ${lista(m.colores)}, ${lista(m.fotos)}, ${i + 1}, ${t(L.codifica(m.diseno))}, ${j(m.diseno)}, ${(p.gramos + p.base.gramos).toFixed(1)}, ${Math.round((p.segundos + p.base.segundos) / 60)})`
}).join(',\n') + '\non conflict (id) do nothing;\n')
S.push('insert into public.cobros (forma, activo, publico) values')
S.push(COBROS.map((c) => `  (${t(c.forma)}, ${c.activo}, ${j(c.publico)})`).join(',\n') + '\non conflict (forma) do nothing;\n')
S.push('-- Las primeras luces del gato son del estudio y así se dicen')
S.push('insert into public.disenos (codigo, diseno, nombre, autor, puesto, del_estudio, revisado) values')
S.push(DEL_ESTUDIO.map((x, i) => `  (${t(L.codifica(x.diseno))}, ${j(x.diseno)}, ${t(x.nombre)}, 'Skullcat Studio', ${i + 1}, true, true)`).join(',\n') + ';\n')
if (!process.argv[2]) (console.error('Falta el nombre del archivo: node herramientas/siembra.mjs nueva.sql'), process.exit(2))
writeFileSync(process.argv[2], S.join('\n'), { flag: 'wx' }) // nunca encima de otro
console.log(DEL_ESTUDIO.length, 'luces del estudio')
