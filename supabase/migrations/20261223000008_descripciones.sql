-- Cómo se describe cada lámpara. Si el estudio ya le cambió el texto a una, esa se queda como la dejó.
update public.modelos set dice = 'Alta, con los pliegues torcidos para un lado.' where id = 'mod-01' and dice = 'Silueta alargada, con pliegues que le dan la vuelta.';
update public.modelos set dice = 'Redonda y de gajos. Avienta rayas de luz a la mesa.' where id = 'mod-02' and dice = 'Pantalla redonda, con los gajos a la vista.';
update public.modelos set dice = 'Puras ondas, parada en tres patas.' where id = 'mod-03' and dice = 'Ondas por todos lados y tres patas.';
update public.modelos set dice = 'De cintura angosta, y va girando conforme sube.' where id = 'mod-04' and dice = 'Cintura curva, gira un poco conforme sube.';
update public.modelos set dice = 'Tres anillos encimados. Es la más alta de las cinco.' where id = 'mod-05' and dice = 'Tres anillos apilados, prendida parece atardecer.';
