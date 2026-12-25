# Progreso

La memoria del proyecto. Si una sesión se corta, la siguiente empieza aquí.

## Hecho

- [x] Motor: línea libre, planta desde arriba, cuatro colores, piezas, SK2, STL y 3MF. 330 formas por el laminador
- [x] La apertura: el ojo que se cae, la sombra que muerde el cable, los cinco cuartos, el pueblo que se prende y el paso a la página sin corte
- [x] Después de los créditos: la mesa del taller, donde mueves el foco hasta encontrar al gato
- [x] El cuaderno: ocho hojas de papel en Blender con la lámpara al frente, de pie y acostadas, de noche y de día
- [x] El circuito: la luz corre por el cable de hoja en hoja. Color en vivo, apagar la lámpara y que amanezca
- [x] La lámpara en vivo sobre la hoja: la que dibujas y las que suba el estudio
- [x] Página: portada, las cinco, la tuya, taller, pedido, regalo, entre dos, en tu cuarto, el gato de luz
- [x] Seguimiento del pedido, capa por capa
- [x] Panel: hoy, pedidos, impresora, filamento, lámparas, clientes, dinero, el gato, contenido, cobros, ajustes, venta
- [x] Base, permisos y funciones en el Supabase de Skullcat (catorce migraciones, cuatro funciones)
- [x] De dónde llegan, ligas con nombre y letrero con QR
- [x] Respaldo desde el panel y su camino de regreso
- [x] Las letras chicas, la página que no existe, robots y mapa del sitio
- [x] Mercado Pago, transferencia y efectivo. Devoluciones y avisos al celular
- [x] Puente a la impresora: un solo archivo en Windows y una línea en Mac o Linux, sin instalar nada antes. Se actualiza solo
- [x] Imprimir cualquier lámpara en dos clics: de un pedido, del catálogo, de la repisa o pegando la liga que mandaron. Y bajarla lista para la USB, en STL o en 3MF
- [x] El archivo de la impresora, escrito por el motor y comparado contra el laminador de Elegoo
- [x] Hacerla más tuya: grabarle una palabra o un dibujo, escamas, bolitas y espiga, textura por zonas, giro que va y viene y que baile
- [x] Las cinco del estudio, medidas sobre sus fotos: la MOD 05 es triangular y la MOD 04 cuadrada. La apertura se quedó como estaba, a propósito
- [x] «De los dos lados», para enseñarlo
- [x] El sitio, público en GitHub Pages. El panel abre en `/studio`
- [x] El gato en 32 posturas por hoja y la sombra que pasa por la pared
- [x] El gato de luces se prende con lámparas compradas, y al llenarse empieza el segundo. Arranca con las cinco del estudio
- [x] La repisa de la gente, pública o privada, y prenderle la luz a la que te gusta
- [x] Volver a tu pedido: la página se acuerda, y desde otro celular se busca con folio y WhatsApp
- [x] El precio de las que dibuja la gente, en Lámparas y con lo que deja cada tamaño
- [x] El foco siempre cabe y se puede meter, y lo dibujado sale sin temblor
- [x] Moldear la lámpara con el dedo, y ondas
- [x] Pulido a 320, 390, 768 y 1440, teclado, sin 3D y con menos movimiento

## Falta

- [ ] Shopify: la página ya arma el carrito y manda a pagar allá (apagado, `docs/shopify.md`). Falta que el pedido pagado caiga en el panel, probarlo con una tienda de verdad y saber qué plan tiene
- [ ] La apertura acostada, para compu. Hoy ahí sale parada, en medio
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
| `npm run pruebas` | Motor, fluidez, panel, puente, base, respaldo y servidor. 30 segundos, sin navegador |
| `npm run pruebas:navegador` | El escenario, lo que pasa en la calle, sin internet, la página, el teclado, las historias, el modo de verdad y la repisa. Necesita `npm run dev` corriendo y Playwright |
| `npm run pruebas:completa` | De un trazo a un archivo que el laminador abre |
| `npm run pruebas:impresora` | El puente contra una impresora de mentiras |
| `node herramientas/recorre-pagina.mjs capturas 390x844` | Capturas de toda la página a un ancho, y qué se sale o queda chico |
| `node herramientas/recorre-panel.mjs capturas 1440x900` | Lo mismo para el panel |
| `node herramientas/fluidez.mjs` | Trabas y cuadros por segundo en el peor aparato que se puede imitar |
| `node herramientas/graba.mjs recorrido.mp4` | La página en uso, grabada a 60 cuadros por segundo y con su sonido, para mandarla o publicarla. Necesita `npm run preview` y ffmpeg |
| `node blender/exporta.mjs` | Lo que Blender necesita del motor. Va antes de rendir |
| `python blender/rinde.py faro 294 432 16` | Una hoja en chico, para ver antes de rendir: `portada`, `faro`, `globos`, `fondo`, `volcan`, `azotea`, `blanca`, `pueblo` o `caja`. Si es más ancha que alta sale la de compu |
| `python blender/rinde.py faro 1176 1728 26 hojas/alta todo` | La misma en grande, con su día, qué tan lejos está cada cosa y por dónde va el cable |
| `python blender/repisa.py fondo 96` | La repisa: `fondo`, `luz` o `gato`. Después, `python herramientas/empaca.py repisa` |
| `python herramientas/empaca.py fotos --lado alta` | De ahí a `public/cuaderno`. Con `cables` se escribe `src/cuaderno/cables.js` |
| `blender/apertura/LEEME.md` | Cómo se rinde la apertura, en orden |
| `?a-mano` en la dirección | La escena no se mueve sola: `demo.app.escena.cuadroManual(1/60, 10)` avanza diez cuadros |

## Para cambiar la base

1. Una migración nueva en `supabase/migrations/`. Las que ya están aplicadas no se tocan.
2. Sus pruebas en `pruebas/base.sql` y, si cambia lo que se pide desde la página o el panel, en `pruebas/servidor.mjs`.
3. Aplicarla con el conector de Supabase. Las funciones se suben con `supabase functions deploy`, o como están hoy: un archivo que importa la del repositorio clavada a un commit.
