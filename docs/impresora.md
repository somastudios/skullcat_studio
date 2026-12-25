# La impresora: Elegoo Centauri 2 Combo

Investigado el 22 de diciembre de 2026. Confirma en el equipo real lo que dice «sin confirmar».

| Dato | Valor | Qué cambia para nosotros |
|---|---|---|
| Cama | 256 × 256 × 256 mm | Lámparas de hasta 24 cm de ancho por pieza, dejando 8 mm libres por lado |
| Boquilla | 0.4 mm, hasta 350 °C | Línea de 0.42 a 0.6 mm |
| Capa | 0.1 a 0.4 mm | Capa fina donde cuelga, normal en lo demás |
| Velocidad | 500 mm/s de tope, 250 recomendada | El tiempo se calcula con la de verdad, no con la del anuncio |
| Colores | 4 a la vez, con CANVAS | Lámparas de varios colores y cola sin cambiar rollos a mano |
| Estructura | Abierta, sin gabinete | PLA, PETG y TPU sí. ABS, ASA, nailon y policarbonato, no |
| Cámara | Las reseñas dicen que no trae; la página de Elegoo menciona una | Trátala como opcional |
| Red | WiFi y USB | Se puede mandar por la red local |
| Laminador | ElegooSlicer, basado en OrcaSlicer, con perfil listo | El puente toma de ahí los perfiles oficiales y los usa solo |

## Cuánto aguanta sin soportes

Cálculo con `atan(0.5 × ancho de línea ÷ capa)`. Es teoría: la pieza de prueba manda.

| Línea | Capa 0.2 | Capa 0.12 | Capa 0.1 |
|---|---|---|---|
| 0.45 mm | 48° | 62° | 66° |
| 0.6 mm | 56° | 68° | 72° |

Sus MOD 02, 03 y 05 se inclinan de 58° a 59° y ya les salen, así que cuadra.

## Varios colores

- Cambiar de color por **altura** cuesta poco: un cambio por franja. Cambiarlo dentro de la misma capa cuesta un cambio por capa, en tiempo y en plástico tirado. Ofrece franjas y degradados por pasos, con un tope de cambios que se ajusta en el CRM.
- La luz mezcla: dos franjas delgadas de colores vecinos, prendidas, se ven como un tercero. Pruébalo en el render antes de prometerlo.
- El tiempo y el desperdicio de cada cambio se miden en la máquina; mientras, son un dato de ejemplo editable.

## Material

Una lámpara pasa horas prendida. El PLA se ablanda cerca de los 60 °C; el PETG aguanta más y deja pasar bien la luz. Recomienda PETG, siempre foco LED, y deja la prueba de cuatro horas prendida como paso obligatorio.

## Cómo se le manda un trabajo

