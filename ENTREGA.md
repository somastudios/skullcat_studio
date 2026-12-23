# Entrega

La página, el panel, la base, los cobros y el puente con la impresora están hechos y probados. La base y las funciones ya viven en el Supabase de Skullcat, vacías y listas para el primer pedido. Falta publicar el sitio y que el estudio ponga sus datos, su clave de cobro y su impresora.

## Verlo en 30 segundos

```bash
npm install
npm run dev
```

| Dirección | Qué es |
|---|---|
| `localhost:5173/presenta/` | La página y el panel lado a lado. **Es la que hay que enseñar**: abre con la película, se pide de un lado y cae del otro. «Verla en grande» la pone a toda pantalla |
| `localhost:5173/?ejemplo` | La página, con datos de ejemplo |
| `localhost:5173/panel/?ejemplo` | El panel, con un negocio inventado |
| `localhost:5173/` y `/panel/` | Lo mismo, contra el Supabase de verdad |

Con `?ejemplo` nada sale del navegador ni se cobra nada. Con `?intro` se vuelve a ver la apertura.

## Lo que se ve

- **La apertura.** Siete segundos y medio hechos en Blender. El gato es un letrero que se prende, la cámara se mete por su ojo y sale por la boca de una lámpara. Pasan los anillos, las patas y la boquilla, y ocho lámparas escriben SKULLCAT al prenderse. La última se queda sola, cambia de forma y se despinta hasta su foco.
- **No hay corte.** Ese foco ya es la página. El dibujo sale de él y se come a la foto.
- **Las letras no se mueven ni tapan nada.** Bajas y la lámpara se vuelve a imprimir en otra, con un anillo al rojo. Su número está pintado en la pared, atrás, y se repinta con ella.
- **El papel se quema.** Cada vez que se prende una lámpara, la noche sale del foco hacia afuera. Se jala la cadena o se toca la lámpara.
- **Una polilla.** Llega con la luz, da unas vueltas, deja su sombra en la pared y se posa.

## Lo que hace y Shopify no

- **Dibujas una línea y se vuelve lámpara.** También con la voz, desde arriba, o entre dos personas sin que ninguna vea la mitad de la otra.
- **La de hoy.** El taller inventa una lámpara cada día y a la medianoche ya es otra. El panel arma su historia para Instagram en video.
- **El gato de luz.** Cada lámpara que alguien publica prende una de las 729 luces que forman el sello.
- **Hoy.** El panel abre con lo que toca, en orden, cada cosa con su botón.
- **La cola que piensa.** Junta los pedidos por color para cambiar menos rollos y dice a qué hora acaba.
- **Capa por capa.** Quien la pidió ve crecer su lámpara mientras se imprime.
- **De dónde llegan.** Una liga con su código para cada café, bazar o volante, con un letrero listo para la papelería. El panel dice cuántos entraron, dibujaron y pidieron desde cada uno.
- **Avisos al celular** cuando cae un pedido pagado, aunque el panel esté cerrado.
- **Una liga rota también vende.** La página que no existe es una lámpara apagada que se prende jalando la cadena.

Y lo que Shopify sí hacía, resuelto: clientes, pedidos, existencias, etiquetas de envío, devoluciones, privacidad, cambios, buscadores, y traerse a los clientes de allá.

## Qué se probó hoy

