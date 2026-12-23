/* Dónde vive una foto: las que trae el sitio van por nombre, las que sube el estudio traen su liga */
export const fotoDe = (f, ruta = './') => (/^(https?|data|blob):/.test(f) ? f : `${ruta}fotos/${f}.webp`)
