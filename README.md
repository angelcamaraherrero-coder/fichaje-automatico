# Fichaje automático
\n<!-- Despliegue automático: cada cambio en main se publica en Cloudflare. -->

Ficha por ti en el portal de fichaje (`knorr-bremse-railsystemsespana.vpcloud.es`) a las horas que le indiques: entrada, salida, comida, viajes y el resto de incidencias del «Fichaje Manual».

Funciona como un **Worker de Cloudflare** (gratis): se despierta cada minuto, mira la hora de España y, si toca, inicia sesión en el portal y pulsa el botón correspondiente. Tiene un **panel web para el móvil** donde configuras todo.

<img src="docs/panel.png" width="300" alt="Panel">

## Novedades

- **Hoy**: el tiempo que te queda para cumplir la jornada (8:05 u 8:00, según lo que marque el portal ese día), contando en vivo. Muestra también la hora de salida estimada (y la de si paras a comer) y tus fichajes reales de hoy, leídos del portal.
- **Mis horas**: bolsa de horas, saldo de horas extras, solicitudes **pendientes de aprobar** y **horas hechas sin pedir**. Estas salen de tres sitios: lo que el portal marca como «Horas no solicitadas», los últimos días que el portal aún no ha calculado (tarda 48 h) y los días de viaje en los que apuntes las horas reales.
- **App en el móvil**: el panel se instala como una app. En iPhone, ábrelo en Safari → Compartir → «Añadir a pantalla de inicio».
- **Sin clave**: si borras el secreto `PANEL_PIN` en Cloudflare, el panel deja de pedir clave. Ojo: entonces cualquiera que conozca la dirección puede verlo y fichar.
- **Widget de iPhone** «Mi jornada» (app de Claude, iOS 26.4 o posterior): cuenta atrás de lo que te queda, hora de salida, bolsa y horas extras. Su código está en `widget/`. Necesita el panel sin clave.

### Cómo calcula la jornada

Igual que el portal. Está comprobado contra la columna «Ordinarias» en 44 días reales (`test/dias-reales.json`):
- Cuenta el tiempo entre cada Entrada y la siguiente Salida.
- La **comida** descuenta como mínimo **30 min**, aunque comas menos.
- Los **descansos** no cuentan.
- Los permisos retribuidos (médico, formación, día de libre disposición…) sí cuentan.
- Redondea al minuto. Lo que pase de la jornada es exceso: si no lo pides como horas extras, no cuenta.

## Qué puedes hacer desde el panel

