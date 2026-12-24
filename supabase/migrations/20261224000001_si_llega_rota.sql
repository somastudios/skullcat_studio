-- Lo que contesta la página si algo llega dañado, igual que en las letras chicas. Si el estudio ya lo cambió, se queda como lo dejó.
update public.ajustes set valor = jsonb_set(valor, '{dudas}', (
  select jsonb_agg(case d ->> 'r'
    when 'Mándanos una foto y lo arreglamos con la paquetería.' then jsonb_set(d, '{r}', to_jsonb('Te hacemos otra o te regresamos tu dinero, tú escoges. Mándanos una foto en cuanto la abras.'::text))
    else d end order by i)
  from jsonb_array_elements(valor -> 'dudas') with ordinality as t(d, i)))
where clave = 'textos' and jsonb_typeof(valor -> 'dudas') = 'array' and jsonb_array_length(valor -> 'dudas') > 0;
-- El blanco prendido se leía amarillo. Los mismos valores que motor/lampara.js
update public.colores set luz = '#fbe0b0', orilla = '#ab7c49' where id = 'blanco' and luz = '#f6cf8c' and orilla = '#a06a2e';
