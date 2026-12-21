// Worker de Cloudflare: panel web + fichaje automático cada minuto.
//
// Secretos (npx wrangler secret put NOMBRE):
//   KB_USER     usuario del portal
//   KB_PASS     contraseña del portal
//   PANEL_PIN   (opcional) clave para entrar al panel. Si no existe, el panel no pide clave.
//   NTFY_TOPIC  (opcional) tema de ntfy.sh para recibir avisos en el móvil
//   ICAL_URL    (opcional) enlace público (webcal:// o https://) del calendario KNORR-BREMSE de iCloud.
//               Sus eventos de todo el día cuentan como días de viaje.
//
// Almacenamiento: KV "FICHAJE" con las claves "config" y "log".

import { KbClient, TIPOS, UBICACIONES } from './kb.js';
import { resumenHoy, horasSinContar } from './jornada.js';
import { PANEL_HTML } from './panel.js';
import { leerIcs, clasificar, diasDeViaje } from './calendario.js';
import { ESTATICOS } from './estaticos.js';

const ZONA = 'Europe/Madrid';
const MAX_LOG = 100;
const VIAJE = '32_2';
// Según el manual: el botón «Viaje» se pulsa una sola vez, entre las 07:00 y las 19:00,
// y después no se ficha nada más ese día.
const VIAJE_DESDE = '07:00';
const VIAJE_HASTA = '19:00';
const CACHE_HOY = 60; // segundos (mínimo de KV)
const CACHE_HORAS = 15 * 60;
const CACHE_CAL = 60 * 60;

const CONFIG_INICIAL = {
  activo: false, // empieza en pausa hasta que revises el horario
  fichajes: [
    { id: 'a1', hora: '08:00', tipo: '10_1', ubicacion: '1', dias: [1, 2, 3, 4, 5] },
    { id: 'a2', hora: '14:00', tipo: '15_2', ubicacion: '1', dias: [1, 2, 3, 4] },
    { id: 'a3', hora: '14:45', tipo: '15_1', ubicacion: '1', dias: [1, 2, 3, 4] },
    { id: 'a4', hora: '17:30', tipo: '10_2', ubicacion: '1', dias: [1, 2, 3, 4] },
    { id: 'a5', hora: '15:00', tipo: '10_2', ubicacion: '1', dias: [5] },
  ],
  vacaciones: [],
  viajes: [],
  horasReales: {}, // {"2026-12-10": 660} minutos realmente trabajados un día de viaje
  marcasCalendario: {}, // {uid: true|false} corrige a mano si un evento del calendario es viaje
};

// ---------- utilidades ----------

/** Fecha y hora actuales en Madrid: {fecha:'2026-12-14', hora:'08:00', dia:1..7 (lunes=1)} */
export function ahoraMadrid(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const dias = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`, dia: dias[p.weekday] };
}

/** Segundos desde la medianoche de Madrid. */
function segundosMadrid(d = new Date()) {
  const [h, m, s] = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .format(d)
    .split(':')
    .map(Number);
  return h * 3600 + m * 60 + s;
}

function sumarDias(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function leerConfig(env) {
  const c = (await env.FICHAJE.get('config', 'json')) || structuredClone(CONFIG_INICIAL);
  c.viajes ??= [];
  c.vacaciones ??= [];
  c.horasReales ??= {};
  c.marcasCalendario ??= {};
  return c;
}

/** Hora a la que se ficha «Viaje» un día de viaje: la del primer fichaje programado, dentro de 07:00–19:00. */
export function horaViaje(config, dia) {
  const primera = config.fichajes.filter((f) => f.dias.includes(dia)).map((f) => f.hora).sort()[0] || '08:00';
  return primera < VIAJE_DESDE ? VIAJE_DESDE : primera > VIAJE_HASTA ? VIAJE_HASTA : primera;
}

function viajeHoyYaFichado(log, fecha) {
  return log.some((l) => l.ok && l.tipo === VIAJE && l.cuando.startsWith(fecha));
}

async function leerLog(env) {
  return (await env.FICHAJE.get('log', 'json')) || [];
}

async function anotar(env, entradas) {
  const log = await leerLog(env);
  log.unshift(...entradas);
  await env.FICHAJE.put('log', JSON.stringify(log.slice(0, MAX_LOG)));
}

async function avisar(env, titulo, texto, error = false) {
  if (!env.NTFY_TOPIC) return;
  try {
    await fetch(`https://ntfy.sh/${encodeURIComponent(env.NTFY_TOPIC)}`, {
      method: 'POST',
      headers: { Title: titulo, Priority: error ? 'high' : 'default', Tags: error ? 'warning' : 'white_check_mark' },
      body: texto,
    });
  } catch {
    // un aviso fallido no debe romper el fichaje
  }
}