- **Horario programado**: cada fichaje tiene hora, tipo (Entrada, Salida, Inicio/Fin Comida, Descansos…), días de la semana y lugar (Presencial/Teletrabajo). Por ejemplo, puedes tener un horario de viernes distinto.
- **Activar / Pausar** todo el fichaje automático. Empieza **en pausa**: revisa el horario y actívalo tú.
- **Hoy no fichar**: un toque para saltarte el día de hoy.
- **Días sin fichar**: vacaciones, festivos y bajas.
- **Días de viaje**: ese día solo pulsa «Viaje», una vez, a la hora de tu primer fichaje (siempre entre 07:00 y 19:00), y no ficha nada más.
- **Fichar ahora**: un fichaje manual inmediato, pidiendo confirmación.
- **Fichajes en el portal**: consulta lo que tiene registrado el portal hoy.
- **Registro**: todos los fichajes que ha hecho la herramienta, con la respuesta del portal.
- **Avisos al móvil** (opcional, con la app gratuita [ntfy](https://ntfy.sh)): un aviso en cada fichaje, y otro destacado si alguno falla para que fiches a mano.

## Reglas del manual de VisualPresencia que respeta

- **Viajes**: el botón «Viaje» se pulsa una sola vez y dentro del horario de 07:00 a 19:00. Después no se ficha nada más, porque se descuadra el conteo de horas. La herramienta no deja programarlo en el horario normal. Tampoco lo deja fichar dos veces ni fuera de esa franja, y tras un «Viaje» (manual o automático) para el fichaje automático de ese día.
- **Viajes en fin de semana o festivo**: antes hay que pedir un cambio de horario a «fines de semana/festivos» y que lo apruebe tu responsable. La herramienta no lo hace.
- **Ticket restaurant**: Inicio y Fin Comida deben ir en **Presencial** para que cuente el ticket. Si no corresponde ticket (comida con proveedor, comida de Navidad…), usa «Inicio/Fin Comida sin ticket».
- **Si falla un fichaje**: haz una «Solicitud Fichaje» en el portal o corrígelo en «Fichajes». Pasados 5 días, el cambio necesita la autorización de tu responsable.

> ⚠️ Ficha **siempre** a las horas programadas, salvo los días marcados. Si un día no vas a trabajar (enfermedad, vacaciones, un imprevisto…), márcalo o pausa el fichaje. El registro de jornada es un documento legal.

## Puesta en marcha (una vez, desde tu ordenador)

Necesitas [Node.js](https://nodejs.org) y tu cuenta de Cloudflare (la misma de la app angel-andrea).

```bash
git clone https://github.com/angelcamaraherrero-coder/fichaje-automatico
cd fichaje-automatico
npm install
npx wrangler login                 # abre el navegador para entrar en Cloudflare

# Secretos: te los pide uno a uno y se guardan cifrados en Cloudflare (nunca en el código)
npx wrangler secret put KB_USER    # tu usuario del portal
npx wrangler secret put KB_PASS    # tu contraseña del portal
npx wrangler secret put PANEL_PIN  # (opcional) clave para entrar al panel

npx wrangler deploy                # publica; la primera vez crea también el almacenamiento KV
```

Al terminar te dará la dirección del panel, algo como `https://fichaje-automatico.<tu-cuenta>.workers.dev`. Ábrela en el móvil y usa «Añadir a pantalla de inicio» para tenerla como una app.

Si `wrangler deploy` se queja del espacio KV, créalo a mano y pega el `id` en `wrangler.jsonc`:

```bash
npx wrangler kv namespace create FICHAJE
```

### Avisos en el móvil (opcional)

1. Instala la app **ntfy** y suscríbete a un tema con un nombre difícil de adivinar, por ejemplo `fichaje-angel-8f3k2q`.
2. `npx wrangler secret put NTFY_TOPIC` y escribe ese mismo nombre.
3. En el panel pulsa «Probar aviso al móvil».

### Calendario KNORR-BREMSE de iCloud (opcional)

Si apuntas los viajes en el calendario de Apple, la herramienta los lee sola:

- Un evento de **todo el día** (del día tal al día cual) cuenta como **viaje** todos esos días: ese día solo se ficha «Viaje», una vez.
- Los eventos con hora, o con palabras como «cena», «comida», «fiesta», «Navidad» o «vacaciones», salen solo como aviso.
- Si alguno está mal clasificado, en el panel (Días de viaje → Del calendario KNORR-BREMSE) pulsa «Es viaje» o «No es viaje».
- En los viajes ya pasados te avisa si en el portal falta el fichaje «Viaje» y si te faltan por apuntar las horas reales.

Para conectarlo:

1. En el iPhone abre **Calendario → Calendarios**, toca la ⓘ junto a **KNORR-BREMSE** y activa **Calendario público**. Toca «Compartir enlace…» y cópialo (empieza por `webcal://`).
2. En Cloudflare: tu Worker → **Settings → Variables and Secrets → Add**, tipo **Secret**, nombre `ICAL_URL`, y pega el enlace.

El enlace no se guarda en el código. Ojo: cualquiera que tenga ese enlace puede ver ese calendario, así que no lo compartas.

### Comprobar el acceso al portal sin fichar

```bash
KB_USER=... KB_PASS=... npm run probar     # inicia sesión y lista los fichajes de hoy
```

Después de publicar, pulsa **Consultar** en el panel. Si ves tus fichajes, Cloudflare llega al portal sin problema.

## Cambiar la contraseña

Si cambias la contraseña del portal, actualízala con `npx wrangler secret put KB_PASS`. No hace falta volver a publicar.

## Cómo funciona por dentro

| Archivo | Qué hace |
|---|---|
| `src/kb.js` | Cliente del portal: login (envía el SHA-512 de la contraseña, como la web), fichar e historial |
| `src/index.js` | Worker: tarea de cada minuto, API del panel (protegida con `PANEL_PIN`) y avisos |
| `src/panel.js` | Panel web |
| `test/` | Pruebas con un portal simulado (`npm test`); nunca fichan de verdad |

Si un fichaje falla por la red, lo reintenta hasta 3 veces en el mismo minuto. Si el portal lo **rechaza**, no reintenta (podría duplicarlo): lo anota como error y te avisa.

Si el portal cambia su web (otros botones, otro login), puede dejar de funcionar. El aviso de error de ntfy te lo dirá.
