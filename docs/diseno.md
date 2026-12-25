# Diseño

**Es el cuaderno del estudio, abierto de noche en la mesa del taller.** Cada hoja es un lugar de papel y la lámpara es su sol. Todas están en el mismo circuito: el gato trae el cable en el hocico, y para ir de una a otra la luz corre por ahí.

El guion, los pósters y lo que se descartó están en `NOTAS.md`.

## La apertura

Dura 15 segundos y es un video. Acaba a oscuras, y a oscuras empieza la página: la chispa que se ve después ya es la lámpara de la portada, en vivo.

| Segundo | Qué pasa |
|---|---|
| 0 | Se prende un ojo. La luz corre por las líneas del cráneo, la cámara se acerca y el ojo es un foco: su filamento está doblado como la pupila del sello. Se afloja y se le cae |
| 3 | El foco rueda por la mesa del taller. Enfrente hay una impresión que salió mal. Cuando se queda quieto, la sombra de esa basura es el gato |
| 6.8 | La sombra voltea, ve la sombra del cable y la muerde. Se va la luz de verdad. Cuando los ojos se acostumbran, la notita que decía «NO TIRAR» dice «miau» |
| 9.5 | La luz regresa a tirones. En cada prendida es otra lámpara en otro cuarto: la fonda, el baño, los discos y la recámara, y una sombra enorme del gato los va cruzando por atrás. La última es una ventana que da al valle: se prende la lámpara, se prende el pueblo cuadra por cuadra, y el gato ya está ahí sentado |
| 15 | Se va la luz, sale una chispa, se prende la portada y dice SKULLCAT STUDIO letra por letra. Eso ya es la página |

- **Suena desde el primer cuadro.** Ningún navegador deja sonar una página que nadie ha tocado, así que la chispa espera el dedo: «Toca la chispa, trae sonido». Si nadie la toca en siete segundos corre sola, callada, y al primer toque suena. Mientras espera, el video ya se va bajando.
- **La luz nunca se mueve de lugar.** En los cuartos y en las hojas la lámpara cae en el mismo punto de la pantalla, porque es la misma cámara. `src/pagina/intro.js` pone esa parte del video justo encima de donde va la foto de la portada, en la pantalla de quien sea.
- **Si algo falla, se va la luz.** Saltarla, que la red no alcance o que el teléfono no quiera correr el video terminan igual que la historia. No hay un camino que acabe en un corte.
- **No hay música.** Todo lo que suena existe: el foco en la madera, un switch viejo por cada letra, los tubos que zumban. Al final el zumbido se vuelve ronroneo. Tuvo unos acordes y sonaban a comercial.
- **El enredo sí da esa sombra.** El filamento está hecho para no salirse nunca de la silueta, vista desde donde se queda el foco. Desde cualquier otro lado es basura (`blender/apertura/nido.py`).

## Las ocho hojas

| Hoja | Qué hay | Cómo trae el cable el gato | Lámpara |
|---|---|---|---|
| `portada` | El valle, con SKULLCAT STUDIO colgado de hilos | Jalándolo | MOD 05 |
| `faro` | Un mar de papel | Lo pescó desde su barquito | MOD 01 |
| `globos` | Globos de cantoya sobre el pueblo | Se iba en uno y no lo quiso soltar | MOD 02 |
| `fondo` | El fondo del agua | De buzo | MOD 03 |
| `volcan` | El volcán | Sentado, viéndola | MOD 04 |
| `azotea` | Azoteas, tinacos y antenas | Por la barda | MOD 05 |
| `blanca` | Una hoja en blanco con su foco. Al dibujar, un pueblo se prende alrededor de tu lámpara | Esperando | La tuya |
| `caja` | La caja en que llega, prendida como farol | Metido en la caja, obvio | MOD 05 |

La lámpara va hasta enfrente y completa. Nada del lugar le puede quedar encima.

Las lámparas que el estudio agregue después salen en la hoja del pueblo, con el motor en vivo. No hay que rendir nada.

## La repisa

Abajo del gato de luces hay una tabla de madera con las lámparas que la gente hizo públicas. Están apagadas, y cada quien le prende la luz a las que le gustan. Las que más han prendido se quedan con un rescoldo aunque tú no las toques, y la tuya siempre está prendida en tu celular. Ahí está el gato, sentado, viéndolas.

- **La pared es una foto y la luz es otra.** `blender/repisa.py` rinde la pared casi a oscuras y, aparte, lo que alumbra una sola lámpara, sin color. La página suma las que estén prendidas, cada una del suyo, y por eso una le pega a la de junto.
- **Prender una es subirle la opacidad.** Cada lámpara son dos dibujos, apagada y prendida, encima de un pedazo de pared. Lo único que se vuelve a pintar es la pared de junto, a media resolución (`src/pagina/vitrina.js`). Con el procesador cuatro veces más lento, correr la tabla cuesta 12 ms por cuadro.
- **Las lámparas las pinta el procesador** (`src/pagina/retrato.js`), con la misma cuenta de luz que lo demás: un foco adentro, una pared que lo deja pasar según qué tan de lado la ves, y el color de las fotos del estudio.
- **Donde va la tuya ya está su luz**, nomás falta la lámpara. Si no hay ninguna, eso y el gato esperando es lo único que se ve.

