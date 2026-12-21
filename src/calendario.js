// Lee un calendario en formato iCalendar (.ics), por ejemplo el enlace público de un calendario de iCloud,
// y saca los días de viaje.
//
// Regla: un evento de TODO EL DÍA es un viaje (del día de inicio al de fin), salvo que su título
// tenga una palabra de NO_VIAJE o que lo marques a mano como «no es viaje» en el panel.
// Los eventos con hora (una cena, una reunión) no son viajes: se muestran solo como aviso.

const NO_VIAJE = /cena|comida|fiesta|celebraci|navidad|cumplea|vacaciones|festivo/i;

/** Junta las líneas partidas del formato iCalendar y separa los eventos. */
export function leerIcs(texto) {
  const lineas = texto.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const eventos = [];
  let ev = null;
  for (const linea of lineas) {
    if (linea === 'BEGIN:VEVENT') ev = {};
    else if (linea === 'END:VEVENT') {
      if (ev?.inicio) eventos.push(ev);
      ev = null;
    } else if (ev) {
      const i = linea.indexOf(':');
      if (i < 0) continue;
      const [nombre, ...params] = linea.slice(0, i).split(';');
      const valor = linea.slice(i + 1);
      const soloFecha = params.includes('VALUE=DATE') || /^\d{8}$/.test(valor);
      if (nombre === 'UID') ev.uid = valor;
      else if (nombre === 'SUMMARY') ev.titulo = desescapar(valor);
      else if (nombre === 'STATUS') ev.estado = valor;
      else if (nombre === 'DTSTART') Object.assign(ev, { inicio: fecha(valor), todoElDia: soloFecha, hora: soloFecha ? null : hora(valor) });
      else if (nombre === 'DTEND') ev.fin = fecha(valor);
    }
  }
  return eventos
    .filter((e) => e.estado !== 'CANCELLED')
    .map((e) => {
      // En los eventos de todo el día, DTEND es el día SIGUIENTE al último.
      const ultimo = e.todoElDia ? (e.fin && e.fin > e.inicio ? sumarDias(e.fin, -1) : e.inicio) : e.fin || e.inicio;
      return { uid: e.uid || `${e.inicio}-${e.titulo}`, titulo: e.titulo || '(sin título)', inicio: e.inicio, fin: ultimo, todoElDia: e.todoElDia, hora: e.hora };
    })
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Eventos en una ventana de fechas, con su tipo: «viaje» u «otro». */
export function clasificar(eventos, { desde, hasta, marcas = {} }) {
  return eventos
    .filter((e) => e.fin >= desde && e.inicio <= hasta)
    .map((e) => {
      const auto = e.todoElDia && !NO_VIAJE.test(e.titulo);
      const viaje = marcas[e.uid] === undefined ? auto : marcas[e.uid];
      return { ...e, viaje, manual: marcas[e.uid] !== undefined };
    });
}

/** Lista de días (ISO) que cubren los eventos de viaje. */
export function diasDeViaje(eventos) {
  const dias = new Set();
  for (const e of eventos) {
    if (!e.viaje) continue;
    for (let d = e.inicio, n = 0; d <= e.fin && n < 60; d = sumarDias(d, 1), n++) dias.add(d);
  }
  return [...dias].sort();
}

function fecha(v) {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function hora(v) {
  const m = /T(\d{2})(\d{2})/.exec(v);
  return m ? `${m[1]}:${m[2]}` : null;
}

function desescapar(s) {
  return s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

export function sumarDias(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
