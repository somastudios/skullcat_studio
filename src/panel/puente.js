/* El puente listo para abrirse con doble clic: se arma aquí con todo y su clave, para que nadie copie nada a mano */
import { zip } from '../../motor/archivos.js'

const WINDOWS = `@echo off
chcp 65001 >nul
title Puente de Skullcat
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 goto abre
if exist "%ProgramFiles%\\nodejs\\node.exe" goto ruta
echo Hace falta Node.js. Lo vamos a instalar, di que si cuando Windows pregunte.
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
if exist "%ProgramFiles%\\nodejs\\node.exe" goto ruta
start "" https://nodejs.org/es/download
echo No se pudo instalar solo. Instalalo desde la pagina que se abrio y vuelve a abrir este archivo.
pause
exit /b
:ruta
set "PATH=%PATH%;%ProgramFiles%\\nodejs"
:abre
node puente\\abre.mjs
pause
`
const MAC = `#!/bin/bash
cd "$(dirname "$0")"
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null; then
  open "https://nodejs.org/es/download"
  echo "Hace falta Node.js. Instálalo desde la página que se abrió y vuelve a abrir este archivo."
  read -r
  exit
fi
node puente/abre.mjs
`
const LEEME = `El puente de Skullcat

1. En Windows abre «Abrir en Windows», en Mac abre «Abrir en Mac».
   Si Windows dice que lo protegió, toca «Más información» y luego «Ejecutar de todas formas».
   Si Mac no lo deja abrir, dale clic derecho y escoge «Abrir».
2. Se abre una página en esta computadora. Escribe el código que sale en la pantalla de la impresora, en Ajustes, Red.
3. Deja la ventana abierta. Lo que mandes desde el panel se imprime.

Esta carpeta trae la clave de tu estudio. No se la pases a nadie.
`

/** Recibe los archivos del programa, { 'puente/abre.mjs': texto… }, y regresa el zip. */
export function empaca(archivos, { clave, nube }) {
  const C = 'Puente de Skullcat/'
  return zip([
    { nombre: C + 'Abrir en Windows.bat', datos: WINDOWS.replace(/\n/g, '\r\n') },
    { nombre: C + 'Abrir en Mac.command', datos: MAC, modo: 0o755 },
    { nombre: C + 'Léeme.txt', datos: LEEME },
    { nombre: C + 'package.json', datos: '{ "type": "module", "private": true }\n' },
    ...Object.entries(archivos).filter(([n]) => !/simulada/.test(n)).map(([n, datos]) => ({ nombre: C + n, datos })),
    { nombre: C + 'puente/config.json', datos: JSON.stringify({ nube, clave }, null, 2) + '\n' },
  ])
}

/** Junta el programa tal como está en este sitio. */
export async function armaPuente(x) {
  const de = { ...import.meta.glob('../../puente/*.mjs', { query: '?raw', import: 'default' }), ...import.meta.glob('../../motor/*.js', { query: '?raw', import: 'default' }) }
  const archivos = Object.fromEntries(await Promise.all(Object.entries(de).map(async ([r, trae]) => [r.replace('../../', ''), await trae()])))
  return empaca(archivos, x)
}