function fechas(lista) {
  return [...new Set((lista || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
}

function validarConfig(c) {
  if (!c || typeof c !== 'object') throw new Error('Configuración vacía');
  const fichajes = Array.isArray(c.fichajes) ? c.fichajes : [];
  if (fichajes.length > 50) throw new Error('Demasiados fichajes programados');
  const limpio = {
    activo: Boolean(c.activo),
    fichajes: fichajes.map((f, i) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.hora)) throw new Error(`Hora no válida en la fila ${i + 1}`);
      if (!TIPOS[f.tipo]) throw new Error(`Tipo no válido en la fila ${i + 1}`);
      const dias = [...new Set((f.dias || []).map(Number))].filter((d) => d >= 1 && d <= 7).sort();
      if (!dias.length) throw new Error(`Elige al menos un día en la fila ${i + 1}`);
      return {
        id: String(f.id || crypto.randomUUID()).slice(0, 40),
        hora: f.hora,
        tipo: f.tipo,
        ubicacion: UBICACIONES[f.ubicacion] ? f.ubicacion : '1',
        dias,
      };
    }),
    vacaciones: fechas(c.vacaciones),
    viajes: fechas(c.viajes),
    horasReales: Object.fromEntries(
      Object.entries(c.horasReales || {})
        .filter(([d, m]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number(m) > 0 && Number(m) <= 24 * 60)
        .map(([d, m]) => [d, Math.round(Number(m))]),
    ),
    marcasCalendario: Object.fromEntries(
      Object.entries(c.marcasCalendario || {})
        .filter(([uid, v]) => uid.length <= 300 && typeof v === 'boolean')
        .slice(0, 500),
    ),
  };
  for (const f of limpio.fichajes) {
    if (f.tipo === VIAJE) throw new Error('El «Viaje» no se programa en el horario: añade el día en «Días de viaje»');
  }
  limpio.fichajes.sort((a, b) => a.hora.localeCompare(b.hora));
  return limpio;
}

/** Ficha con reintentos (inicia sesión de nuevo en cada intento). */
async function ficharConReintentos(env, tipo, ubicacion, intentos = 3) {
  let ultimoError;
  for (let i = 0; i < intentos; i++) {
    try {
      const kb = new KbClient(env.KB_USER, env.KB_PASS);
      await kb.login();
      return await kb.fichar(tipo, ubicacion);
    } catch (e) {
      ultimoError = e;
      // un rechazo explícito del portal no se reintenta (repetirlo podría duplicar fichajes)
      if (String(e.message).startsWith('El portal rechazó')) break;
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
  throw ultimoError;
}

// ---------- tarea programada ----------

// ---------- fichajes sueltos (un día y una hora concretos) ----------

async function leerPuntuales(env) {
  return (await env.FICHAJE.get('puntuales', 'json')) || [];
}

async function guardarPuntuales(env, lista) {
  lista.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  await env.FICHAJE.put('puntuales', JSON.stringify(lista));
}

export function validarPuntual(p, ahora) {
  if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(p.fecha)) throw new Error('Elige el día');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.hora)) throw new Error('Elige la hora');
  if (!TIPOS[p.tipo]) throw new Error('Tipo no válido');
  if (`${p.fecha} ${p.hora}` <= `${ahora.fecha} ${ahora.hora}`) throw new Error('Esa hora ya ha pasado');
  if (p.tipo === VIAJE && (p.hora < VIAJE_DESDE || p.hora > VIAJE_HASTA)) {
    throw new Error('El «Viaje» solo se puede fichar entre las 07:00 y las 19:00');
  }
  return {
    id: crypto.randomUUID(),
    fecha: p.fecha,
    hora: p.hora,
    tipo: p.tipo,
    ubicacion: UBICACIONES[p.ubicacion] ? p.ubicacion : '1',
  };
}

