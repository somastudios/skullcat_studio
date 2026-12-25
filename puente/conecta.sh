#!/bin/bash
# Conecta la impresora con el panel, en Mac y en Linux. El panel da la línea completa, con su clave:
#   curl -fsSL https://…/puente/conecta.sh | bash -s -- CLAVE NUBE SITIO
# No instala nada en el sistema: todo queda en una carpeta y se quita borrándola.
set -e
export SKULLCAT_CLAVE="$1" SKULLCAT_NUBE="$2" SKULLCAT_SITIO="$3"
[ -n "$3" ] || { echo "Falta la clave. Copia la línea completa desde el panel."; exit 1; }
V=v22.24.0
case "$(uname -s)" in
  Darwin) S=darwin; CASA="$HOME/Library/Application Support/Skullcat" ;;
  *) S=linux; CASA="${XDG_DATA_HOME:-$HOME/.local/share}/skullcat" ;;
esac
case "$(uname -m)" in arm64 | aarch64) A=arm64 ;; *) A=x64 ;; esac
export SKULLCAT_CASA="${SKULLCAT_CASA:-$CASA}"
mkdir -p "$SKULLCAT_CASA" && cd "$SKULLCAT_CASA"
if [ ! -x node/bin/node ]; then
  echo "Bajando lo necesario. Son 45 MB y pasa una sola vez."
  curl -fL --retry 3 -# -o node.tar.gz "https://nodejs.org/dist/$V/node-$V-$S-$A.tar.gz"
  rm -rf node && mkdir node && tar -xzf node.tar.gz -C node --strip-components=1 && rm node.tar.gz
fi
curl -fsSL --retry 3 -o arranca.mjs "${SKULLCAT_SITIO}puente/arranca.mjs"
nohup node/bin/node arranca.mjs > puente.log 2>&1 < /dev/null &
echo "Listo. Se va a abrir una página para terminar. Ya puedes cerrar esta ventana."
