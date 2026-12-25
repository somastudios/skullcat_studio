# Que Shopify cobre y esta página sea la cara

Está hecho y apagado. Se prende con un solo dato: el dominio de la tienda.

## Cómo queda

1. La persona escoge o dibuja su lámpara aquí, con todo lo que ya hace la página.
2. «Ir a pagar» arma el carrito en Shopify y la manda allá. Shopify pregunta la dirección, cobra, calcula el envío y manda los correos.
3. El dibujo viaja pegado a su renglón, en el dato `_diseno`, y en `_publica` si la puede ver la gente. Quien compra no los ve, el estudio sí.

Los precios que enseña la página se leen de Shopify, para que nunca cobre otra cosa.

## Prenderlo

1. **En Shopify,** ponerle a cada variante su SKU: `MOD-01-ROSA`, `MOD-02-PURPURA`, con el número y el color como salen en la página. Para la que se dibuja, un producto «Lámpara a la medida» con una variante por cada precio: `MEDIDA-CHICA`, `MEDIDA-MEDIANA`, `MEDIDA-GRANDE`. La página escoge la que cuesta lo mismo que ella enseña.
2. **Aquí,** escribir el dominio en `SHOPIFY`, en `src/comun/config.js`.
3. Hacer una compra de prueba de cada tipo antes de avisarle a la gente.

Necesita la Storefront API sin contraseña, que es la que viene abierta en la tienda. La versión que usa está en una sola línea de `src/comun/datos/shopify.js` y se vence en octubre de 2027.

## Lo que falta para que el pedido pagado caiga en el panel

Shopify avisa por su cuenta cuando alguien paga. Falta la función que recibe ese aviso, revisa su firma y mete el pedido al panel. Necesita una clave que solo da la tienda, así que se hace el día que haya acceso. Mientras, el pedido se ve en Shopify y de ahí se copia el diseño.

Hasta que exista, con Shopify prendido la lámpara que alguien compra no prende sola su luz en el gato.

## Cómo está probado

`node pruebas/shopify.mjs`, contra una tienda de mentiras: precios, agotados, carrito, dibujo pegado, y qué pasa si Shopify no acepta. No se ha probado contra una tienda real.