/** Ficha una lista y deja constancia en el registro y en el móvil. */
async function ejecutar(env, ahora, lista, origen) {
  const registros = [];
  for (const f of lista) {
    const base = { cuando: `${ahora.fecha} ${ahora.hora}`, tipo: f.tipo, nombre: TIPOS[f.tipo], origen };
    try {
      const mensaje = await ficharConReintentos(env, f.tipo, f.ubicacion);
      await env.FICHAJE.delete('cache-hoy');
      registros.push({ ...base, ok: true, mensaje });
      await avisar(env, `Fichado: ${TIPOS[f.tipo]}`, `${ahora.hora} · ${mensaje}`);
    } catch (e) {
      registros.push({ ...base, ok: false, mensaje: String(e.message || e) });
      await avisar(
        env,
        `ERROR al fichar ${TIPOS[f.tipo]}`,
        `${ahora.hora} · ${e.message}. Ficha a mano o haz una «Solicitud Fichaje» en el portal.`,
        true,
      );
    }
  }
  if (registros.length) await anotar(env, registros);
}

/**
 * Fichajes sueltos: se fichan en su minuto exacto (nunca después, para no duplicar).
 * No dependen del interruptor del horario ni de los días sin fichar: los has pedido tú para ese día.
 */
async function tickPuntuales(env, ahora) {
  const lista = await leerPuntuales(env);
  if (!lista.length) return;
  const ya = `${ahora.fecha} ${ahora.hora}`;
  const tocan = lista.filter((p) => `${p.fecha} ${p.hora}` === ya);
  const perdidos = lista.filter((p) => `${p.fecha} ${p.hora}` < ya);
  if (!tocan.length && !perdidos.length) return;
  // Se quitan de la lista ANTES de fichar, para que nunca se repitan.
  await guardarPuntuales(env, lista.filter((p) => `${p.fecha} ${p.hora}` > ya));

  const registros = perdidos.map((p) => ({
    cuando: `${p.fecha} ${p.hora}`, tipo: p.tipo, nombre: TIPOS[p.tipo], origen: 'programado', ok: false,
    mensaje: 'No se fichó: el servidor no se ejecutó a esa hora. Ficha a mano o haz una «Solicitud Fichaje».',
  }));
  for (const r of registros) await avisar(env, `NO se fichó ${r.nombre}`, `${r.cuando} · ${r.mensaje}`, true);
  if (registros.length) await anotar(env, registros);
  if (!tocan.length) return;

  if (viajeHoyYaFichado(await leerLog(env), ahora.fecha)) {
    await anotar(env, tocan.map((p) => ({
      cuando: ya, tipo: p.tipo, nombre: TIPOS[p.tipo], origen: 'programado', ok: false,
      mensaje: 'No se fichó: hoy ya se fichó «Viaje» y el manual dice que no se ficha nada más.',
    })));
    return;
  }
  await ejecutar(env, ahora, tocan, 'programado');
}

async function tick(env, cuando = new Date()) {
  const ahora = ahoraMadrid(cuando);
  await tickPuntuales(env, ahora);

  const config = await leerConfig(env);
  if (!config.activo || config.vacaciones.includes(ahora.fecha)) return;

  // Si hoy ya se fichó «Viaje» (a mano o automático) no se ficha nada más.
  if (viajeHoyYaFichado(await leerLog(env), ahora.fecha)) return;

  // Solo se mira el calendario si este minuto hay algo que fichar.
  const algoAhora =
    horaViaje(config, ahora.dia) === ahora.hora ||
    config.fichajes.some((f) => f.hora === ahora.hora && f.dias.includes(ahora.dia));
  if (!algoAhora) return;

  let tocan;
  if (await esDiaDeViaje(env, config, ahora.fecha)) {
    // Día de viaje: solo el botón «Viaje», una vez.
    tocan = horaViaje(config, ahora.dia) === ahora.hora ? [{ tipo: VIAJE, ubicacion: '1' }] : [];
  } else {
    tocan = config.fichajes.filter((f) => f.hora === ahora.hora && f.dias.includes(ahora.dia));
  }
  if (!tocan.length) return;
  await ejecutar(env, ahora, tocan, 'automático');
}

// ---------- datos del portal (con caché) ----------

