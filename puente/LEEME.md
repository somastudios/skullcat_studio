# El puente

Un programa chico que vive en la computadora del estudio. Le pregunta al panel qué sigue, lo lamina, se lo manda a la impresora y va contando las capas. No abre ninguna puerta hacia el estudio: siempre es él quien pregunta.

**Nunca empieza solo.** Cada impresión sale de alguien que apretó el botón y dijo que la cama está limpia. Si pasan 30 minutos sin que el puente la tome, esa orden ya no cuenta.

## Ponerlo la primera vez

1. Instala [Node.js](https://nodejs.org), la versión recomendada, y [ElegooSlicer](https://www.elegoo.com/pages/download).
2. Baja este proyecto como zip desde GitHub y descomprímelo.
3. En la pantalla de la impresora: Ajustes, Red, prende «Solo LAN». Apunta la IP y el código de acceso que salen ahí. Ojo: con «Solo LAN» la app Matrix puede dejar de verla.
4. En la carpeta `puente`, copia `config.ejemplo.json`, ponle de nombre `config.json` y llénalo:
   - `clave`: la que te da el panel en Ajustes, Impresora, «Conectar una». Sale una sola vez.
   - `ip` y `codigo`: los de la impresora.
   - `perfiles`: abre ElegooSlicer, escoge tu Centauri 2, el proceso de 0.20 mm y tu filamento, y exporta los tres (Archivo, Exportar, Exportar configuración). Pon aquí dónde quedaron.
5. Abre una terminal en la carpeta del proyecto y revisa que todo conteste:

   ```
   node puente/puente.mjs --revisa
   ```

6. Déjalo abierto:

   ```
   node puente/puente.mjs
   ```

## Si algo falla

| Dice | Qué hacer |
|---|---|
| La impresora no abre su puerta local | Prende «Solo LAN» en su pantalla |
| El código de acceso no es | Cópialo otra vez de la pantalla, cambia si reinicias la red |
| La impresora no nos registró | Cierra ElegooSlicer u otra app conectada, acepta pocas a la vez |
| Ese puente no está dado de alta | Se conectó otra computadora después. Pide otra clave en el panel |
| La computadora del estudio no contesta (en el panel) | El puente está cerrado o no hay internet |

Si se va la luz o se cierra a media pieza, al abrirlo retoma la que estaba. Si se va el internet, la impresora sigue y el panel se entera cuando regresa.

## Sin puente

El panel sirve igual: en cada pedido, «Descargar para imprimir» trae los STL, el 3MF y la hoja de taller. Los metes tú al laminador y en el panel marcas cuándo empezó y cuándo salió.

## Qué está probado y qué no

`node pruebas/puente.mjs` corre todo el camino con un laminador de verdad y una impresora de mentiras que habla el mismo protocolo: sube archivos por pedazos, usa los colores del CANVAS, aguanta que se caiga el internet, retoma después de un apagón y avisa cuando la máquina marca una falla.

El protocolo está documentado para la Centauri Carbon 2. **En la Centauri 2 falta comprobarlo con la máquina enfrente**: para eso es `--revisa`. Si contesta con su estado y sus rollos, lo demás funciona igual.

Para verlo sin impresora: `node puente/simulada.mjs` en una terminal, y en `config.json` pon ip `127.0.0.1`, código `123456` y agrega `"puerto": 1883, "web": 8089` dentro de `impresora`.
