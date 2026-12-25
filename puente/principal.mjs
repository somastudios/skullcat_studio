/* ¿Este archivo es el que se abrió, o lo está usando otro? Se comparan sin atajos de por medio: en Mac hay carpetas que son un atajo a otra
   (/var es /private/var), y con la pura dirección el programa creía que no lo habían abierto a él y se cerraba sin decir nada. */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function principal(url) {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url))
  } catch {
    return false
  }
}
