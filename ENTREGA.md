# Entrega

La página, el panel, la base de datos, los cobros y el puente con la impresora están hechos y probados. La base y las funciones ya viven en el Supabase de Skullcat. Falta publicar el sitio y que el estudio ponga sus datos, su clave de cobro y su impresora.

## Verlo en 30 segundos

```bash
npm install
npm run dev
```

| Dirección | Qué es |
|---|---|
| `localhost:5173/presenta/` | La página y el panel lado a lado. **Es la que hay que enseñar**: se pide de un lado y cae del otro |
| `localhost:5173/?ejemplo` | La página, con datos de ejemplo |
| `localhost:5173/panel/?ejemplo` | El panel, con un negocio inventado |
| `localhost:5173/` y `/panel/` | Lo mismo, contra el Supabase de verdad |

Con `?ejemplo` nada sale del navegador ni se cobra nada. Con `?intro` se vuelve a ver la película.

## Lo que hace y Shopify no

- **Dibujas una línea y se vuelve lámpara.** También con la voz, desde arriba, o entre dos personas.
- **La de hoy.** El taller inventa una lámpara cada día y a la medianoche ya es otra. Es producto nuevo todos los días sin que nadie trabaje de más, y el panel arma su historia para Instagram en video.
- **El gato de luz.** Cada lámpara que alguien publica prende una de las 729 luces que forman el sello.
- **La cola que piensa.** Junta los pedidos por color para cambiar menos rollos y dice a qué hora acaba.
- **Hoy.** El panel abre con lo que toca, en orden, cada cosa con su botón.
- **Capa por capa.** Quien la pidió ve crecer su lámpara mientras se imprime.
- **Avisos al celular** cuando cae un pedido pagado, aunque el panel esté cerrado.
- **Sin mensualidad de tienda.** Solo la comisión de Mercado Pago cuando cobra.

## Qué se probó

| Qué | Resultado | Cómo repetirlo |
|---|---|---|
| Forma | 330 trazos raros: 327 se mueven menos del 2 %, el peor 2.4 %. Todos regresan igual desde su código | `node pruebas/motor.mjs` |
| Impresión | Las 330 pasaron por PrusaSlicer sin error y caben en la cama | `node pruebas/laminar.mjs 30 0 96` |
| Base y permisos | 82 de 82. Sin cuenta no se lee ningún pedido, cliente ni clave | `node herramientas/sql_lab.mjs supabase/migrations --pruebas pruebas/base.sql` |
| Servidor y cobros | Precio alterado, firma falsa, pago corto, aviso triple, tardío, devolución doble, última pieza entre dos | `node --no-warnings pruebas/servidor.mjs` |
| Modo de verdad | Del código de arranque al primer pago con tarjeta, en un navegador | `node --no-warnings pruebas/nube.mjs` |
| Todo el camino | Se dibuja, se pide, se paga, cae en el panel, se descarga y un laminador lo abre | `node pruebas/completa.mjs` |
| Impresora | Sube, cuenta capas, aguanta sin internet, retoma tras un apagón, detiene | `node --no-warnings pruebas/puente.mjs` |
| Accesible | Teclado completo, sin 3D y con «reducir movimiento» | `node pruebas/accesible.mjs` |
| Velocidad | Celular de gama media con 4G: lo principal en 0.6 s, cero brincos, 434 KB, 3D listo en 3 s | `npx vite build && node herramientas/velocidad.mjs` |
| La intro | El último cuadro de Blender y el primero de la página difieren 7.7 de 255 en promedio, y el corte cae en un parpadeo de luz | `pulido/3-…jpg` |

En el Supabase de verdad se comprobó: entrar con el código, guardar y borrar una clave en Vault, un pedido con el precio alterado, subir un comprobante y que nadie lea lo que no debe. Los datos de esas pruebas se borraron, menos un archivo de 28 bytes en la carpeta privada `comprobantes`.

Capturas del antes y después en `pulido/`.

## Qué no se probó

- **La impresora de verdad.** El puente habla el protocolo de la Centauri Carbon 2. En la Centauri 2 hay que confirmarlo con la máquina enfrente: `node puente/puente.mjs --revisa` lo dice en un minuto. Si no contesta, el panel sirve igual descargando los archivos.
- **Un cobro real.** Se probó contra una imitación de Mercado Pago, con la firma revisada por su propia librería. Falta un pago con su clave de prueba.
- **Los avisos en un teléfono real.** El cifrado se comprobó con la librería de Mozilla.
- **Cuadros por segundo en un celular.** Aquí no hay tarjeta de video. La página baja la calidad sola si no alcanza.

## Lo que falta, y quién

**SOMA**

1. Publicar. Unir esta rama a `main` y, en GitHub, Settings, Pages, escoger «GitHub Actions». El flujo ya está escrito, corre las pruebas y publica. Para otro hospedaje: `VITE_SITIO=https://eldominio npm run build` y subir `dist/`.
2. En Supabase, Authentication, apagar «Allow new users to sign up». Quien se registre por su cuenta no puede ver nada, pero así ni lo intenta.
3. Decidir qué pasa con el dominio actual y cuándo se apaga Shopify.

**El estudio**

1. Entrar a `/panel/#arranque` con el código de arranque. Solo sirve una vez y no está en este repositorio.
2. En Ajustes: precios, envío, tiempos, WhatsApp y lo que cuesta cada cosa. Mientras sean de ejemplo, la página lo dice.
3. En Clientes, «Traer de Shopify», con el archivo que da Shopify al exportar.
4. En Cobros, su clave de Mercado Pago. Los pasos están en la pantalla. Primero la de prueba, luego pasar a modo real.
5. **Imprimir la pieza de prueba** (Ajustes, Impresora). Nada a la medida se vende antes de eso. Después una lámpara completa, prendida cuatro horas con su foco, y tocarla.
6. Prender los avisos en su celular y conectar la computadora del estudio.

## Lo que se aprendió

- **La regla vive en el lugar más bajo.** «Una pieza a la vez» es un índice de la base, no un botón apagado. Las pruebas intentaron saltársela desde el panel y no pudieron.
- **Una imitación fiel vale más que una promesa.** La impresora de mentiras descubrió que una impresión detenida se contaba como terminada. Con la máquina enfrente, eso habría sido una lámpara entregada a medias.
- **Lo que se ve en una captura no siempre es lo que pasa.** El video de las historias salía con un aro oscuro que solo apareció al verlo cuadro por cuadro.

## La ideota

**Cinco lámparas prestadas a un café.** Cada una con su QR en la base: «esta la dibujó alguien, dibuja la tuya desde tu mesa». El café luce, la gente juega mientras espera, y el gato se llena de luces de Ciudad Guzmán.

Para probarla barato: un café, cinco lámparas, dos semanas, y contar cuántos pedidos llegan con esa liga. Si no salen tres, se recogen las lámparas y se venden. El código QR ya sale en la etiqueta de cada pedido.
