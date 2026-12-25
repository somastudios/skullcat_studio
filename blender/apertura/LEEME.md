# La apertura

Quince segundos, parados, a 24 cuadros. Todo sale de estos programas: no hay fotos ni sonidos de nadie más.

Se necesita el módulo de Blender (`pip install bpy numpy opencv-python-headless shapely pillow scipy fonttools`), `ffmpeg` y lo que saca `node blender/exporta.mjs`. En cuatro núcleos sin tarjeta de video son unas tres horas, y casi todo se puede cortar y volver a correr.

| Orden | Qué | Sale |
|---|---|---|
| 1 | `python nido.py` | El enredo de filamento, que visto desde el foco es el cráneo |
| 2 | `python toma.py 0-74 720 1280 14 100 final` | El foco rodando por la mesa. Varios pueden correr al mismo tiempo: cada quien aparta su cuadro |
| 3 | `python quietos.py 44 100` | La mesa ya quieta, por capas. De ahí en adelante la sombra se mueve encima y no se rinde nada |
| 4 | `python ojo.py 4-79 720 1280 14 ojo_f` | El cráneo que se prende y el ojo que se cae |
| 5 | `python pases.py ventana 34 900 1600`, y luego `fonda`, `bano`, `discos` y `recamara` | Los cuartos: prendidos, apagados y la pura luz de la pared, que es donde camina la sombra del gato |
| 6 | `python son.py` y `python son_apertura.py` | El sonido. `son_final.py` le agrega el de la portada, para el video que se manda |
| 7 | `for i in 0 1 2 3; do python apertura.py $i 4 & done` | La imagen, en cuatro pedazos |
| 8 | `bash junta.sh` | `public/cuaderno/apertura.mp4` y la versión para mandar |
| 9 | `python destellos.py ../../public/cuaderno/apertura.mp4` | Si parpadea más de lo seguro. Tiene que decir que queda dentro del límite |
| 10 | `python dedo.py 720 1280 14`, y luego `python mesa.py cuadros ../../public/cuaderno/mesa` y `python mesa.py video ../../public/cuaderno/mesa` | La mesa del final de la página, donde el foco se mueve con el dedo |

Para ver algo suelto: `python apertura.py --cuadros 60,140,230` y `python apertura.py --tiempos`, que dice en qué segundo empieza cada cosa. El de los cuartos es el que usa `src/pagina/intro.js`.

Todo lo que se va haciendo cae en `blender/datos/apertura/`, que no se sube. Con `APERTURA` se cambia de carpeta.

- `mueve.py` tiene el movimiento de la mesa: por dónde rueda el foco, la mano que tiembla, y la sombra que voltea y muerde.
- `utileria.py` tiene la cámara. Es la misma de `blender/rinde.py`: si una se mueve, se mueven las dos, o el video deja de empatar con la página.
- `cuartos.py cual ancho alto muestras` rinde un cuarto en chico. `pueblo_noche.py` dibuja el valle que se ve por la ventana.
- Cada cuarto sale en pases que se suman: así la sombra del gato, el titubeo del foco y las luces del pueblo se acomodan después sin rendir otra vez.

## La versión ligera

`public/cuaderno/apertura-ligera.mp4` es la misma a la mitad de ancho, para cuando la señal no da. Se vuelve a hacer cada vez que cambie la grande:

```bash
ffmpeg -i public/cuaderno/apertura.mp4 -vf scale=432:768:flags=lanczos -c:v libx264 -profile:v main -preset veryslow -crf 30 -maxrate 520k -bufsize 900k -g 48 -pix_fmt yuv420p -c:a aac -b:a 48k -ac 1 -movflags +faststart public/cuaderno/apertura-ligera.mp4
```