async function conCache(env, clave, segundos, refrescar, calcular) {
  if (!refrescar) {
    const c = await env.FICHAJE.get(clave, 'json');
    if (c) return c;
  }
  const valor = await calcular();
  await env.FICHAJE.put(clave, JSON.stringify(valor), { expirationTtl: Math.max(60, segundos) });
  return valor;
}

/** Fichajes de hoy tal como están en el portal. */
async function datosHoy(env, refrescar = false) {
  const { fecha } = ahoraMadrid();
  return conCache(env, 'cache-hoy', CACHE_HOY, refrescar, async () => {
    const kb = new KbClient(env.KB_USER, env.KB_PASS);
    await kb.login();
    const [dia] = await kb.fichajes(fecha, fecha);
    return { fecha, dia: dia?.fecha === fecha ? dia : null, leido: Date.now() };
  });
}

/** Resumen de hoy calculado al momento (el tiempo corre aunque los datos vengan de la caché). */
async function hoy(env, refrescar = false) {
  const datos = await datosHoy(env, refrescar);
  const ahora = new Date();
  const horas = await env.FICHAJE.get('cache-horas', 'json');
  const teoricasDefecto = horas?.teoricasHabituales ?? 485;
  return {
    fecha: datos.fecha,
    ahora: ahora.getTime(),
    leido: datos.leido,
    ...resumenHoy(datos.dia, segundosMadrid(ahora), ahora.getTime(), teoricasDefecto),
  };
}

/** Saldos, solicitudes de horas extras y horas hechas sin contar. */
async function horas(env, refrescar = false) {
  const config = await leerConfig(env);
  const datos = await conCache(env, 'cache-horas', CACHE_HORAS, refrescar, async () => {
    const { fecha } = ahoraMadrid();
    const kb = new KbClient(env.KB_USER, env.KB_PASS);
    await kb.login();
    const saldos = await kb.saldos();
    const desde = sumarDias(fecha, -40);
    const dias = await kb.fichajes(desde, fecha);
    const bolsa = await kb.bolsa(desde, sumarDias(fecha, -1));
    const solicitudes = await kb.horasExtras(sumarDias(fecha, -365), fecha);
    const teoricas = dias.map((d) => d.teoricas).filter((t) => t != null);
    return {
      saldos,
      dias,
      bolsa,
      solicitudes,
      teoricasHabituales: teoricas.length ? teoricas[teoricas.length - 1] : 485,
      leido: Date.now(),
      hoy: fecha,
    };
  });
  const pendientes = datos.solicitudes.filter((s) => !/acept|rechaz|denegad|anulad/i.test(s.estado));
  const rechazadas = datos.solicitudes.filter((s) => /rechaz|denegad/i.test(s.estado)).slice(0, 5);
  const sinContar = horasSinContar({
    bolsa: datos.bolsa,
    dias: datos.dias,
    solicitudes: datos.solicitudes,
    horasReales: config.horasReales,
    hoy: datos.hoy,
  });
  return {
    saldos: datos.saldos,
    pendientes,
    totalPendiente: pendientes.reduce((a, s) => a + s.minutos, 0),
    rechazadas,
    ultimas: datos.solicitudes.slice(0, 5),
    sinContar,
    totalSinContar: sinContar.reduce((a, d) => a + d.sinPedir, 0),
    horasReales: config.horasReales,
    leido: datos.leido,
  };
}

// ---------- calendario ----------

