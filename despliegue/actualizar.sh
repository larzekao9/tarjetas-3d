#!/usr/bin/env bash
# Publica lo último de GitHub. Vive en /usr/local/sbin/actualizar-tarjetas y lo llama un temporizador cada minuto.
# Si algo falla (pruebas, compilación o arranque), se queda la versión anterior. --forzar repite la actual.
# Se instala con instalar.sh a propósito: un cambio en el repositorio nunca cambia lo que se ejecuta como root.
set -euo pipefail
REPO=https://github.com/larzekao9/tarjetas-3d.git
B=/srv/tarjetas-navidenas
E=/var/lib/tarjetas-deploy
FORZAR=0; [[ ${1:-} == --forzar ]] && FORZAR=1
exec 9>/run/actualizar-tarjetas.lock; flock -n 9 || exit 0

como() { runuser -u tarjetas-deploy -- env HOME=$E COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true "$@"; }
log() { echo "[tarjetas] $*"; }

nuevo=$(timeout 30 git ls-remote $REPO refs/heads/main | cut -f1)
[[ $nuevo =~ ^[0-9a-f]{40}$ ]] || { log "no se pudo consultar GitHub"; exit 0; }
if (( ! FORZAR )); then
  [[ -L $B/app && $nuevo == "$(cat $B/app/.version 2>/dev/null || true)" ]] && exit 0
  [[ $nuevo == "$(cat $E/rechazado 2>/dev/null || true)" ]] && exit 0
fi

dir=$B/releases/$(date +%Y%m%d-%H%M%S)-${nuevo:0:7}
activada=0
limpiar() { (( activada )) || rm -rf -- "$dir"; }
trap limpiar EXIT
rechazar() { log "$1"; echo "$nuevo" > $E/rechazado; exit 1; }

log "preparando ${nuevo:0:7}"
umask 027
como git clone -q $REPO "$dir" || { log "falló la descarga, se reintenta"; exit 1; }
como git -C "$dir" checkout -q --detach "$nuevo"
como bash -c "cd '$dir' && timeout 600 pnpm install --frozen-lockfile --reporter=silent" || rechazar "falló la instalación de librerías"
como bash -c "cd '$dir' && timeout 300 pnpm test >/tmp/pruebas-tarjetas.log 2>&1" || { grep -E '✖|Error' /tmp/pruebas-tarjetas.log | head -20; rechazar "fallaron las pruebas: no se publica"; }
como bash -c "cd '$dir' && timeout 300 pnpm run build >/tmp/compilacion-tarjetas.log 2>&1" || { grep -E 'error' /tmp/compilacion-tarjetas.log | head -10; rechazar "falló la compilación"; }
como bash -c "echo $nuevo > '$dir/.version'"
chgrp -R tarjetas "$dir"; chmod -R g+rX,o-rwx "$dir"

activar() { ln -sfn "$1" $B/app.nuevo && mv -T $B/app.nuevo $B/app && systemctl restart tarjetas-navidenas; }
sano() {
  local i
  for i in $(seq 1 20); do curl -fsS -m 2 -o /dev/null http://127.0.0.1:3200/salud 2>/dev/null && break; sleep 1; done
  sleep 5
  curl -fsS -m 3 -o /dev/null http://127.0.0.1:3200/salud && curl -fsS -m 5 -o /dev/null http://127.0.0.1:3200/ \
    && [[ $(systemctl show tarjetas-navidenas -p NRestarts --value) == 0 ]]
}

anterior=$(readlink -f $B/app || true)
activada=1
systemctl reset-failed tarjetas-navidenas 2>/dev/null || true
if activar "$dir" && sano; then
  rm -f $E/rechazado; log "publicado ${nuevo:0:7}"
else
  log "la versión nueva no responde"
  journalctl -u tarjetas-navidenas -n 8 --no-pager || true
  if [[ -n $anterior && -d $anterior ]]; then
    log "vuelvo a la anterior"; systemctl reset-failed tarjetas-navidenas 2>/dev/null || true
    activar "$anterior" && sano && log "versión anterior restaurada" || log "ATENCIÓN: la anterior tampoco responde"
    activada=0
  fi
  echo "$nuevo" > $E/rechazado; exit 1
fi

ls -1d $B/releases/2* | sort -r | tail -n +4 | while read -r v; do [[ $v == "$(readlink -f $B/app)" ]] || rm -rf -- "$v"; done
