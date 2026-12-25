# Skullcat Studio

Sitio, panel y motor de lámparas de Skullcat Studio. Si vas a seguir el trabajo, lee `PROGRESO.md` y `DECISIONES.md`.

| Carpeta | Qué es |
|---|---|
| `motor/` | La lámpara: forma, trazo, código, plan de impresión y archivos. Sin librerías y sin tocar la página: corre igual en el navegador, en Node y en el servidor |
| `src/cuaderno/` | Las hojas de papel: fotos rendidas en Blender con tres luces, a las que aquí se les pone color. De una a otra la luz corre por el cable |
| `src/escena/` | La lámpara en vivo: la que dibujas y las que suba el estudio |
| `index.html`, `src/pagina/` | El sitio público |
| `sigue/`, `l/`, `letras/` | El pedido de cada quien, la lámpara que te mandan y las letras chicas |
| `studio/`, `panel/`, `src/panel/` | El panel del estudio, en React. Las dos direcciones abren lo mismo |
| `presenta/` | La página y el panel lado a lado, para enseñarlo |
| `src/comun/` | Lo que comparten: datos, ligas y reglas. `datos/local.js` es el negocio de ejemplo, `nube*.js` el de verdad |
| `supabase/` | Migraciones y funciones del servidor |
| `puente/` | El programa que habla con la impresora |
| `blender/` | Las hojas del cuaderno (`rinde.py`) y la apertura (`apertura/`). De ahí sale `public/cuaderno/` |
| `pruebas/`, `herramientas/` | Cómo se comprueba |

## Siempre

- Nunca nombres de personas del negocio, en ningún lado. Habla un equipo, en plural.
- Español en textos, nombres y comentarios.
- Dinero en centavos enteros. Fechas con zona, hora de Ciudad de México.
- Cada regla vive en un solo lugar, el más bajo que no se pueda saltar: la base antes que el servidor, el servidor antes que la página.
- No digas que algo funciona sin haberlo corrido hoy.
- Terminado incluye 320, 390, 768 y 1440 px, teclado, «reducir movimiento» y sin WebGL.
- Una migración aplicada no se toca: se escribe otra.
- `npm run pruebas` antes de cada commit. Son 30 segundos.
