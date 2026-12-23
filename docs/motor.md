# El motor

`demo/js/lampara.js` convierte un objeto chico de números en cuatro cosas: la forma que se ve, el código que viaja en el pedido, el archivo que se imprime y el dibujo de la lámina. No usa librerías ni toca la página.

## El diseño

```js
{
  perfil: [58, 72, 84, …],   // 16 radios en mm, de la base a la boca. Es la línea que dibujó la persona
  alto: 185,                 // mm de la pantalla, sin la base. De 120 a 230
  lados: 6,                  // 0 es redonda, de 3 a 12
  onda: 0.1,                 // qué tanto se marcan los lados, de 0 a 0.31
  giro: 72,                  // grados que gira de abajo arriba, de −180 a 180
  pliegue: 0.57,             // 1 deja redondas la base y la boca
  textura: 'tejida',         // lisa, costilla, gajo, tejida
  densidad: 90,              // cuántas líneas dan la vuelta
  relieve: 1.2,              // mm que sobresalen
  color: 'naranja',
  base: 'cilindro',          // disco, cilindro, patas, bloque, cono
}
```

## Las funciones

| Función | Qué hace |
|---|---|
| `sanea(x)` | Recibe lo que sea y regresa un diseño que sí se puede imprimir. Todo pasa por aquí |
| `desdeLinea(puntos, resto)` | De un trazo en mm a un diseño |
| `desdeVoz(muestras, frecuencia, resto)` | El volumen hace la silueta y el tono decide los lados. Regresa `null` si no hubo sonido |
| `codifica(d)` / `descifra(texto)` | Al código del pedido y de regreso. `descifra` aguanta minúsculas, espacios y confundir O con 0 o L con 1. Si el código está mal, regresa `null` |
| `mide(d)` | Medidas, gramos y horas calculadas |
| `revisa(d)` | Avisos para el estudio, en frases |
| `anillos(d)` / `dibujo(d)` | La malla para la pantalla y las líneas para la lámina |
| `stl(d, { modo, pared, piso, agujero })` | El archivo. `solido` para modo florero; `cascara` con pared, piso y hoyo |

## Los topes

Viven en `TOPES`, arriba del archivo, y son para diseños de clientes. Hoy están puestos a ojo:

| Tope | Valor | Falta confirmar |
|---|---|---|
| Radio mínimo junto al foco | 42 mm hasta 125 mm de altura | Con el foco que use |
| Radio mínimo arriba | 30 mm | |
| Radio máximo | 105 mm | Con el tamaño de su cama |
| Inclinación de la pared | 54° desde la vertical | Con la pieza de prueba |
| Pie | 55 % del ancho mayor | Que no se ladee al jalar el cable |

La MOD 02 y la MOD 05 del estudio se inclinan 58° y 61° en su punto más fuerte. A él le salen, así que los topes para clientes traen margen. No los subas sin una impresión que lo respalde.

## El código del pedido

`SK1-59JEM128-T4G3RY82-4HM907KX-8VQFW100-MQ`

160 bits de diseño y 10 de control, escritos en un alfabeto sin I, L, O ni U. Los 10 bits de control atrapan una letra cambiada o dos volteadas: preferimos «ese código no es de una lámpara» a imprimir otra cosa.

Si un día hace falta guardar algo más, como dos colores, se crea `SK2`. `SK1` no se toca, porque hay pedidos viejos que lo usan.

## Agregar un color

1. Una fila en `COLORES`: `plastico` es el filamento apagado. `luz` y `orilla` se toman con el gotero de una foto prendida, en el centro y en el borde de la pantalla.
2. Los nuevos van **al final** de la lista. El código guarda la posición, no el nombre: si metes uno en medio, los pedidos viejos cambian de color.
3. `node pruebas/motor.mjs`.

Lo mismo aplica para texturas y bases.

## Pieza de prueba, antes de la primera lámpara

1. Mide el socket y cómo se agarra la pantalla a la base. Ese dato todavía no lo tenemos; `agujero: 40` es para un socket E27 común y puede cambiar.
2. Imprime solo los primeros 25 mm de una lámpara. Sale en unos 20 o 30 minutos y dice si embona.
3. Imprime una completa con la pared a 54°. Si sale limpia, el tope se queda. Si cuelga, bájalo a 48 y repite.
4. Pésala y toma el tiempo. Ajusta `densidadPlastico`, `pared` y `caudal` en `mide()` hasta que coincidan.
5. Déjala prendida cuatro horas con el foco que se vaya a vender y toca la pantalla por arriba y a los lados.
