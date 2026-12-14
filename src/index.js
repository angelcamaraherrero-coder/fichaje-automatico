// Worker de Cloudflare: panel web + fichaje automático cada minuto.
//
// Secretos (npx wrangler secret put NOMBRE):
//   KB_USER     usuario del portal
//   KB_PASS     contraseña del portal
//   PANEL_PIN   clave para entrar al panel (usa una larga)
//   NTFY_TOPIC  (opcional) tema de ntfy.sh para recibir avisos en el móvil
//
// Almacenamiento: KV "FICHAJE" con las claves "config" y "log".

import { KbClient, TIPOS, UBICACIONES } from './kb.js';
import { PANEL_HTML } from './panel.js';

const ZONA = 'Europe/Madrid';
const MAX_LOG = 100;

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
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const dias = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`, dia: dias[p.weekday] };
}

async function leerConfig(env) {
  return (await env.FICHAJE.get('config', 'json')) || structuredClone(CONFIG_INICIAL);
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
    vacaciones: [...new Set((c.vacaciones || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort(),
  };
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

async function tick(env, cuando = new Date()) {
  const ahora = ahoraMadrid(cuando);
  const config = await leerConfig(env);
  if (!config.activo || config.vacaciones.includes(ahora.fecha)) return;

  const tocan = config.fichajes.filter((f) => f.hora === ahora.hora && f.dias.includes(ahora.dia));
  if (!tocan.length) return;

  const registros = [];
  for (const f of tocan) {
    const base = { cuando: `${ahora.fecha} ${ahora.hora}`, tipo: f.tipo, nombre: TIPOS[f.tipo], origen: 'automático' };
    try {
      const mensaje = await ficharConReintentos(env, f.tipo, f.ubicacion);
      registros.push({ ...base, ok: true, mensaje });
      await avisar(env, `Fichado: ${TIPOS[f.tipo]}`, `${ahora.hora} · ${mensaje}`);
    } catch (e) {
      registros.push({ ...base, ok: false, mensaje: String(e.message || e) });
      await avisar(env, `ERROR al fichar ${TIPOS[f.tipo]}`, `${ahora.hora} · ${e.message}. Ficha a mano.`, true);
    }
  }
  await anotar(env, registros);
}

// ---------- API y panel ----------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function pinCorrecto(env, pin) {
  const a = new TextEncoder().encode(String(pin || ''));
  const b = new TextEncoder().encode(String(env.PANEL_PIN || ''));
  if (!b.length) return false;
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
        log: await leerLog(env),
        tipos: TIPOS,
        ubicaciones: UBICACIONES,
        ahora: ahoraMadrid(),
        avisos: Boolean(env.NTFY_TOPIC),
      });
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
      const base = { cuando: `${ahora.fecha} ${ahora.hora}`, tipo, nombre: TIPOS[tipo], origen: 'manual' };
      try {
        const kb = new KbClient(env.KB_USER, env.KB_PASS);
        await kb.login();
        const mensaje = await kb.fichar(tipo, ubicacion);
        await anotar(env, [{ ...base, ok: true, mensaje }]);
        return json({ ok: true, mensaje });
      } catch (e) {
        await anotar(env, [{ ...base, ok: false, mensaje: String(e.message || e) }]);
        throw e;
      }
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
    return new Response('No encontrado', { status: 404 });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env, new Date(event.scheduledTime)));
  },
};

export { tick, validarConfig, CONFIG_INICIAL };
