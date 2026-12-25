# El motor

`motor/` convierte un trazo en lámpara y la lámpara en archivos para imprimir. No usa librerías ni toca la página: el mismo código corre en el navegador, en las funciones del servidor, en el puente y en las pruebas.

**La regla que manda: se respeta la silueta, no el pulso.** A lo que dibuja un dedo se le quita el temblor, se le vuelven rampa los escalones y se le abre lugar al foco. Lo demás no se toca: 16 de 18 trazos de prueba se mueven menos de 3 %.

## El diseño

```js
{
  linea: [[52, 0, 0], [74, 60, 0], …],  // la silueta en mm, [radio, altura, esquina]. Hasta 96 puntos
  planta: [[x, y], …] | null,           // cómo se ve desde arriba, si no es redonda
  lados: 0, marca: 0.3, giro: 72, pliegue: 0.5,
  textura: 'tejida', densidad: 90, relieve: 1.2,
  colores: ['naranja', 'blanco'], cortes: [0.5], mezcla: false,  // de uno a cuatro, de abajo hacia arriba
  base: 'cilindro',                     // disco, cilindro, patas, bloque, cono
  // y si los lleva: vuelta, baila, seLadea, zona y grabado (abajo)
}
```

## Qué hay

| Archivo | Para qué |
|---|---|
| `lampara.js` | La forma: `sanea`, `silueta`, `superficie`, `medidas`, colores y `TOPES` |
| `trazo.js` | De dónde sale: `desdeLinea`, `desdeArriba`, `desdeVoz`, `inventa` y `sazona` |
| `grabado.js` | Lo que se le graba: las letras, `desdeDedo`, `grabadoDe` y `diceGrabado` |
| `codigo.js` | `codifica` y `descifra`. `SK2` guarda todo con control de errores, `SK1` se sigue leyendo |
| `plan.js` | Cómo se imprime: `planea`, `resuelve`, `precio`, `cuesta` |
| `partida.js` | Lo que le importa al negocio: gramos, minutos, costo y piezas |
| `hoy.js` | `laDe(fecha)`: la lámpara de cada día. Sale de la fecha, no se guarda |
| `gcode.js` | El archivo de la impresora, escrito directo: `directo` dice si se puede y `gcode` lo escribe |
| `archivos.js` | STL, 3MF, zip y hoja de taller |
| `prueba.js` | La pieza que calibra la impresora |

## Lo que le pone cada quien

| Qué | Campo | Dónde vive |
|---|---|---|
| Una palabra o un dibujo en relieve | `grabado: { dice: 'RENA ♥', alto, donde, veces, filas }` o `{ trazos: [[[x, y], …], …], … }` | `grabado.js` |
| Por dónde va la textura | `zona`: toda, abajo, medio, arriba, orillas | `zonaEn` |
| Cómo se reparte el giro | `vuelta`: pareja, vaiven, remolino | `vueltaEn` |
| Que baile | `baila` en mm, y `seLadea` si va toda para un lado | `bailaEn` |

Lo grabado se vuelve trazos, y de los trazos sale un mapa: a cuántos milímetros está cada lugar de la orilla de la letra. Ese mapa lo leen la malla, el archivo de la impresora y el shader, así que lo que se ve es lo que se imprime. Sobresale de 1.4 a 2.6 mm, siempre tantito más que la textura, y alrededor de las letras la textura se alisa para que se lean. Si no cabe, se encoge; ningún trazo mide menos de dos milímetros.

Para agregar un signo o un dibujito: sus trazos en `LETRAS` y su lugar al final de `SIGNOS`. Lo mismo con una textura: al final de `TEXTURAS`, su caso en `piel()` y el mismo en `dibujo_()` de `src/escena/glsl.js`.

En el código, todo esto va al final y solo si la lámpara lo lleva. Las de siempre conservan el suyo letra por letra, y `pruebas/personaliza.mjs` lo cuida.

## Las cinco del estudio

Están en `modelos.js`, medidas sobre sus fotos. `herramientas/parecido.py` recorta cada lámpara de su foto y busca desde dónde se tomó; `pruebas/parecido.mjs` pone la del motor encima y truena si no coinciden. Hoy caen entre 96 y 99 %. Las primeras las hicimos a ojo y cuatro estaban mal: la MOD 05 salía redonda y es triangular, la MOD 04 es una caja cuadrada, la MOD 03 lleva seis lóbulos y no cinco, y los pliegues de la MOD 01 bajan para el otro lado.

Siguen siendo una medida de la foto, no el archivo del estudio. «Imprimir» en el panel usa esta. Para las que se venden, su propio archivo es el bueno.

