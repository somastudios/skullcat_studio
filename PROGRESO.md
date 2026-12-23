# Progreso

La memoria del proyecto. Si una sesión se corta, la siguiente empieza aquí.

## Hecho

- [x] Motor: línea libre, planta desde arriba, cuatro colores, piezas, SK2, STL y 3MF. 330 formas por el laminador
- [x] Escena: la forma vive en la tarjeta de video, luz que cruza el plástico, sombra del gato
- [x] Intro en Blender, horizontal y vertical, con el corte tapado por un parpadeo de luz
- [x] Página: portada, las cinco, la de hoy, taller, pedido, regalo, entre dos, en tu cuarto, el gato de luz
- [x] Seguimiento del pedido, capa por capa
- [x] Panel: hoy, pedidos, impresora, filamento, lámparas, clientes, dinero, el gato, contenido, cobros, ajustes, venta
- [x] Base, permisos y funciones en el Supabase de Skullcat (seis migraciones, cuatro funciones)
- [x] Mercado Pago, transferencia y efectivo. Devoluciones y avisos al celular
- [x] Puente a la impresora, con impresora simulada
- [x] «De los dos lados», para enseñarlo
- [x] Pulido a 320, 390, 768 y 1440, teclado, sin 3D y con menos movimiento

## Falta

- [ ] Publicar el sitio
- [ ] Confirmar el puente con la Centauri 2 de verdad
- [ ] Un pago con la clave de prueba de Mercado Pago del negocio
- [ ] La pieza de prueba impresa, y con ella el tope de cuánto puede colgar una línea

El detalle y quién hace cada cosa: `ENTREGA.md`.

## Cómo trabajar aquí

| Comando | Para qué |
|---|---|
| `npm run dev` | Todo, en `localhost:5173` |
| `npm run pruebas` | Motor, panel, base y servidor. Menos de un minuto |
| `node pruebas/completa.mjs` | El camino completo, con navegador y laminador. Necesita `npm run dev` corriendo |
| `node herramientas/recorre-pagina.mjs capturas 390x844` | Capturas de toda la página a un ancho, y qué se sale o queda chico |
| `node herramientas/recorre-panel.mjs capturas 1440x900` | Lo mismo para el panel |
| `python blender/pelicula.py --toma vertical --final` | Los cuadros de la intro. Luego `bash herramientas/pelicula.sh <carpeta> vertical` |

## Para cambiar la base

1. Una migración nueva en `supabase/migrations/`. Las que ya están aplicadas no se tocan.
2. Sus pruebas en `pruebas/base.sql` y, si cambia lo que se pide desde la página o el panel, en `pruebas/servidor.mjs`.
3. Aplicarla con el conector de Supabase. Las funciones se suben con `supabase functions deploy`, o como están hoy: un archivo que importa la del repositorio clavada a un commit.
