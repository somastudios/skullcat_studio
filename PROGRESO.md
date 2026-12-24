# Progreso

La memoria del proyecto. Si una sesión se corta, la siguiente empieza aquí.

## Hecho

- [x] Motor: línea libre, planta desde arriba, cuatro colores, piezas, SK2, STL y 3MF. 330 formas por el laminador
- [x] El cuaderno: ocho hojas de papel en Blender, de pie y acostadas, con sus cambios, sus ciclos de reposo y la apertura
- [x] Su reproductor: color en vivo, apagar la lámpara y que amanezca, y tres respaldos (tira, foto, sin tarjeta de video)
- [x] La lámpara en vivo sobre la hoja: la que dibujas y las que suba el estudio
- [x] Página: portada, las cinco, la tuya, taller, pedido, regalo, entre dos, en tu cuarto, el gato de luz
- [x] Seguimiento del pedido, capa por capa
- [x] Panel: hoy, pedidos, impresora, filamento, lámparas, clientes, dinero, el gato, contenido, cobros, ajustes, venta
- [x] Base, permisos y funciones en el Supabase de Skullcat (nueve migraciones, cuatro funciones)
- [x] De dónde llegan, ligas con nombre y letrero con QR
- [x] Respaldo desde el panel y su camino de regreso
- [x] Las letras chicas, la página que no existe, robots y mapa del sitio
- [x] Mercado Pago, transferencia y efectivo. Devoluciones y avisos al celular
- [x] Puente a la impresora: se baja del panel, se abre con doble clic y usa los perfiles oficiales de la Centauri 2
- [x] «De los dos lados», para enseñarlo
- [x] Pulido a 320, 390, 768 y 1440, teclado, sin 3D y con menos movimiento

## Falta

- [ ] Publicar el sitio
- [ ] Confirmar el puente con la Centauri 2 de verdad
- [ ] Un pago con la clave de prueba de Mercado Pago del negocio
- [ ] Que el estudio escriba qué trae cada lámpara: material, foco y cable. La página lo dice en cuanto esté
- [ ] La pieza de prueba impresa, y con ella el tope de cuánto puede colgar una línea
- [ ] Que alguien que sepa de leyes lea `letras/`
- [ ] Escoger el plan de Supabase: el gratis se pausa y no hace copias

El detalle y quién hace cada cosa: `ENTREGA.md`.

## Cómo trabajar aquí

| Comando | Para qué |
|---|---|
| `npm run dev` | Todo, en `localhost:5173` |
| `npm run pruebas` | Motor, fluidez, panel, puente, base, respaldo y servidor. 20 segundos, sin navegador |
| `npm run pruebas:navegador` | El escenario, lo que pasa en la calle, sin internet, la página, el teclado, las historias y el modo de verdad. Necesita `npm run dev` corriendo y Playwright |
| `npm run pruebas:completa` | De un trazo a un archivo que el laminador abre |
| `npm run pruebas:impresora` | El puente contra una impresora de mentiras |
| `node herramientas/recorre-pagina.mjs capturas 390x844` | Capturas de toda la página a un ancho, y qué se sale o queda chico |
| `node herramientas/recorre-panel.mjs capturas 1440x900` | Lo mismo para el panel |
| `node herramientas/fluidez.mjs` | Trabas y cuadros por segundo en el peor aparato que se puede imitar |
| `node blender/exporta.mjs` | Lo que Blender necesita del motor. Va antes de rendir |
| `python blender/rinde_cuaderno.py paso portada faro --prueba 0,30,60,90 --pasada 45` | Cuatro cuadros chicos de un cambio de hoja, para ver antes de rendir. Con `--ancha`, los de compu |
| `python blender/rinde_cuaderno.py paso portada faro` | El cambio completo. También `quieta`, `fondo`, `pueblo`, `pata`, `dia`, `dia-quieta` y `apertura`. Con `--lampara` o `--pedazo`, una segunda pasada de un solo pedazo que se monta al empacar. Si se corta, sigue donde iba |
| `python herramientas/parpadeo.py blender/cuadros/alta/portada-faro` | Antes de empacar: dice si a algún cuadro se le borró un dibujo que sus vecinos sí traen |
| `python herramientas/empaca.py pasos --lado alta` | De los cuadros a `public/cuaderno`. También `quietas`, `pueblo`, `patas`, `dias` y `apertura` |
| `?a-mano` en la dirección | La escena no se mueve sola: `demo.app.escena.cuadroManual(1/60, 10)` avanza diez cuadros |

## Para cambiar la base

1. Una migración nueva en `supabase/migrations/`. Las que ya están aplicadas no se tocan.
2. Sus pruebas en `pruebas/base.sql` y, si cambia lo que se pide desde la página o el panel, en `pruebas/servidor.mjs`.
3. Aplicarla con el conector de Supabase. Las funciones se suben con `supabase functions deploy`, o como están hoy: un archivo que importa la del repositorio clavada a un commit.