/** Descarga y lee el calendario (1 h de caché; si falla, usa la última copia buena). */
async function eventosCalendario(env, refrescar = false) {
  if (!env.ICAL_URL) return null;
  if (!refrescar) {
    const c = await env.FICHAJE.get('cache-cal', 'json');
    if (c) return c;
  }
  try {
    const url = env.ICAL_URL.trim().replace(/^webcal:\/\//i, 'https://');
    const r = await fetch(url, { headers: { 'User-Agent': 'fichaje-automatico' } });
    if (!r.ok) throw new Error(`El calendario respondió ${r.status}`);
    const texto = await r.text();
    if (!texto.includes('BEGIN:VCALENDAR')) throw new Error('El enlace no es un calendario .ics');
    const datos = { eventos: leerIcs(texto), leido: Date.now() };
    await env.FICHAJE.put('cache-cal', JSON.stringify(datos), { expirationTtl: CACHE_CAL });
    await env.FICHAJE.put('cal-respaldo', JSON.stringify(datos));
    return datos;
  } catch (e) {
    const respaldo = await env.FICHAJE.get('cal-respaldo', 'json');
    if (respaldo) return { ...respaldo, error: String(e.message || e) };
    throw e;
  }
}

/** ¿Es día de viaje? Lo marcado a mano en el panel o un viaje del calendario. */
async function esDiaDeViaje(env, config, fecha) {
  if (config.viajes.includes(fecha)) return true;
  try {
    const cal = await eventosCalendario(env);
    if (!cal) return false;
    return diasDeViaje(clasificar(cal.eventos, { desde: fecha, hasta: fecha, marcas: config.marcasCalendario })).includes(fecha);
  } catch (e) {
    await avisar(env, 'No se pudo leer el calendario', `${e.message}. Hoy se usa solo la lista de días de viaje del panel.`, true);
    return false;
  }
}

async function calendario(env, refrescar = false) {
  if (!env.ICAL_URL) return { configurado: false, eventos: [] };
  const config = await leerConfig(env);
  const { fecha } = ahoraMadrid();
  const cal = await eventosCalendario(env, refrescar);
  const eventos = clasificar(cal.eventos, { desde: sumarDias(fecha, -45), hasta: sumarDias(fecha, 120), marcas: config.marcasCalendario });
  const horasCache = await env.FICHAJE.get('cache-horas', 'json');
  const porDia = Object.fromEntries((horasCache?.dias || []).map((d) => [d.fecha, d]));
  return {
    configurado: true,
    leido: cal.leido,
    error: cal.error || null,
    hoy: fecha,
    eventos: eventos.map((e) => {
      // Contraste con el portal: qué días del viaje ya pasados tienen fichado «Viajes».
      const dias = [];
      if (e.viaje) {
        for (let d = e.inicio, n = 0; d <= e.fin && d < fecha && n < 60; d = sumarDias(d, 1), n++) {
          const p = porDia[d];
          if (!p) continue;
          dias.push({ fecha: d, viajeFichado: p.fichajes.some((f) => /viaje/i.test(f.incidencia)), ordinarias: p.ordinarias, real: config.horasReales[d] ?? null });
        }
      }
      return { ...e, dias };
    }),
    diasViaje: diasDeViaje(eventos),
  };
}

// ---------- API y panel ----------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function pinCorrecto(env, pin) {
  if (!env.PANEL_PIN) return true; // sin secreto PANEL_PIN el panel es abierto
  const a = new TextEncoder().encode(String(pin || ''));
  const b = new TextEncoder().encode(String(env.PANEL_PIN || ''));
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
  return diff === 0;
}

