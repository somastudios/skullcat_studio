/* El camino de regreso: convierte un respaldo del panel en SQL para meterlo en un proyecto nuevo.
   Uso: node herramientas/restaura.mjs skullcat-respaldo.json > restaura.sql
   1. Crea el proyecto y aplica las migraciones.  2. Pega restaura.sql en el editor de SQL.  3. Pon un código de arranque nuevo.
   Si el proyecto ya tiene pedidos o clientes, no toca nada. Se prueba en pruebas/respaldo.mjs */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Estas columnas las calcula la base
const CALCULADAS = { pedidos: ['folio', 'total_centavos'] }
const CON_NUMERO = ['rollos', 'clientes', 'pedidos', 'partidas', 'piezas', 'rollo_movimientos', 'pagos', 'historial', 'mensajes', 'gastos']

export function aSQL(r) {
  if (r?.version !== 1 || !r.tablas) throw new Error('Ese archivo no es un respaldo de Skullcat Studio')
  const tablas = Object.entries(r.tablas)
  for (const [t] of tablas) if (!/^[a-z_]+$/.test(t)) throw new Error(`Tabla rara: ${t}`)
  const marca = `$r${Math.random().toString(36).slice(2, 10)}$`
  const mete = tablas.filter(([, filas]) => filas.length).map(([t, filas]) => {
    const columnas = [...new Set(filas.flatMap((f) => Object.keys(f)))].filter((c) => !CALCULADAS[t]?.includes(c))
    for (const c of columnas) if (!/^[a-z_0-9]+$/.test(c)) throw new Error(`Columna rara: ${t}.${c}`)
    const c = columnas.join(', ')
    return `insert into public.${t} (${c}) overriding system value select ${c} from jsonb_populate_recordset(null::public.${t}, ${marca}${JSON.stringify(filas)}${marca}::jsonb);`
  })
  return [
    `-- Respaldo del ${r.hecho_en}: ${tablas.map(([t, f]) => `${f.length} ${t}`).join(', ')}`,
    'begin;',
    `do $$ begin if exists (select 1 from public.pedidos) or exists (select 1 from public.clientes) then raise exception 'Este proyecto ya tiene pedidos o clientes. Un respaldo se mete en uno nuevo.'; end if; end $$;`,
    'set local session_replication_role = replica; -- entra tal cual, sin que cada fila dispare avisos ni cuentas',
    ...[...tablas].reverse().map(([t]) => `delete from public.${t};`),
    ...mete,
    // el que sigue se numera después del último
    ...CON_NUMERO.map((t) => `select setval(pg_get_serial_sequence('public.${t}', 'id'), greatest((select max(id) from public.${t}), 1), exists (select 1 from public.${t}));`),
    'commit;',
  ].join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  if (!process.argv[2]) {
    console.error('Uso: node herramientas/restaura.mjs skullcat-respaldo.json > restaura.sql')
    process.exit(2)
  }
  console.log(aSQL(JSON.parse(readFileSync(process.argv[2], 'utf8'))))
}
