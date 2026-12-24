-- Textos que suenan a persona. Si el estudio ya le cambió algo a uno, ese se queda como lo dejó.
update public.modelos set dice = 'Delgada, con los pliegues torcidos.' where id = 'mod-01' and dice = 'Silueta alargada, con pliegues que le dan la vuelta.';
update public.modelos set dice = 'Redonda y de gajos. Avienta rayas de luz a la mesa.' where id = 'mod-02' and dice = 'Pantalla redonda, con los gajos a la vista.';
update public.modelos set dice = 'Puras ondas y patas flacas.' where id = 'mod-03' and dice = 'Ondas por todos lados y tres patas.';
update public.modelos set dice = 'De cintura angosta y toda torcida.' where id = 'mod-04' and dice = 'Cintura curva, gira un poco conforme sube.';
update public.modelos set dice = 'Tres anillos encimados. Es la más alta.' where id = 'mod-05' and dice = 'Tres anillos apilados, prendida parece atardecer.';
update public.ajustes set valor = jsonb_set(valor, '{dudas}', (
  select jsonb_agg(case d ->> 'r'
    when 'A todo México. Desde $1,000 el envío es gratis.' then jsonb_set(d, '{r}', to_jsonb('Sí, a todo México. De $1,000 para arriba el envío va gratis.'::text))
    when 'Sí, mientras no haya salido. Escríbenos lo antes posible.' then jsonb_set(d, '{r}', to_jsonb('Sí, mientras no te la hayamos mandado. Entre más pronto nos escribas, mejor.'::text))
    when 'Avísanos y te ayudamos a resolverlo con la paquetería.' then jsonb_set(d, '{r}', to_jsonb('Mándanos una foto y lo arreglamos con la paquetería.'::text))
    else d end order by i)
  from jsonb_array_elements(valor -> 'dudas') with ordinality as t(d, i)
)) where clave = 'textos' and jsonb_typeof(valor -> 'dudas') = 'array' and jsonb_array_length(valor -> 'dudas') > 0;
