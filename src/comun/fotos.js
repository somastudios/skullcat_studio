/* Dónde vive una foto: las que trae el sitio van por nombre, las que sube el estudio traen su liga */
const deFuera = (f) => /^(https?|data|blob):/.test(f)
export const fotoDe = (f, ruta = './') => (deFuera(f) ? f : `${ruta}fotos/${f}.webp`)
/** La misma en chiquito, para una miniatura. Las hace herramientas/chicas.py */
export const chicaDe = (f, ruta = './') => (deFuera(f) ? f : `${ruta}fotos/chicas/${f}.webp`)
