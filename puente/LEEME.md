# El puente

Un programa chico que vive en la computadora del estudio. Le pregunta al panel qué sigue, escribe el archivo, se lo manda a la impresora y va contando las capas. No abre ninguna puerta hacia el estudio: siempre es él quien pregunta.

**Nunca empieza solo.** Cada impresión sale de alguien que apretó el botón y dijo que la cama está limpia. Si pasan 30 minutos sin que el puente la tome, esa orden ya no cuenta.

## Ponerlo la primera vez

1. En la impresora, prende «Solo LAN»: está en su pantalla, en Ajustes, Red. Ahí mismo sale un código.
2. En la computadora del estudio, abre el panel, Ajustes, Impresora. En Windows bajas un archivo y lo abres. En Mac o Linux copias una línea y la pegas en la Terminal.
3. Se abre una página que ya encontró la impresora. Escribe el código.

Ya. No hay que instalar nada antes: el archivo baja lo que necesita y lo deja en una sola carpeta: `%LOCALAPPDATA%\Skullcat` en Windows y `Library/Application Support/Skullcat` en Mac. Se quita borrándola. Desde entonces se abre sola al prender la computadora, y cuando hay una versión nueva se actualiza cuando la impresora está desocupada.

Windows pregunta si confías en el archivo, porque no viene de una tienda: «Más información» y luego «Ejecutar de todas formas».

El archivo lleva la clave de tu estudio: no se lo mandes a nadie. Si se pierde, baja otro y el anterior deja de servir.

Con «Solo LAN» la app Matrix puede dejar de ver la impresora.

## Quién escribe el archivo de la impresora

Nosotros, en `motor/gcode.js`: una lámpara es una sola línea que sube, y con eso alcanza para escribirle directo. Sale en uno o dos segundos y sin laminador. Solo la que va en varias piezas pasa por ElegooSlicer, y de las que dibuja la gente casi ninguna va así.

## Si algo falla

| Dice | Qué hacer |
|---|---|
| La impresora no abre su puerta local | Prende «Solo LAN» en su pantalla |
| El código de acceso no es | Cópialo otra vez de la pantalla, cambia si reinicias la red |
| La impresora no nos registró | Cierra ElegooSlicer u otra app conectada, acepta pocas a la vez |
| Ese puente no está dado de alta | Se conectó otra computadora después. Baja otro archivo en el panel |
| La computadora del estudio no contesta (en el panel) | Está apagada o no hay internet |

Si se va la luz o se cierra a media pieza, al abrirlo retoma la que estaba. Si se va el internet, la impresora sigue y el panel se entera cuando regresa. Si el módem le da otra dirección a la impresora, la vuelve a encontrar por su número de serie.

## Sin puente

El panel sirve igual. En la hoja de impresión, «Bajarla para la USB» trae el archivo listo para meterlo a la impresora, y «Bajar los archivos» trae también el STL y el 3MF. Luego marcas «Ya la puse yo».

## Los archivos

| Archivo | Qué hace |
|---|---|
| `arranca.mjs` | Lo primero que se instala: baja el programa, lo mantiene abierto y lo actualiza |
| `conecta.sh` | La línea que se pega en Mac y Linux |
| `abre.mjs` | La página que ayuda a conectarla. Vive en esa computadora y nadie más la ve |
| `busca.mjs` | Encuentra la impresora en la red del estudio |
| `elegoo.mjs` | Habla con la impresora |
| `puente.mjs` | Junta todo y le cuenta al panel |
| `perfiles.mjs`, `laminador.mjs` | Para las que van en varias piezas: los perfiles oficiales de ElegooSlicer, con lo de una lámpara |
| `simulada.mjs` | Una impresora de mentiras que habla igual que la de verdad |

## Qué está probado y qué no

| Prueba | Qué revisa |
|---|---|
| `node pruebas/puente.mjs` | El camino completo con una impresora de mentiras que habla el mismo protocolo: sube por pedazos, usa los rollos del CANVAS, imprime la que mandaron por mensaje, aguanta sin internet, retoma tras un apagón y avisa las fallas |
| `node pruebas/puente-facil.mjs` | Instalarlo de verdad, buscarla y conectarse. GitHub la corre también en Windows y en Mac |
| `node pruebas/gcode.mjs` | El archivo que escribimos: su camino, su plástico, su tiempo y sus órdenes de arranque y de final |
| `node pruebas/centauri.mjs` | Ese mismo archivo contra el del laminador de Elegoo, con sus perfiles oficiales |

El protocolo es el del programa oficial de Elegoo, `elegoo-link`: ahí la Centauri 2 es del mismo tipo que la Carbon 2. **Con la máquina enfrente todavía no se ha probado.** La página lo dice en un minuto: si contesta con su estado y sus rollos, lo demás funciona igual. La primera lámpara hay que verla completa.

Para verlo sin impresora: `node puente/simulada.mjs` en una terminal, y en `config.json` pon ip `127.0.0.1`, código `123456` y agrega `"puerto": 1883, "web": 8089` dentro de `impresora`.