Es el protocolo del programa oficial de Elegoo, [`elegoo-link`](https://github.com/ELEGOO-3D/elegoo-link) (versión 1.3.6, licencia Apache 2.0), leído el 25 de diciembre de 2026. Ahí la Centauri 2 es del mismo tipo que la Carbon 2 (`ELEGOO_FDM_CC2`). Con la máquina enfrente todavía no se ha probado: el puente lo comprueba al conectarse y, si no responde así, cae al plan B.

- **Conexión:** la impresora trae su propio servidor MQTT 3.1.1 en el puerto 1883. Usuario `elegoo`, contraseña el código de acceso que sale en su pantalla de red. Hay que activar el modo de red local.
- **Encontrarla:** se avisa por UDP a toda la red, puerto 52700, con `{"id":0,"method":7000}`. Contesta con su nombre, su modelo, su serie, si pide código y si está en «Solo LAN».
- **Desde el navegador no se puede:** no abre WebSocket. Por eso existe el puente, que sí puede correr en la computadora del estudio.
- **Temas:** registrarse en `elegoo/<serie>/api_register`; escuchar `elegoo/<serie>/<id>/register_response`, `elegoo/<serie>/api_status` y `elegoo/<serie>/<cliente>/api_response`; pedir en `elegoo/<serie>/<cliente>/api_request`. El cliente es `1_PC_` más cuatro dígitos.
- **Latido:** `{"type":"PING"}` cada 10 s. Si se cae la conexión hay que registrarse de nuevo. Acepta pocos clientes a la vez: usa uno solo.
- **Subir el archivo:** `PUT http://<ip>/upload` en pedazos de 1 MB, con `Content-Range: bytes <desde>-<hasta>/<total>`, `X-File-Name`, `X-File-MD5` y `X-Token`.
- **Imprimir:** método `1020`, con `storage_media: "local"`, `filename` y `config` (`printer_check: true`, `print_layout: "A"`, `slot_map`). `slot_map` lleva `t`, `canvas_id` y `tray_id` por color; va vacío si es de uno solo.
- **Otros métodos:** `1001` datos del equipo, `1002` estado, `1021` pausa, `1022` detener (no tiene regreso), `2005` qué rollos trae el CANVAS. Reanudar no funciona por la red: se hace en la pantalla.
- **El CANVAS dice** marca, tipo y color de cada rollo, pero **no cuánto queda**. El inventario se lleva restando gramos y con un botón para corregirlo.

**Plan B:** el panel entrega el archivo listo para la USB, y también el STL y el 3MF para abrirlos en ElegooSlicer.

**Escribir el archivo:** lo hacemos nosotros, en `motor/gcode.js`, sin laminador. El arranque, el final y el cambio de rollo son los oficiales de Elegoo (perfil de la Centauri 2 del 16 de enero de 2026). Contra su laminador, la MOD 02 da 35.23 m de filamento y el suyo 35.31, por el mismo camino. La de dos colores va en una sola pared y cambia de rollo a media vuelta, por atrás: tarda 3 h 44 min en lugar de casi 8.

**Laminar**, solo las que van en varias piezas: ElegooSlicer acepta `--load-settings`, `--load-filaments`, `--slice` y `--export-3mf`, igual que OrcaSlicer. `puente/perfiles.mjs` toma estos tres de su carpeta de instalación y los junta en un archivo cada uno:

| Qué | Perfil oficial | Lo que se le cambia |
|---|---|---|
| Máquina | Elegoo Centauri 2 0.4 nozzle | Nada |
| Proceso | 0.20mm Standard @Elegoo C2 0.4 nozzle | Para la pantalla: seis capas de piso y luego florero, línea de 0.8 mm y 55 mm/s. La base va con el normal |
| Filamento | Elegoo PETG Translucent @EC2 | Su color, uno por rollo |

Comprobado con la versión 01.05.03.05 de esos perfiles y el laminador de verdad: las cinco lámparas y sus bases salen sin errores. La pantalla de la MOD 02 pesa 106.9 g y tarda 209 minutos, y el panel dice 107 y 209. Falta imprimir una de verdad.

**Dos colores:** el cambio de rollo se mete por altura con `--load-custom-gcodes`. Cada color va en su propio archivo de filamento; si los dos fueran iguales, el laminador imprime nomás la mitad.

**Seguridad:** al ser abierta, con partes calientes y a la vista, nunca arranca sin que alguien confirme en ese momento que la cama está limpia y que hay una persona ahí. El código de acceso se queda en la computadora del estudio y no sube a ningún lado. Revisa si activar el modo local apaga la app Matrix y avísalo en pantalla antes de hacerlo.

## Fuentes

- https://printer-hub.com/printers/elegoo-centauri-2
- https://simplyprint.io/compatibility/elegoo-centauri-2-combo
- https://www.elegoo.com/products/centauri-2-combo
- https://github.com/ChestnutLabs/printer-protocol-orchard/blob/main/protocols/elegoo.md
- https://github.com/BeMuCa/OrcaSlicer-mcp
- https://github.com/mfranzon/print3d/pull/18
- El SDK de Elegoo, `elegoo-link`, con licencia Apache 2.0