## Después de los créditos

Hasta abajo, pasando el pie de página, está otra vez la mesa del taller. El foco se mueve con el dedo, y solo desde un lugar la sombra de la impresión que salió mal es el gato. Al encontrarlo muerde el cable y se va la luz. «Prender la luz» vuelve a empezar desde la portada, letra por letra.

Son cincuenta y cinco cuadros, uno por cada lugar del foco (`blender/apertura/dedo.py`), y se bajan hasta que alguien va llegando ahí (`src/pagina/busca.js`).

## La luz

Blender no rinde colores: rinde **tres luces por separado**. Lo que la lámpara le da al papel va en rojo, la lámpara misma en verde y la luna en azul. En la página cada una toma su rampa (`src/cuaderno/tinte.js`), y como la luz se suma, por eso:

- se puede bajar, apagar y prender cualquiera sin otra foto, y sale igual que si se hubiera rendido;
- al cambiar de color cambia el lugar entero, y el color nuevo sale del foco hacia afuera;
- la lámpara se distingue de lo que alumbra: ella lleva el color de su plástico y al papel le llega ese color ya mezclado con el del foco;
- un color que el estudio dé de alta en el panel ya sabe alumbrar.

La misma cuenta está en `blender/revelado.py`. Si se cambia una, se cambian las dos.

### De una hoja a otra

Mientras jalas, la luz se va bajando y se empieza a ir por el cable. Pasando de cierto punto ya te fuiste: corre hasta la orilla, a oscuras una hoja se vuelve la otra, y entra por ese mismo lugar hasta la lámpara que sigue. Los dos cables se salen de la foto por el mismo punto. Tarda 1.3 segundos y si cambias de idea a medio camino, la luz se va a donde dijiste al último.

Con el dedo, un jalón es una hoja, corto o larguísimo. No se usa el scroll del navegador porque cada teléfono lo frena distinto. Con rueda, teclado o barra, sí.

### De día

Quien va a comprar quiere saber cómo se ve apagada. Al tocar la lámpara entra el sol por una ventana y queda la lámpara del color de su plástico.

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
- **Los textos van abajo** y se quedan quietos. Ninguno toca la lámpara. Lo cuida `pruebas/escenario.mjs` en ocho pantallas.
- El taller, el pedido y las dudas son hojas punteadas del mismo cuaderno (`--hoja-papel`), alumbradas por la lámpara que estabas viendo.

## Movimiento

- El gesto es **la luz**: se baja, corre por el cable, titubea y se queda. La apertura, las hojas y los botones que aparecen con ella hablan igual.
- Las letras y los botones los alumbra la lámpara: a oscuras no se leen, y llegan cuando ella se prende.
- Al gato se le puede acariciar en cualquier hoja. Mueve la cola, ronronea, y en Android el celular ronronea en la mano.
- En reposo el foco respira y el gato mueve la cola. Con el mouse o inclinando el celular, la hoja se asoma.
- De día, al cambiar de color la lámpara se vuelve a imprimir de abajo hacia arriba.
- Con «reducir movimiento» no hay apertura ni recorridos: cada hoja aparece prendida.

## Cómo llega al celular

| Qué | Cómo |
|---|---|
| Las hojas | Una foto en gris cada una. Lo que se mueve es una cuenta en la tarjeta de video, así que corre igual en cualquier teléfono |
| Por dónde va el cable | Sale de Blender junto con la foto, en `src/cuaderno/cables.js` |
| Lo que va encima de la foto | `src/cuaderno/camara.js` tiene la cámara de Blender. De ahí salen el papel para dibujar, dónde se toca la lámpara y dónde se para la que va en vivo |
| La apertura | Un video H.264, parado, como los que se graban con un celular. En compu queda en medio |
| Sin tarjeta de video | Cada hoja es una foto y se baja como cualquier página. Se diseña y se compra igual |

El camino es `blender/rinde.py`, `herramientas/empaca.py`, `public/cuaderno/` y `src/cuaderno/`. El de la apertura está en `blender/apertura/LEEME.md`.

El gato se mueve a doce por segundo, como la sombra de la apertura. `blender/anima.py` rinde sus 32 posturas en cada hoja (veinte de estar y doce de jalar el cable) y `herramientas/empaca.py gatos` guarda solo lo que cambia contra la foto: pesa la mitad y lo quieto no tiembla. La sombra que pasa por la pared sale de `blender/apertura/camina.py`. En la página le quita al papel la luz de la lámpara y le deja la de la luna, y se dobla sobre lo que está más cerca.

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