Si cambia una o sale otra:

1. Su forma en `modelos.js`, y `python herramientas/parecido.py carpeta` para verla encima de su foto.
2. `node blender/exporta.mjs`, y se vuelven a rendir la hoja y el cuarto donde sale (`docs/diseno.md`, `blender/apertura/LEEME.md`).
3. Una migración con su código nuevo. La página toma la forma de la base, no de aquí.

## Cuando algo no se puede imprimir

`planea` lo intenta en este orden y se queda con lo primero que alcanza:

1. Capas más finas donde cuelga, de 0.24 a 0.08 mm.
2. Otro foco, o el foco más arriba en un poste. Tiene que caber con aire alrededor y haber por dónde meterlo: por arriba, por abajo o por donde se unen dos piezas. Si solo le cabe una tira de LED, la cintura se engorda unos milímetros para que entre un foco tubular, de los que venden en cualquier ferretería.
3. Partirla en piezas, cada una en su mejor postura, unidas con un anillo por dentro.
4. Soporte por dentro, donde no se ve.
5. Contrapeso en la base si se ladea.

## Cuánto pesa y cuánto tarda

Las pantallas van en florero: una sola pared de 0.8 mm que sube sin levantar la boquilla, a 55 mm por segundo, sobre un piso de seis capas. Las de varios colores también: el cambio de rollo cae a media vuelta, atrás. Se midió con los archivos de `gcode.js`, que gastan lo mismo que los del laminador de Elegoo y pasan a 0.04 mm de los suyos.

Un laminador no sabe hacer en florero una de varios colores. Para él los STL llevan dos líneas, una por afuera y otra por adentro, siempre a la misma distancia: si una se separa de la otra, rellena cada rendija y tarda el doble. `ALARGA`, en `plan.js`, dice cuánto alarga el camino cada textura. Se midió con los archivos de verdad, no con la fórmula del volumen: antes de eso la MOD 05 decía 196 g y pesa 118.

## Cómo se agarra de la base

El piso de la pantalla y el techo de la base llevan el mismo hoyo (`hoyoDe`): el socket pasa por los dos y su rosca los aprieta. Mide 40 mm. Si el pie es más angosto que un socket, baja a 11 mm, para un niple con tuerca. Cuando la pieza de abajo se imprime de cabeza, el piso va aparte y se pega (`pisoAparte`). La base sale de cabeza, con el techo en la cama.

## Que la textura no quede en el aire

Muchas costillas, muy hondas y con mucho giro se corren tanto de una vuelta a la otra que la línea no tendría en qué apoyarse. `texturaEn` mide eso renglón por renglón y suaviza la textura solo ahí, hasta que la pared se mueva a lo más 1.7 mm por cada milímetro que sube. Con las medidas que propone la página nunca hace falta.

## Los topes

Viven en `TOPES` y se cambian desde el panel, en Ajustes, Impresora: ancho de cama, alto máximo y qué tanto de una línea puede quedar en el aire. Ese último lo dice la pieza de prueba, que se descarga ahí mismo.

| Capa 0.2, línea 0.6 | 45° | 50° | 55° | 60° | 65° |
|---|---|---|---|---|---|
| Qué tanto cuelga | 33 % | 40 % | 48 % | 58 % | 71 % |

Hoy está en 50 %, unos 56°. Las MOD 02, 03 y 05 ya les salen y se inclinan de 58° a 59°, así que hay margen, pero es teoría hasta imprimir la pieza.

## Agregar un color

Desde el panel, en Filamento. El código guarda el número del color, no su nombre: por eso los nuevos van siempre al final y ninguno se borra.

## Comprobarlo

| Comando | Qué revisa |
|---|---|
| `node pruebas/motor.mjs` | 330 trazos raros y 18 como los que hace un dedo: que se parezcan a lo dibujado, que el foco quepa y se pueda meter, códigos, piezas cerradas, precios y la de hoy. 5 segundos |
| `node pruebas/gcode.mjs` | El archivo de la impresora: que no se salga, que no tire de más, que el hoyo quede libre y que arranque como dice Elegoo |
| `node pruebas/laminar.mjs 30 0 96` | 30 lámparas por PrusaSlicer. Cambia el 0 para seguir con otras |
| `node pruebas/centauri.mjs` | Lo que se le manda a la Centauri 2, con los perfiles oficiales de Elegoo: gramos, minutos y cambios de rollo |
| `node herramientas/muestrario.mjs dias.png 1 32 dias` | Las lámparas de los próximos 32 días |
