# Tarjetas de Navidad en 3D

El comprador entra con su enlace y PIN (plataforma-accesos), arma su tarjeta y obtiene un enlace secreto. Quien lo recibe rompe el sello, abre la tarjeta y la escena se levanta en 3D. No necesita PIN.

Publicado en https://tarjetas.kaxor.online (cada push a `main` se publica solo).

## Probar en la computadora
```bash
pnpm install && pnpm run build
SIN_ACCESO=1 pnpm start
```
- http://localhost:3200 abre la demo con el botón de compra (la portada anterior está en `/portada`)
- http://localhost:3200/entrar-local editor sin PIN (solo en desarrollo)
- http://localhost:3200/muestra/jengibre, `/noche`, `/pesebre`, `/santacruz`

`pnpm test` prueba el servidor.

## Probar con la plataforma de accesos, sin tocar los datos reales
```bash
node herramientas/prueba-local.mjs
```
Levanta el panel (3100), el validador (3001) y las tarjetas (3200) con una base aparte en `.prueba/`. El usuario del panel está en `.prueba/ENTRAR.txt`. Ctrl+C lo apaga.

## Dónde está cada cosa
- `src/tarjeta.ts` escena 3D y animaciones. `src/papel.ts` portada, cielos, marcos y sobre dibujados con código.
- `src/escenarios.ts` posición de cada pieza. **Para agregar un escenario:** sus piezas en `public/arte`, su entrada aquí, su nombre en `src/datos.ts` y su cielo en `src/papel.ts`.
- `src/musica.ts` villancicos de dominio público tocados con código.
- `herramientas/recortar.py` corta las láminas de `arte-original/`.
- `servidor/` accesos, datos (SQLite en un archivo), fotos y enlaces.

## Publicar cambios
Haz `git push` a `main`. El servidor lo nota en un minuto, corre las pruebas, compila y publica. Si algo falla, sigue la versión anterior.

Ver qué pasó:
```bash
ssh nextjs-server 'journalctl -u tarjetas-actualizar -n 20 --no-pager'
```

## Instalación (una sola vez)
1. Con la VPN conectada: `ssh nextjs-server 'sudo bash -s' < despliegue/instalar.sh`
2. En Cloudflare, en el túnel del servidor, agregar `tarjetas.kaxor.online` hacia `http://127.0.0.1:8090`.
3. En el panel de accesos, registrar el producto: identificador `tarjetas-navidenas`, URL del producto `https://tarjetas.kaxor.online/entrar`, **¿Dónde se pide el PIN?: Dentro del producto**, URL base del enlace `https://tarjetas.kaxor.online/acceso`. Guardar la llave.
4. `ssh -t nextjs-server sudo tarjetas-poner-llave`

El repositorio es público; si pasa a privado hay que darle al servidor una llave de lectura o dejará de actualizarse.

Los cambios en `despliegue/` (servicio, nginx, actualizador) no se aplican solos: hay que repetir el paso 1.

Los datos y las fotos quedan en `/var/lib/tarjetas-navidenas`: esa es la carpeta que hay que respaldar.
