// Cálculo de la jornada a partir de los fichajes, igual que lo hace el portal
// (comprobado contra la columna «Ordinarias» de dos meses de fichajes reales, ver test/).
//
// Reglas observadas en el portal:
//  - Cuenta el tiempo entre una Entrada y la siguiente Salida.
//  - Comida y Descansos NO cuentan. La comida descuenta como mínimo 30 minutos.
//  - Una salida por permiso retribuido (médico, formación, día de libre disposición…) SÍ cuenta
//    hasta la siguiente entrada.
//  - Las ordinarias se cortan en las teóricas del día (08:05 u 08:00); lo que pasa de ahí es exceso.

const NO_CUENTA = /comida|descanso|huelga/i;
const COMIDA_MINIMA = 30 * 60; // segundos

const seg = (hora) => {
  const [h, m, s = 0] = hora.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

/**
 * @param fichajes [{hora: "07:10:00", es: "E"|"S", incidencia}] ordenados
 * @param ahora segundos desde medianoche si es el día en curso (cuenta lo que lleva abierto), o null
 * @returns {trabajado (seg), estado: "fuera"|"trabajando"|"pausa"|"permiso"|"viaje", pausa, desde (seg), comido}
 */
export function calcularDia(fichajes, ahora = null) {
  let trabajado = 0;
  let estado = 'fuera';
  let desde = null;
  let pausa = null;
  let comido = false;

  for (const f of fichajes) {
    const t = seg(f.hora);
    const inc = (f.incidencia || '').trim();
    if (f.es === 'E') {
      if (estado === 'trabajando') continue; // entrada repetida
      if (estado === 'permiso') trabajado += t - desde;
      if (estado === 'pausa' && /comida/i.test(pausa)) {
        const duracion = t - desde;
        if (duracion < COMIDA_MINIMA) trabajado -= COMIDA_MINIMA - duracion;
      }
      estado = 'trabajando';
      desde = t;
      pausa = null;
    } else if (f.es === 'S') {
      if (estado === 'trabajando') trabajado += t - desde;
      desde = t;
      if (/viaje/i.test(inc)) {
        estado = 'viaje';
      } else if (inc && NO_CUENTA.test(inc)) {
        estado = 'pausa';
        pausa = inc;
        if (/comida/i.test(inc)) comido = true;
      } else if (inc) {
        estado = 'permiso';
        pausa = inc;
      } else {
        estado = 'fuera';
      }
    }
  }
  if (ahora != null && (estado === 'trabajando' || estado === 'permiso') && desde != null && ahora > desde) {
    trabajado += ahora - desde;
  }
  return { trabajado: Math.max(0, trabajado), estado, pausa, desde, comido };
}

/** Ordinarias en minutos, como las da el portal (cortadas en las teóricas). */
export function ordinarias(fichajes, teoricas) {
  const min = Math.round(calcularDia(fichajes).trabajado / 60); // el portal redondea al minuto
  return teoricas == null ? min : Math.min(min, teoricas);
}

/**
 * Resumen del día en curso.
 * @param dia {fecha, teoricas (min), fichajes}
 * @param ahoraSeg segundos desde medianoche (hora de España)
 * @param ahoraMs instante actual, para calcular la hora estimada de salida
 */
export function resumenHoy(dia, ahoraSeg, ahoraMs, teoricasPorDefecto = 485) {
  const fichajes = dia?.fichajes || [];
  const teoricas = dia?.teoricas ?? teoricasPorDefecto;
  const c = calcularDia(fichajes, ahoraSeg);
  const trabajadoMin = Math.round(c.trabajado / 60);
  const viaje = c.estado === 'viaje';
  const restanteSeg = viaje ? 0 : Math.max(0, teoricas * 60 - c.trabajado);
  const cuenta = c.estado === 'trabajando' || c.estado === 'permiso';
  return {
    teoricas,
    trabajado: trabajadoMin,
    restante: Math.ceil(restanteSeg / 60),
    exceso: Math.max(0, trabajadoMin - teoricas),
    estado: fichajes.length ? c.estado : 'sin-fichar',
    pausa: c.pausa,
    comido: c.comido,
    viaje,
    // Hora de salida si sigue trabajando sin más pausas (ms). Sin comida aún: +30 min aparte.
    salida: cuenta && restanteSeg > 0 ? ahoraMs + restanteSeg * 1000 : null,
    fichajes,
  };
}

/**
 * Horas hechas y no contadas.
 * - Días que el portal ya calculó: filas de la bolsa con estado «Horas no solicitadas».
 * - Días recientes que el portal aún no calculó (tarda 48 h): exceso calculado aquí.
 * - Días de viaje con horas reales apuntadas a mano.
 * A cada día se le resta lo que ya está pedido como horas extras (pendiente o aceptado).
 */
export function horasSinContar({ bolsa, dias, solicitudes, horasReales = {}, hoy }) {
  const pedido = {};
  for (const s of solicitudes) if (!/rechaz|denegad|anulad/i.test(s.estado)) pedido[s.fecha] = (pedido[s.fecha] || 0) + s.minutos;

  const porDia = new Map();
  const ultimoCalculado = bolsa.length ? bolsa[bolsa.length - 1].fecha : '';
  for (const b of bolsa) {
    if (/no solicitad/i.test(b.estado) && b.exceso > 0) porDia.set(b.fecha, { fecha: b.fecha, exceso: b.exceso, origen: 'portal' });
  }
  for (const d of dias) {
    if (d.fecha <= ultimoCalculado || d.fecha >= hoy || d.teoricas == null) continue;
    const exceso = Math.round(calcularDia(d.fichajes).trabajado / 60) - d.teoricas;
    if (exceso > 0) porDia.set(d.fecha, { fecha: d.fecha, exceso, origen: 'estimado' });
  }
  for (const [fecha, real] of Object.entries(horasReales)) {
    const dia = dias.find((d) => d.fecha === fecha);
    const exceso = real - (dia?.teoricas ?? 485);
    if (exceso > 0) porDia.set(fecha, { fecha, exceso, origen: 'viaje', real });
  }
  return [...porDia.values()]
    .map((d) => ({ ...d, pedido: pedido[d.fecha] || 0, sinPedir: Math.max(0, d.exceso - (pedido[d.fecha] || 0)) }))
    .filter((d) => d.sinPedir > 0)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}
