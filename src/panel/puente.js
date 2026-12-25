/* Cómo se conecta la computadora del estudio: un archivo que se abre en Windows, o una línea que se pega en Mac
   Llevan adentro la clave, así nadie copia nada a mano. Lo demás lo bajan del sitio, siempre en su última versión. */
export const NODO = { version: 'v22.24.0', huella: '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366' }

/** Para Windows: un solo archivo, con doble clic. No instala nada: todo queda en una carpeta de quien lo abrió. */
export const paraWindows = ({ clave, nube, sitio }) => `@echo off
setlocal
title Skullcat Studio
chcp 65001 >nul
set "SKULLCAT_CLAVE=${clave}"
set "SKULLCAT_NUBE=${nube}"
set "SKULLCAT_SITIO=${sitio}"
set "SKULLCAT_CASA=%LOCALAPPDATA%\\Skullcat"
set "NODO=%SKULLCAT_CASA%\\node\\node.exe"
if not exist "%SKULLCAT_CASA%" mkdir "%SKULLCAT_CASA%"
cd /d "%SKULLCAT_CASA%" || goto mal
echo.
echo   Conectando la impresora con el panel.
echo.
if exist "%NODO%" goto trae
echo   Bajando lo necesario. Son 35 MB y pasa una sola vez.
echo.
curl.exe -fL --retry 3 -o node.zip "https://nodejs.org/dist/${NODO.version}/node-${NODO.version}-win-x64.zip" || goto mal
certutil.exe -hashfile node.zip SHA256 | find /i "${NODO.huella}" >nul || goto mal
tar.exe -xf node.zip || goto mal
if exist node rmdir /s /q node
ren "node-${NODO.version}-win-x64" node || goto mal
del node.zip
:trae
curl.exe -fsSL --retry 3 -o arranca.mjs "%SKULLCAT_SITIO%puente/arranca.mjs"
if not exist arranca.mjs goto mal
powershell.exe -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath $env:NODO -ArgumentList 'arranca.mjs' -WorkingDirectory $env:SKULLCAT_CASA" || goto mal
echo.
echo   Listo. Se va a abrir una pagina para terminar.
echo   Ya puedes cerrar esta ventana.
timeout /t 10 >nul
exit /b 0
:mal
echo.
echo   No se pudo terminar. Revisa el internet y vuelve a abrir este archivo.
pause
exit /b 1
`.replace(/\n/g, '\r\n')

/** Para Mac y Linux: una línea en la Terminal. Un archivo bajado de internet no lo dejan abrir con doble clic. */
export const paraMac = ({ clave, nube, sitio }) => `curl -fsSL ${sitio}puente/conecta.sh | bash -s -- ${clave} ${nube} ${sitio}`

export const enQueEstas = () => (/Win/i.test(navigator.userAgentData?.platform || navigator.platform || '') ? 'windows' : /Mac|Linux/i.test(navigator.userAgentData?.platform || navigator.platform || '') && !/Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mac' : 'otro')