| Qué | Resultado | Cómo repetirlo |
|---|---|---|
| Todo lo que no necesita navegador | 242 comprobaciones en 15 segundos | `npm run pruebas` |
| Forma | 330 trazos raros: 327 se mueven menos del 2 %, el peor 2.4 %. Todos regresan igual desde su código | `node pruebas/motor.mjs` |
| Impresión | Las 330 pasaron por PrusaSlicer sin error y caben en la cama | `npm run pruebas:laminador -- 30 0 96` |
| Base y permisos | 96 de 96. Sin cuenta no se lee ningún pedido, cliente, visita ni clave | Va en `npm run pruebas` |
| Servidor y cobros | Precio alterado, firma falsa, pago corto, aviso triple, tardío, devolución doble, dos personas por la última pieza | Va en `npm run pruebas` |
| Respaldo | Se bajó, se metió en una base nueva y quedó idéntico, renglón por renglón. El siguiente folio siguió la cuenta | Va en `npm run pruebas` |
| Modo de verdad | Del código de arranque al primer pago con tarjeta, en un navegador, contra una nube de mentiras | `npm run pruebas:navegador` |
| Todo el camino | Se dibuja, se pide, se paga, cae en el panel, se descarga y el laminador lo abre: 38.5 m de filamento | `npm run pruebas:completa` |
| Impresora | Sube, cuenta capas, aguanta sin internet, retoma tras un apagón, detiene | `npm run pruebas:impresora` |
| Accesible | Teclado completo, sin 3D y con «reducir movimiento» | Va en `npm run pruebas:navegador` |
| Sin internet | Se visita una vez, se corta la red y abre completa, con su escena y sus letras. Si se publica algo nuevo y llega a medias, sigue abriendo la de antes | `node pruebas/sin-red.mjs` |
| En la calle | Sin 3D, girar el celular, volver de otra pestaña, detener la página con el dedo, saltarse la apertura con una imagen colgada, puro teclado. Salió de una revisión del código con ojos frescos: 17 de estas comprobaciones fallaban | `node pruebas/calle.mjs` |
| Las letras | En ocho pantallas de 320 a 1440 px, con y sin la barra del navegador y en un celular acostado, ningún texto toca una lámpara: ni las seis, ni la más alta que se puede dibujar, ni un regalo con el mensaje más largo. Y ninguno se mueve al bajar | `node pruebas/escenario.mjs` |
| Velocidad | Imitando un celular de gama media con 4G: lo principal en 0.65 s, sin brincos, 469 KB, 3D listo en 4.1 s | `npx vite build && node herramientas/velocidad.mjs` |
| Fluidez | En el peor aparato que hay, uno sin tarjeta de video: cambiar de lámpara pasó de 3.7 a 12 cuadros por segundo y su peor tirón, de 528 a 120 ms. Cambiar de color, de 3.5 a 20 | `node herramientas/fluidez.mjs 1` |
| La apertura | El último cuadro de Blender y el primero de la página difieren 4.1 de 255 en promedio en compu y 5.1 en celular. Pesa 598 KB en AV1, 853 en HEVC para iPhone y 1.5 MB en H.264, según lo que el aparato lea con su chip | `pulido/3-…jpg` |

Las del navegador necesitan `npm run dev` corriendo y Playwright.

En el Supabase de verdad se comprobó: entrar con el código, guardar y borrar una clave en Vault, un pedido con el precio alterado, subir un comprobante, contar una visita y que nadie lea lo que no debe. Todo se borró, menos un archivo de 28 bytes en la carpeta privada `comprobantes`, que se quita desde el tablero.

Capturas del antes y después en `pulido/`. Las que cuentan este cambio: `8` las letras, `9` el papel que se quema, `10` una lámpara que se vuelve otra, `4` y `12` la apertura cuadro por cuadro, `11` la portada en un iPhone con la barra puesta.

## Qué no se probó

- **La impresora de verdad.** El puente habla el protocolo de la Centauri Carbon 2. En la Centauri 2 hay que confirmarlo con la máquina enfrente: `node puente/puente.mjs --revisa` lo dice en un minuto. Si no contesta, el panel sirve igual descargando los archivos.
- **Un cobro real.** Se probó contra una imitación de Mercado Pago, con la firma revisada por su propia librería. Falta un pago con la clave de prueba del negocio.
- **La función `tienda` ya publicada, después del último cambio.** Es el mismo archivo que pasó las pruebas, pero nadie la ha llamado desde internet. El primer pedido de prueba lo confirma.
- **Los avisos en un teléfono real.** Que vayan bien cifrados se comprobó abriéndolos con otra librería.
- **Safari, el navegador de Instagram y un celular de verdad.** Aquí no hay ni tarjeta de video ni iPhone. El control de fluidez se probó con siete aparatos inventados: hasta en el malo llega a 60 cuadros por segundo bajando la resolución. Falta verlo en uno que se pueda tocar.

