-- Dónde viven los archivos y qué avisa en vivo. Se salta sola donde no hay almacén (el laboratorio de pruebas).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
      ('comprobantes', 'comprobantes', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
      ('modelos', 'modelos', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'model/gltf-binary', 'application/octet-stream']),
      ('taller', 'taller', false, 104857600, null)
    on conflict (id) do nothing;
    execute 'create policy "el equipo ve archivos" on storage.objects for select to authenticated using (bucket_id in (''comprobantes'', ''modelos'', ''taller'') and (select privado.es_equipo()))';
    execute 'create policy "el equipo sube archivos" on storage.objects for insert to authenticated with check (bucket_id in (''modelos'', ''taller'') and (select privado.es_equipo()))';
    execute 'create policy "el equipo cambia archivos" on storage.objects for update to authenticated using (bucket_id in (''modelos'', ''taller'') and (select privado.es_equipo()))';
    execute 'create policy "el equipo borra archivos" on storage.objects for delete to authenticated using (bucket_id in (''modelos'', ''taller'') and (select privado.es_equipo()))';
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pedidos, public.piezas, public.pagos, public.disenos, public.ordenes;
  end if;
end $$;
