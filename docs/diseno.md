# Diseño

**Una hoja de papel, una lámpara y una sola luz.** De día la lámpara es un dibujo a tinta que se puede girar. De noche es la de verdad y el papel solo existe donde ella lo alumbra. Todo lo demás se quita.

## Color

| Token | Valor | Uso |
|---|---|---|
| `--papel` | `#e2c78f` | El fondo de día. En pantalla va con la textura `papel.jpg` |
| `--tinta` | `#2a160b` | Texto y dibujo sobre papel. Café casi negro, nunca negro puro |
| `--crema` | `#f8e9ca` | Texto de noche |
| `--sello` | `#bf2630` | El rojo de su tinta. Botón principal, foco del teclado y marcas a mano. Nada más |
| `--sello-hondo` | `#8f1820` | El canto del sello y la letra a mano |

Los colores de las lámparas vienen de `COLORES` en `lampara.js`: `plastico` apagada, `luz` y `orilla` prendida. Se midieron en sus fotos.

## Letra

| Familia | Dónde | Por qué |
|---|---|---|
| Stardos Stencil | Títulos, precios, nombres de modelo | Es la letra de su tarjeta y de las cajas de taller |
| Alegreya Sans | Todo lo que se lee | Tiene mano de calígrafo y se lee bien en chico |
| Reenie Beanie | Medidas y notas al margen | Lo que el estudio escribiría a lápiz sobre el plano. Nunca para información necesaria |

Las tres están en `public/fuentes`, sin pedirle nada a otro servidor.

## Forma

- Nada es recto del todo: los botones tienen esquinas disparejas, como cortados a mano, y las hojas la orilla rota. Los radios disparejos ya están en `.sello` y `.raya`.
- Hay un solo botón rojo por pantalla. Los demás son una raya de tinta.
- El fondo es la textura de papel o la escena. Sin tarjetas flotantes, sin vidrio borroso, sin degradados de colores.
- El sello del gato se usa como sello: girado unos grados, una vez por hoja.

## Movimiento

- **La línea gira y se vuelve cuerpo** es el momento de la página. Dura poco más de 2 segundos y no se interrumpe con nada.
- La tinta tiembla a 8 cuadros por segundo, como animación dibujada. La lámpara de noche se mueve a 60.
- Entre modelos la malla se transforma de abajo hacia arriba, con un anillo al rojo por donde va, como si se volviera a imprimir. El número de la pared se repinta al mismo tiempo. Nunca se cambia una por otra con un desvanecido.
- **Los textos no viajan.** Se apagan y se prenden en su lugar. Los botones, que son los mismos en todas, ni parpadean.
- Al deslizar, la lámpara gira y la cámara se acerca un poco. Con el dedo gira lo que quieras y se frena sola.
- El día y la noche salen del foco como una onda. De noche el papel se quema; de día entra la tinta. Se prende con la cadena de arriba o tocando la lámpara. Suena el apagador.
- Una polilla llega con la luz, da unas vueltas y se posa. Con el dedo cerca, se va.
- Con «reducir movimiento» todo aparece en su estado final.

## El escenario

La portada y las lámparas comparten un cuarto que se queda quieto (`#teatro` en `index.html`). Cada zona tiene dueño y no se la presta a nadie:

| Zona | En celular | En pantalla ancha |
|---|---|---|
| La lámpara | Todo lo que queda entre el menú y la ficha. Se mide sola, en `src/pagina/encuadres.js` | A la derecha del centro |
| El número | En la pared, atrás de la lámpara, a los dos lados | Igual |
| La ficha | Abajo, siempre a la misma altura | A la izquierda, abajo |
| La repisa | Hasta abajo: todas a su tamaño, prendida la que estás viendo | Igual |

`pruebas/escenario.mjs` revisa en ocho pantallas que ningún texto toque una lámpara y que ninguno se mueva al bajar. En la portada de un celular la cámara se acomoda sola en lo que queda libre entre el título y los botones (`enHueco()` en `src/pagina/encuadres.js`).

## Textos

Voz de quien hace las cosas con las manos: corta, literal y sin presumir. Pasan por `soma-copywriting`.

| Bien | Mal |
|---|---|
| «Dibuja una línea, se vuelve lámpara.» | «Ilumina tu espacio con diseño único» |
| «Tres anillos apilados, prendida parece atardecer.» | «Una pieza que transforma ambientes» |
| «hasta ahí aguanta sin caerse» | «Error: valor fuera de rango» |

## Tamaños que ya se revisaron

320, 360, 375, 390, 412, 768, 1024 y 1440 px. La lámpara crece o se achica con lo que dejan libre los textos. Con menos de 520 px de alto se va la descripción.

## Las piezas

La base está en `src/estilo/base.css`: `.sello` es el botón principal, `.raya` los demás, `.liga` un enlace suelto, `.hoja` el papel de orilla rota. El panel tiene las suyas en `panel.css`, porque ahí se trabaja de noche y con prisa.

## Licencias

Al construir se arma `licencias.txt` con la de cada programa que terminó en el sitio. Las letras son SIL Open Font License y su texto está en `public/fuentes/OFL.txt`. La textura del papel y el trazo del sello se hicieron para este proyecto. El diseño del gato es del estudio.
