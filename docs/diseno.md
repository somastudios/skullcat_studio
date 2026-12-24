# Diseño

**Es el cuaderno del estudio, abierto de noche en la mesa del taller.** Cada hoja es un lugar de papel que se arma al voltearla, y la lámpara es su sol. Bajar voltea la hoja: la que era el piso se levanta y se vuelve la pared de la que sigue, y la lámpara anterior la alumbra por detrás.

De ahí sale todo lo demás. El guion, los pósters y lo que se descartó están en `NOTAS.md`.

## Las ocho hojas

| Hoja | Qué hay | Lámpara |
|---|---|---|
| `portada` | El valle, con SKULLCAT calado en papel | MOD 05 |
| `faro` | Un mar de papel, y el gato pescando | MOD 01 |
| `globos` | Globos de cantoya sobre el pueblo | MOD 02 |
| `fondo` | El fondo del agua | MOD 03 |
| `volcan` | El volcán, y el gato asando un bombón | MOD 04 |
| `azotea` | Azoteas, tinacos y ropa tendida | MOD 05 |
| `blanca` | Una hoja en blanco con su foco. Al dibujar, un pueblo se para alrededor de tu lámpara | La tuya |
| `caja` | La caja en que llega, con el sello calado | MOD 05 |

En todas está el mismo gato de cartulina. Su cabeza es el sello del estudio y solo se ve a contraluz.

Las lámparas que el estudio agregue después salen en la hoja del pueblo, con el motor en vivo. No hay que rendir nada.

## La luz

Blender no rinde colores: rinde **tres luces por separado**. La lámpara que se va en rojo, la que llega en verde y la luna en azul, sobre papel gris. En la página cada una toma la rampa de su plástico (`src/cuaderno/tinte.js`), y por eso:

- al cambiar de color cambia el lugar entero, no nomás la lámpara, y el color nuevo sale del foco hacia afuera;
- se puede apagar, y entonces amanece;
- un color que el estudio dé de alta en el panel ya sabe alumbrar.

La misma cuenta está en `blender/revelado.py`. Si se cambia una, se cambian las dos.

### De día

Quien va a comprar quiere saber cómo se ve apagada. Al tocar la lámpara entra el sol por una ventana, camina hasta asentarse, y queda la lámpara del color de su plástico.

Se rinde igual, en gris, pero las tres luces dicen otra cosa: rojo es el sol, verde el cielo, y azul los dos juntos con un plástico que solo existe en ese color. Al restar queda la lámpara sola, con todo y la luz que atraviesa y tiñe su sombra. La página la pinta con la muestra del color, el mismo que sale en el carrete, y `pruebas/calle.mjs` revisa que coincidan.

A la lámpara en vivo le pega el mismo sol. `src/escena/glsl.js` repite la ventana de Blender con sus medidas, así que la sombra del marco le cruza por donde le toca, y la suya se dobla del piso a la pared.

## Color y letra

| Token | Valor | Uso |
|---|---|---|
| `--crema` | `#f8e9ca` | Lo que se lee sobre la mesa |
| `--tinta` | `#2a160b` | Texto y dibujo sobre papel. Café casi negro, nunca negro puro |
| `--sello` | `#bf2630` | El rojo de su tinta: el botón principal, el foco del teclado y las marcas a mano. Nada más |
| `--t1` a `--t4` | Cambian solos | Cuatro tonos de la luz que estás viendo. Tiñen las pestañas, la etiqueta del precio y las notas |

| Familia | Dónde | Por qué |
|---|---|---|
| Stardos Stencil | Títulos, precios, nombres | Es la letra de su tarjeta y de las cajas de taller |
| Alegreya Sans | Todo lo que se lee | Tiene mano de calígrafo y se lee bien en chico |
| Reenie Beanie | Medidas y notas al margen | Lo que el estudio escribiría a lápiz. Nunca para información necesaria |

## La interfaz es del mismo cuaderno

- **Las pestañas** salen de la orilla de arriba de la hoja, cada una con la silueta de su lámpara. Con ellas se brinca a cualquiera.
- **El precio** es una etiqueta y **los colores** son carretes de filamento.
- **La foto de verdad** es una polaroid. Cambia con el color, se abre en grande hasta tapar la hoja y desde ahí también se compra. Si no hay foto en ese color, dice de qué color es la que sale.
- **Un botón rojo por pantalla.** Comprar son dos toques: «La quiero» y «Pedir».
- **Los textos van abajo** y se quedan quietos mientras la hoja se voltea. Ninguno toca la lámpara. Lo cuida `pruebas/escenario.mjs` en ocho pantallas.
- El taller, el pedido y las dudas son hojas punteadas del mismo cuaderno (`--hoja-papel`), alumbradas por la lámpara que estabas viendo.

## Movimiento

- El gesto es **levantar papel**: las hojas, las fichas y el taller se paran desde su orilla de abajo.
- La hoja persigue al dedo con tantita inercia. Si la sueltas a medias, se acaba de voltear hacia donde iba.
- Una lámpara que llega se imprime conforme se abre su hoja. La que se va se despinta. De día, al cambiar de color se vuelve a imprimir de abajo hacia arriba.
- En reposo se mueven cosas chicas: la cola del gato, las olas, la ropa. Con el mouse o inclinando el celular, la hoja se asoma.
- Con «reducir movimiento» no hay apertura ni vueltas: cada hoja aparece puesta.

## Cómo llega al celular

| Qué | Cómo |
|---|---|
| Los cambios de hoja | MP4 en gris, un cuadro por cada grado y medio. El chip de video los lee de corrido, se guardan en la tarjeta y al bajar nomás se escoge cuál enseñar |
| Una hoja quieta | Una foto más fina que el video, con su mapa de qué tan lejos está cada cosa |
| Su día | Veinticuatro cuadros del sol moviéndose y una foto fina. Se bajan cuando ya estás en la hoja, para que amanezca en cuanto la apagas |
| Mientras llega lo bueno | Una tira de doce cuadros chicos en una sola imagen |
| La apertura | A 48 cuadros por segundo si el aparato tiene chip de video, y a 24 si no. Empieza en cuanto llega su principio |
| Sin tarjeta de video | Cada hoja es una foto y se baja como cualquier página. Se diseña y se compra igual |

El camino es `blender/rinde_cuaderno.py`, `herramientas/empaca.py`, `public/cuaderno/` y `src/cuaderno/`.

## Textos

Voz de quien hace las cosas con las manos: corta, literal y sin presumir. Pasan por `soma-copywriting`.

| Bien | Mal |
|---|---|
| «Redonda y de gajos. Avienta rayas de luz a la mesa.» | «Una pieza que transforma ambientes» |
| «Se imprime raro.» | «Nos adaptamos a tu creatividad» |
| «te quedó muy corta, súbele más» | «Error: valor fuera de rango» |

## Las piezas

La base está en `src/estilo/base.css`: `.sello` es el botón principal, `.raya` los demás, `.liga` un enlace suelto, `.hoja` el papel de orilla rota. El panel tiene las suyas en `panel.css`, porque ahí se trabaja con prisa.

## Licencias

Al construir se arma `licencias.txt` con la de cada programa que terminó en el sitio. Las letras son SIL Open Font License y su texto está en `public/fuentes/OFL.txt`. Todo lo del cuaderno se modeló para este proyecto. El diseño del gato es del estudio.
