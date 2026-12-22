#!/usr/bin/env bash
# Prepara el servidor una vez (se puede repetir sin daño). Desde la Mac, con la VPN conectada:
#   ssh nextjs-server 'sudo bash -s' < despliegue/instalar.sh
# Crea usuarios, servicio, sitio de nginx y el actualizador automático. No toca las otras apps.
set -euo pipefail
REPO=https://github.com/larzekao9/tarjetas-3d.git
B=/srv/tarjetas-navidenas
ENV=/etc/tarjetas-navidenas/tarjetas.env

id tarjetas &>/dev/null || useradd --system --user-group --home /nonexistent --shell /usr/sbin/nologin tarjetas
id tarjetas-deploy &>/dev/null || useradd --system --user-group --create-home --home-dir /var/lib/tarjetas-deploy --shell /usr/sbin/nologin tarjetas-deploy
usermod -aG tarjetas tarjetas-deploy
install -d -m 750 -o root -g tarjetas $B
install -d -m 750 -o tarjetas-deploy -g tarjetas $B/releases
install -d -m 755 /etc/tarjetas-navidenas
if [ ! -f $ENV ]; then
  install -m 600 /dev/null $ENV
  printf '%s\n' NODE_ENV=production HOST=127.0.0.1 PORT=3200 URL_PUBLICA=https://tarjetas.kaxor.online DATOS_DIR=/var/lib/tarjetas-navidenas VALIDADOR_URL=http://127.0.0.1:3001 VALIDADOR_ISSUER=https://acceso.kaxor.online PRODUCTO_SLUG=tarjetas-navidenas PRODUCTO_API_KEY= WHATSAPP_VENTAS= > $ENV
fi

T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
git clone -q --depth 1 $REPO "$T/repo"
S=$T/repo/despliegue
install -m 644 $S/tarjetas-navidenas.service /etc/systemd/system/
install -m 755 $S/actualizar.sh /usr/local/sbin/actualizar-tarjetas
install -m 755 $S/poner-llave.sh /usr/local/sbin/tarjetas-poner-llave
cat > /etc/systemd/system/tarjetas-actualizar.service <<U
[Unit]
Description=Tarjetas navidenas - publica lo ultimo de GitHub
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/actualizar-tarjetas
TimeoutStartSec=25min
Nice=10
U
cat > /etc/systemd/system/tarjetas-actualizar.timer <<U
[Unit]
Description=Revisa GitHub cada minuto

[Timer]
OnBootSec=2min
OnUnitInactiveSec=60s

[Install]
WantedBy=timers.target
U
systemctl daemon-reload

install -m 644 $S/nginx.conf /etc/nginx/sites-available/tarjetas-tunnel
ln -sfn /etc/nginx/sites-available/tarjetas-tunnel /etc/nginx/sites-enabled/tarjetas-tunnel
nginx -t -q || { rm /etc/nginx/sites-enabled/tarjetas-tunnel; echo "nginx rechazó la configuración; no se activó"; exit 1; }
systemctl reload nginx

systemctl enable -q tarjetas-navidenas
/usr/local/sbin/actualizar-tarjetas
systemctl enable -q --now tarjetas-actualizar.timer
echo "Instalado."
