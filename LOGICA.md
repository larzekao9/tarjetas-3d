# Tarjetas navideñas: lógica del flujo (borrador)

## Quién es quién
| Persona | Qué recibe | Cómo entra |
|---|---|---|
| Tú (administrador) | El panel de accesos | Usuario y contraseña |
| Comprador | Un acceso para crear su tarjeta | Enlace + PIN de la plataforma |
| Destinatario | La tarjeta ya armada | Un enlace secreto, sin cuenta ni PIN |

## Flujo
1. El cliente te paga y emites un acceso del producto `tarjetas-navidenas`.
2. El comprador abre su enlace, escribe el PIN y llega al editor.
3. Elige diseño, escribe para quién, de quién y el mensaje, y ve la vista previa.
4. Publica. La app genera un enlace secreto: `https://tarjetas.kaxor.online/t/<código>`.
5. El comprador lo envía por WhatsApp.
6. El destinatario lo abre y ve la tarjeta.

## Dos llaves distintas
- **Acceso de la plataforma:** es del comprador y permite crear o editar.
- **Enlace de la tarjeta:** es del destinatario y solo permite ver esa tarjeta.

El destinatario no entra a la plataforma de accesos. Su enlace lo genera y lo comprueba la app de tarjetas.

## Lo que guarda la app de tarjetas
`tarjeta`: id, id del acceso (`sub` del token), escenario, color, dibujo, letra, marco, música, para, título, carta, firma, sorpresa, código del enlace, activa, veces abierta y fecha. El código se guarda tal cual para poder mostrárselo otra vez al comprador.

## Reglas propuestas
- Un acceso = una tarjeta.
- El comprador puede editarla mientras su acceso esté vigente; el enlace no cambia.
- El código del enlace es aleatorio y largo, para que no se pueda adivinar.
- La vista previa del enlace en WhatsApp no muestra el mensaje.
- Revocar el acceso del comprador impide editar, pero no borra la tarjeta ya enviada. La app necesita su propia opción para desactivarla.

## Dónde vive
En el mismo servidor, para poder renovar y validar tokens (ver `plataforma-accesos/docs/CREAR_PRODUCTO.md`). El subdominio habrá que configurarlo en Cloudflare.

## Decidido
- Solo importa controlar el acceso del comprador.
- El destinatario entra solo con el enlace, sin cuenta ni clave.
- Debe ser versátil y práctico: Navidad primero, con diseños que se puedan ampliar a otras fechas.

- Una compra = una tarjeta.

## Por decidir
- ¿La tarjeta dura para siempre o hasta cierta fecha?
- ¿El cobro es manual o en línea?
