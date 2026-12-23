# Progreso

La memoria del proyecto. Si una sesión se corta, la siguiente empieza aquí.

## Hecho

- [x] Motor: línea libre, planta desde arriba, cuatro colores, piezas, SK2, STL y 3MF. 330 formas por el laminador
- [x] Escena: la forma vive en la tarjeta de video, luz que cruza el plástico, sombra del gato
- [x] Apertura en Blender, horizontal y vertical: el letrero del gato, cinco tomas y una fila que escribe SKULLCAT. Termina en el primer cuadro de la página
- [x] Escenario fijo: los textos no se mueven ni tapan lámparas. El número va pintado en la pared
- [x] Fluidez: resolución que se ajusta sola, formas y materiales listos antes de usarse, versión ligera sin tarjeta de video
- [x] Página: portada, las cinco, la de hoy, taller, pedido, regalo, entre dos, en tu cuarto, el gato de luz
- [x] Seguimiento del pedido, capa por capa
- [x] Panel: hoy, pedidos, impresora, filamento, lámparas, clientes, dinero, el gato, contenido, cobros, ajustes, venta
- [x] Base, permisos y funciones en el Supabase de Skullcat (siete migraciones, cuatro funciones)
- [x] De dónde llegan, ligas con nombre y letrero con QR
- [x] Respaldo desde el panel y su camino de regreso
- [x] Las letras chicas, la página que no existe, robots y mapa del sitio
- [x] Mercado Pago, transferencia y efectivo. Devoluciones y avisos al celular
- [x] Puente a la impresora, con impresora simulada
- [x] «De los dos lados», para enseñarlo
- [x] Pulido a 320, 390, 768 y 1440, teclado, sin 3D y con menos movimiento

## Falta

- [ ] Publicar el sitio
- [ ] Confirmar el puente con la Centauri 2 de verdad
- [ ] Un pago con la clave de prueba de Mercado Pago del negocio
- [ ] La pieza de prueba impresa, y con ella el tope de cuánto puede colgar una línea
- [ ] Que alguien que sepa de leyes lea `letras/`
- [ ] Escoger el plan de Supabase: el gratis se pausa y no hace copias

El detalle y quién hace cada cosa: `ENTREGA.md`.

## Cómo trabajar aquí

| Comando | Para qué |
|---|---|
| `npm run dev` | Todo, en `localhost:5173` |
| `npm run pruebas` | Motor, fluidez, panel, base, respaldo y servidor. 15 segundos, sin navegador |
| `npm run pruebas:navegador` | El escenario, lo que pasa en la calle, sin internet, la página, el teclado, las historias y el modo de verdad. Necesita `npm run dev` corriendo y Playwright |
| `npm run pruebas:completa` | De un trazo a un archivo que el laminador abre |
| `npm run pruebas:impresora` | El puente contra una impresora de mentiras |
| `node herramientas/recorre-pagina.mjs capturas 390x844` | Capturas de toda la página a un ancho, y qué se sale o queda chico |
| `node herramientas/recorre-panel.mjs capturas 1440x900` | Lo mismo para el panel |
| `node herramientas/fluidez.mjs` | Trabas y cuadros por segundo en el peor aparato que se puede imitar |
| `node blender/exporta.mjs` | Lo que Blender necesita del motor. Va antes de rendir |
| `python blender/pelicula.py --toma vertical --final` | Los cuadros de la apertura, plano por plano. Si se corta, sigue donde iba. Luego `bash herramientas/pelicula.sh <carpeta> vertical` |
| `?a-mano` en la dirección | La escena no se mueve sola: `demo.app.escena.cuadroManual(1/60, 10)` avanza diez cuadros |

## Para cambiar la base

1. Una migración nueva en `supabase/migrations/`. Las que ya están aplicadas no se tocan.
2. Sus pruebas en `pruebas/base.sql` y, si cambia lo que se pide desde la página o el panel, en `pruebas/servidor.mjs`.
3. Aplicarla con el conector de Supabase. Las funciones se suben con `supabase functions deploy`, o como están hoy: un archivo que importa la del repositorio clavada a un commit.
