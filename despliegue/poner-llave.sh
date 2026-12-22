#!/usr/bin/env bash
# Guarda la llave del producto sin mostrarla ni dejarla en el historial, y reinicia las tarjetas.
# En el servidor: sudo tarjetas-poner-llave
set -euo pipefail
E=/etc/tarjetas-navidenas/tarjetas.env
read -rsp 'Pega la llave del producto (pak_…): ' K; echo
[[ $K =~ ^pak_[A-Za-z0-9_-]+$ ]] || { echo "Eso no parece una llave. Empieza con pak_"; exit 1; }
sed -i "s|^PRODUCTO_API_KEY=.*|PRODUCTO_API_KEY=$K|" $E
systemctl restart tarjetas-navidenas && sleep 2 && curl -fsS http://127.0.0.1:3200/salud && echo " listo"
