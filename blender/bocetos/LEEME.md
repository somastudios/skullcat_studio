# Bocetos de la apertura nueva

Son borradores. La página todavía no usa nada de aquí.

La idea: la luz siempre está en el mismo punto de la pantalla y el mundo cambia a su alrededor. A veces es el ojo del gato y a veces es el foco de una lámpara de verdad.

| Archivo | Qué hace |
|---|---|
| `letras.py` | Trae las letras del periódico |
| `dibujos.py` | Lo plano: tinta, periódico, radiografía y linóleo |
| `craneos.py` | El mismo cráneo en Blender: `pluma`, `periodico`, `radio`, `lino`, `hilo` o `cable` |
| `linoleo_lampara.py`, `hilo_cerca.py` | Dos de los tres pósters del principio, que nunca habían entrado |
| `frente.py` | La hoja del faro con la lámpara completa y hasta enfrente, y sus rayitas de luz |
| `fotos.py` | Las fotos reales, con el foco puesto donde cae el ojo |
| `borrador.py` | Junta todo en 8 segundos. `--hoja` enseña una de cada toma y `--mide` revisa que no destelle |
| `son.py` | Su sonido |

Todo cae en `blender/datos/bocetos/`, que no se sube. Con `BOCETOS` se cambia de carpeta.

El arranque es el de la primera apertura. Se saca del historial: `git show 6f8a122:public/intro/vertical.mp4 > blender/datos/bocetos/vertical.mp4`

En orden:

```
python letras.py && python dibujos.py && python fotos.py
python craneos.py pluma 1080 1920 36 100      # y los otros cinco
python linoleo_lampara.py 720 1280 64 100 && python hilo_cerca.py 720 1280 64 100
python frente.py 1080 1920 40 100
python borrador.py 0 1 && python son.py
```

## Los destellos

Una ráfaga así puede provocar una crisis a quien tiene epilepsia fotosensible. El límite es que no destelle más de 3 veces por segundo en más de 6.6 % de la pantalla de un teléfono. `--mide` lo revisa: hoy lo más que llega es 4 %. Con «reducir movimiento» esta apertura no debe salir.