async function api(request, env, ruta) {
  if (!pinCorrecto(env, request.headers.get('x-pin'))) {
    await new Promise((r) => setTimeout(r, 1500)); // frena intentos a ciegas
    return json({ error: 'Clave incorrecta' }, 401);
  }
  if (!env.KB_USER || !env.KB_PASS) return json({ error: 'Faltan los secretos KB_USER / KB_PASS' }, 500);

  try {
    if (ruta === '/api/estado' && request.method === 'GET') {
      return json({
        config: await leerConfig(env),
        puntuales: await leerPuntuales(env),
        log: await leerLog(env),
        viajeHecho: viajeHoyYaFichado(await leerLog(env), ahoraMadrid().fecha),
        tipos: TIPOS,
        ubicaciones: UBICACIONES,
        ahora: ahoraMadrid(),
        avisos: Boolean(env.NTFY_TOPIC),
        conClave: Boolean(env.PANEL_PIN),
        calendario: Boolean(env.ICAL_URL),
      });
    }
    if (ruta === '/api/puntuales' && request.method === 'POST') {
      const lista = await leerPuntuales(env);
      if (lista.length >= 100) return json({ error: 'Demasiados fichajes programados' }, 400);
      let nuevo;
      try { nuevo = validarPuntual(await request.json(), ahoraMadrid()); } catch (e) { return json({ error: e.message }, 400); }
      const repetido = lista.find((p) => p.fecha === nuevo.fecha && p.hora === nuevo.hora && p.tipo === nuevo.tipo);
      if (repetido) return json({ error: 'Ese fichaje ya está programado' }, 400);
      lista.push(nuevo);
      await guardarPuntuales(env, lista);
      return json({ ok: true, puntuales: lista });
    }
    if (ruta === '/api/puntuales' && request.method === 'DELETE') {
      const id = new URL(request.url).searchParams.get('id');
      const lista = (await leerPuntuales(env)).filter((p) => p.id !== id);
      await guardarPuntuales(env, lista);
      return json({ ok: true, puntuales: lista });
    }
    if (ruta === '/api/config' && request.method === 'PUT') {
      const config = validarConfig(await request.json());
      await env.FICHAJE.put('config', JSON.stringify(config));
      return json({ ok: true, config });
    }
    if (ruta === '/api/fichar' && request.method === 'POST') {
      const { tipo, ubicacion } = await request.json();
      if (!TIPOS[tipo]) return json({ error: 'Tipo no válido' }, 400);
      const ahora = ahoraMadrid();
      if (tipo === VIAJE) {
        if (ahora.hora < VIAJE_DESDE || ahora.hora > VIAJE_HASTA) {
          return json({ error: 'El «Viaje» solo se puede fichar entre las 07:00 y las 19:00' }, 400);
        }
        if (viajeHoyYaFichado(await leerLog(env), ahora.fecha)) {
          return json({ error: 'Hoy ya se fichó «Viaje»: el manual indica pulsarlo una sola vez' }, 400);
        }
      }
      const base = { cuando: `${ahora.fecha} ${ahora.hora}`, tipo, nombre: TIPOS[tipo], origen: 'manual' };
      try {
        const kb = new KbClient(env.KB_USER, env.KB_PASS);
        await kb.login();
        const mensaje = await kb.fichar(tipo, ubicacion);
        await env.FICHAJE.delete('cache-hoy');
        await anotar(env, [{ ...base, ok: true, mensaje }]);
        return json({ ok: true, mensaje });
      } catch (e) {
        await anotar(env, [{ ...base, ok: false, mensaje: String(e.message || e) }]);
        throw e;
      }
    }
    const refrescar = new URL(request.url).searchParams.has('refrescar');
    if (ruta === '/api/calendario' && request.method === 'GET') return json(await calendario(env, refrescar));
    if (ruta === '/api/hoy' && request.method === 'GET') return json(await hoy(env, refrescar));
    if (ruta === '/api/horas' && request.method === 'GET') return json(await horas(env, refrescar));
    if (ruta === '/api/widget' && request.method === 'GET') {
      const h = await hoy(env);
      const cache = await env.FICHAJE.get('cache-horas', 'json');
      return json({
        fecha: h.fecha,
        ahora: h.ahora,
        estado: h.estado,
        teoricas: h.teoricas,
        trabajado: h.trabajado,
        restante: h.restante,
        exceso: h.exceso,
        salida: h.salida,
        comido: h.comido,
        entrada: h.fichajes.find((f) => f.es === 'E')?.hora.slice(0, 5) ?? null,
        fichajes: h.fichajes.slice(-8).map((f) => ({ hora: f.hora.slice(0, 5), es: f.es, incidencia: f.incidencia })),
        bolsa: cache?.saldos?.flexible ?? null,
        extras: cache?.saldos?.extras ?? null,
      });
    }
    if (ruta === '/api/historial' && request.method === 'GET') {
      const kb = new KbClient(env.KB_USER, env.KB_PASS);
      await kb.login();
      return json({ filas: await kb.historial() });
    }
    if (ruta === '/api/probar-aviso' && request.method === 'POST') {
      if (!env.NTFY_TOPIC) return json({ error: 'No hay NTFY_TOPIC configurado' }, 400);
      await avisar(env, 'Prueba de aviso', 'Los avisos de fichaje llegan a este móvil.');
      return json({ ok: true });
    }
    return json({ error: 'No encontrado' }, 404);
  } catch (e) {
    return json({ error: String(e.message || e) }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request, env, url.pathname);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(PANEL_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex',
          'Content-Security-Policy': "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
        },
      });
    }
    const estatico = ESTATICOS[url.pathname];
    if (estatico) {
      const bytes = Uint8Array.from(atob(estatico.base64), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { 'Content-Type': estatico.tipo, 'Cache-Control': 'public, max-age=86400' } });
    }
    return new Response('No encontrado', { status: 404 });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env, new Date(event.scheduledTime)));
  },
};

export { tick, validarConfig, CONFIG_INICIAL };