## Lo que falta, y quién

**SOMA**

1. Publicar. Unir esta rama a `main` y, en GitHub, Settings, Pages, escoger «GitHub Actions». El flujo ya está escrito: corre las pruebas y publica. Para otro hospedaje: `VITE_SITIO=https://eldominio npm run build` y subir `dist/`.
2. En Supabase, Authentication, apagar «Allow new users to sign up». Quien se registre por su cuenta no ve nada, pero así ni lo intenta.
3. **Decidir el plan de Supabase antes de vender.** Hoy es el gratis: [se pausa si pasa una semana casi sin uso](https://supabase.com/docs/guides/platform/free-project-pausing) y [no hace copias](https://supabase.com/docs/guides/platform/backups). El de paga quita las dos cosas. Mientras, el panel recuerda cada mes bajar el respaldo.
4. Que alguien que sepa de leyes lea `letras/`. Está escrito con lo que el sistema de verdad hace y con lo que pide la ley de datos personales, pero no lo revisó un abogado. La duda más importante: si una lámpara hecha a la medida se puede devolver nomás por cambiar de opinión.
5. Decidir qué pasa con el dominio actual y cuándo se apaga Shopify.

**El estudio**

1. Entrar a `/panel/#arranque` con el código de arranque. Solo sirve una vez y no está en este repositorio.
2. En Ajustes: precios, envío, tiempos, WhatsApp, domicilio y lo que cuesta cada cosa. Mientras sean de ejemplo, la página lo dice.
3. En Clientes, «Traer de Shopify», con el archivo que da Shopify al exportar.
4. En Cobros, su clave de Mercado Pago. Los pasos están en la pantalla. Primero la de prueba, luego pasar a modo real.
5. **Imprimir la pieza de prueba** (Ajustes, Impresora). Nada a la medida se vende antes de eso. Después una lámpara completa, prendida cuatro horas con su foco, y tocarla.
6. Prender los avisos en su celular y conectar la computadora del estudio.

## Si algo se pierde

`node herramientas/restaura.mjs skullcat-respaldo.json > restaura.sql` convierte el respaldo en un archivo para el editor de SQL de un proyecto nuevo, ya con las migraciones aplicadas. Si ese proyecto ya tiene pedidos, no toca nada.

## Lo que se aprendió

- **La regla vive en el lugar más bajo.** «Una pieza a la vez» es un índice de la base, no un botón apagado. Las pruebas intentaron saltársela desde el panel y no pudieron.
- **Una imitación fiel vale más que una promesa.** La impresora de mentiras descubrió que una impresión detenida se contaba como terminada. Con la máquina enfrente, eso habría sido una lámpara entregada a medias.
- **Un respaldo que no se ha regresado no es un respaldo.** Por eso la prueba lo mete en otra base y compara.
- **Primero hay que ver fallar la prueba.** La de «sin internet» pasaba porque el navegador contestaba de su memoria y nunca preguntaba por la versión nueva. Una prueba nueva se corre antes contra lo descompuesto: si ahí no falla, no está probando nada.

## La ideota

**Cinco lámparas prestadas a un café.** Cada una con su letrero: «Dibuja una línea, se vuelve lámpara». El café luce, la gente juega mientras espera, y el gato se llena de luces de Ciudad Guzmán.

Ya se puede probar hoy, y es barato: en Dinero, «Otra liga», el nombre del café, imprimir el letrero. En dos semanas esa misma tarjeta dice cuántos entraron, cuántos dibujaron y cuántos pidieron. Si no salen tres pedidos, se recogen las lámparas y se venden.
