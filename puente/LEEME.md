# El puente

Un programa chico que vive en la computadora del estudio. Le pregunta al panel qué sigue, lo lamina, se lo manda a la impresora y va contando las capas. No abre ninguna puerta hacia el estudio: siempre es él quien pregunta.

**Nunca empieza solo.** Cada impresión sale de alguien que apretó el botón y dijo que la cama está limpia. Si pasan 30 minutos sin que el puente la tome, esa orden ya no cuenta.

## Ponerlo la primera vez

1. Instala [Node.js](https://nodejs.org), la versión recomendada, y [ElegooSlicer](https://www.elegoo.com/pages/download).
2. En el panel, Impresora, «Conectar la impresora»: baja un zip. Descomprímelo donde se vaya a quedar.
3. Doble clic en `Abrir en Windows` o en `Abrir en Mac`. Se abre una página que busca la impresora sola y pide el código de acceso, que está en la pantalla de la impresora: Ajustes, Red, «Solo LAN».

Ya. La clave del panel viene adentro del zip y los perfiles oficiales de la Centauri 2 los toma de ElegooSlicer. En esa misma página se escoge si se abre al prender la computadora.

El zip trae la clave de tu estudio: no se lo mandes a nadie. Si se pierde, baja otro y el anterior deja de servir.

Con «Solo LAN» la app Matrix puede dejar de ver la impresora.

## Si algo falla

| Dice | Qué hacer |
|---|---|
| La impresora no abre su puerta local | Prende «Solo LAN» en su pantalla |
| El código de acceso no es | Cópialo otra vez de la pantalla, cambia si reinicias la red |
| La impresora no nos registró | Cierra ElegooSlicer u otra app conectada, acepta pocas a la vez |
| Ese puente no está dado de alta | Se conectó otra computadora después. Baja otro zip en el panel |
| La computadora del estudio no contesta (en el panel) | El puente está cerrado o no hay internet |

Si se va la luz o se cierra a media pieza, al abrirlo retoma la que estaba. Si se va el internet, la impresora sigue y el panel se entera cuando regresa.

## Sin puente

El panel sirve igual: en cada pedido, «Descargar para imprimir» trae los STL, el 3MF y la hoja de taller. Los metes tú al laminador y en el panel marcas cuándo empezó y cuándo salió.

## Los archivos

| Archivo | Qué hace |
|---|---|
| `abre.mjs` | La página que ayuda a conectarla. Vive en esta computadora y nadie más la ve |
| `busca.mjs` | Encuentra la impresora en la red del estudio |
| `perfiles.mjs` | Toma los perfiles oficiales de ElegooSlicer y les pone lo de una lámpara: florero, línea de 0.8 mm y velocidad de PETG |
| `laminador.mjs` | Lamina, y si la lámpara lleva dos colores mete el cambio de rollo a la altura que toca |
| `elegoo.mjs` | Habla con la impresora |
| `puente.mjs` | Junta todo y le cuenta al panel |

## Qué está probado y qué no

| Prueba | Qué revisa |
|---|---|
| `node pruebas/puente.mjs` | El camino completo con una impresora de mentiras que habla el mismo protocolo: sube por pedazos, usa los rollos del CANVAS, aguanta sin internet, retoma tras un apagón y avisa las fallas |
| `node pruebas/puente-facil.mjs` | Bajar, abrir, buscarla y conectarse |
| `node pruebas/centauri.mjs` | Las lámparas laminadas con los perfiles oficiales de la Centauri 2: pesan y tardan lo que dice el panel, caben y cambian de rollo a la altura correcta |

El protocolo está documentado para la Centauri Carbon 2. **En la Centauri 2 falta comprobarlo con la máquina enfrente.** La página lo dice en un minuto: si contesta con su estado y sus rollos, lo demás funciona igual.

Para verlo sin impresora: `node puente/simulada.mjs` en una terminal, y en `config.json` pon ip `127.0.0.1`, código `123456` y agrega `"puerto": 1883, "web": 8089` dentro de `impresora`.
