// Pruebas con un portal simulado: nunca se conecta al portal real.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { tick, validarConfig, ahoraMadrid, horaViaje } from '../src/index.js';

// --- KV en memoria ---
function kv() {
  const m = new Map();
  return {
    async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}

// --- portal simulado ---
let llamadas;
let respuestaFichaje;
beforeEach(() => {
  llamadas = [];
  respuestaFichaje = '0|Fichaje realizado correctamente';
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    llamadas.push({ url: u, method: init.method || 'GET', body: init.body });
    const h = (extra = {}) => new Headers(extra);
    if (u.endsWith('/inc/procesa_dao.php')) {
      return new Response('', { status: 302, headers: h({ location: '../gest/index.php', 'set-cookie': 'sec_session_id=abc; path=/' }) });
    }
    if (u.endsWith('/common/save_elem.php')) return new Response('\r\n' + respuestaFichaje, { status: 200 });
    if (u.includes('ntfy.sh')) return new Response('ok');
    return new Response('<html></html>', { status: 200, headers: h({ 'set-cookie': 'sec_session_id=xyz; path=/' }) });
  };
});

const env = () => ({ FICHAJE: kv(), KB_USER: 'u', KB_PASS: 'secreta', PANEL_PIN: 'clave-larga' });
// Lunes 14-12-2026 08:00 en Madrid = 07:00 UTC (invierno)
const LUNES_8 = new Date('2026-12-14T07:00:00Z');

async function conConfig(e, config) {
  await e.FICHAJE.put('config', JSON.stringify(validarConfig(config)));
}
const fichajes = () => llamadas.filter((l) => l.url.endsWith('save_elem.php'));

test('hora de Madrid con cambio de horario', () => {
  assert.deepEqual(ahoraMadrid(LUNES_8), { fecha: '2026-12-14', hora: '08:00', dia: 1 });
  assert.equal(ahoraMadrid(new Date('2026-07-01T06:30:00Z')).hora, '08:30'); // verano UTC+2
});

test('ficha a la hora programada con el JSON que espera el portal', async () => {
  const e = env();
  await conConfig(e, { activo: true, fichajes: [{ hora: '08:00', tipo: '10_1', ubicacion: '2', dias: [1] }] });
  await tick(e, LUNES_8);
  assert.equal(fichajes().length, 1);
  assert.deepEqual(JSON.parse(fichajes()[0].body), {
    op: 5, sub: 37, tipo_incidencia: '10_1', informacion_adicional: '', id_centros: '', id_ubicacion_fichaje: '2',
  });
  const log = await e.FICHAJE.get('log', 'json');
  assert.equal(log[0].ok, true);
  assert.equal(log[0].mensaje, 'Fichaje realizado correctamente');
});

test('el login envía el SHA-512 de la contraseña y nunca la contraseña', async () => {
  const e = env();
  await conConfig(e, { activo: true, fichajes: [{ hora: '08:00', tipo: '10_1', dias: [1] }] });
  await tick(e, LUNES_8);
  const login = new URLSearchParams(llamadas.find((l) => l.url.endsWith('procesa_dao.php')).body);
  assert.equal(login.get('password'), '');
  assert.match(login.get('p'), /^[0-9a-f]{128}$/);
  assert.ok(!String(login).includes('secreta'));
});

test('no ficha si está en pausa, en otro día, otra hora o en vacaciones', async () => {
  const base = { fichajes: [{ hora: '08:00', tipo: '10_1', dias: [1] }] };
  for (const [config, cuando] of [
    [{ ...base, activo: false }, LUNES_8],
    [{ ...base, activo: true }, new Date('2026-12-15T07:00:00Z')], // martes
    [{ ...base, activo: true }, new Date('2026-12-14T07:01:00Z')], // 08:01
    [{ ...base, activo: true, vacaciones: ['2026-12-14'] }, LUNES_8],
  ]) {
    const e = env();
    await conConfig(e, config);
    await tick(e, cuando);
  }
  assert.equal(fichajes().length, 0);
});

test('si el portal rechaza el fichaje no reintenta y lo anota como error', async () => {
  const e = env();
  respuestaFichaje = '1|Accion no valida';
  await conConfig(e, { activo: true, fichajes: [{ hora: '08:00', tipo: '10_2', dias: [1] }] });
  await tick(e, LUNES_8);
  assert.equal(fichajes().length, 1);
  const log = await e.FICHAJE.get('log', 'json');
  assert.equal(log[0].ok, false);
  assert.match(log[0].mensaje, /Accion no valida/);
});

test('validación del horario', () => {
  assert.throws(() => validarConfig({ fichajes: [{ hora: '25:00', tipo: '10_1', dias: [1] }] }), /Hora no válida/);
  assert.throws(() => validarConfig({ fichajes: [{ hora: '08:00', tipo: '99_9', dias: [1] }] }), /Tipo no válido/);
  assert.throws(() => validarConfig({ fichajes: [{ hora: '08:00', tipo: '10_1', dias: [] }] }), /al menos un día/);
  const c = validarConfig({ activo: 1, fichajes: [{ hora: '17:00', tipo: '10_2', dias: [5, 1, 1] }, { hora: '08:00', tipo: '10_1', dias: [1] }], vacaciones: ['2026-12-24', 'x'] });
  assert.deepEqual(c.fichajes.map((f) => f.hora), ['08:00', '17:00']);
  assert.deepEqual(c.fichajes[1].dias, [1, 5]);
  assert.deepEqual(c.vacaciones, ['2026-12-24']);
});

test('la API exige la clave del panel', async () => {
  const e = env();
  const mal = await worker.fetch(new Request('https://x/api/estado', { headers: { 'x-pin': 'nop' } }), e);
  assert.equal(mal.status, 401);
  const bien = await worker.fetch(new Request('https://x/api/estado', { headers: { 'x-pin': 'clave-larga' } }), e);
  assert.equal(bien.status, 200);
  const d = await bien.json();
  assert.equal(d.config.activo, false); // empieza en pausa
  const html = await worker.fetch(new Request('https://x/'), e);
  assert.ok(!(await html.text()).includes('secreta'));
});

// ---- Viajes (manual: un solo «Viaje», de 07:00 a 19:00, y nada más ese día) ----
const HORARIO = [
  { hora: '08:00', tipo: '10_1', dias: [1] },
  { hora: '17:30', tipo: '10_2', dias: [1] },
];
const minuto = (hhmm) => new Date(`2026-12-14T${String(Number(hhmm.slice(0, 2)) - 1).padStart(2, '0')}:${hhmm.slice(3)}:00Z`);

test('día de viaje: solo ficha «Viaje» a la hora del primer fichaje', async () => {
  const e = env();
  await conConfig(e, { activo: true, fichajes: HORARIO, viajes: ['2026-12-14'] });
  await tick(e, minuto('08:00'));
  await tick(e, minuto('17:30'));
  assert.equal(fichajes().length, 1);
  assert.equal(JSON.parse(fichajes()[0].body).tipo_incidencia, '32_2');
});

test('la hora del viaje se ajusta a 07:00–19:00', () => {
  const c = (hora) => validarConfig({ fichajes: [{ hora, tipo: '10_1', dias: [1] }] });
  assert.equal(horaViaje(c('06:30'), 1), '07:00');
  assert.equal(horaViaje(c('09:15'), 1), '09:15');
  assert.equal(horaViaje(c('20:00'), 1), '19:00');
  assert.equal(horaViaje(c('09:15'), 6), '08:00'); // sin horario ese día
});

test('tras fichar «Viaje» a mano no se ficha nada más ese día', async () => {
  const e = env();
  await conConfig(e, { activo: true, fichajes: HORARIO });
  await e.FICHAJE.put('log', JSON.stringify([{ cuando: '2026-12-14 10:00', tipo: '32_2', ok: true }]));
  await tick(e, minuto('17:30'));
  assert.equal(fichajes().length, 0);
  // al día siguiente vuelve a la normalidad
  await tick(e, new Date('2026-12-21T07:00:00Z'));
  assert.equal(fichajes().length, 1);
});

test('el «Viaje» no se puede programar en el horario', () => {
  assert.throws(() => validarConfig({ fichajes: [{ hora: '08:00', tipo: '32_2', dias: [1] }] }), /Días de viaje/);
});

test('sin el secreto PANEL_PIN el panel no pide clave', async () => {
  const e = env();
  delete e.PANEL_PIN;
  const r = await worker.fetch(new Request('https://x/api/estado'), e);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).conClave, false);
});

test('las horas reales de viaje se validan', () => {
  const c = validarConfig({ fichajes: [], horasReales: { '2026-12-10': 660, x: 5, '2026-12-11': 99999 } });
  assert.deepEqual(c.horasReales, { '2026-12-10': 660 });
});

test('fichaje suelto: se ficha ese día a esa hora, una vez, aunque el horario esté en pausa', async () => {
  const e = { ...env(), PANEL_PIN: undefined };
  await conConfig(e, { activo: false, fichajes: [] });
  const ahora = new Date();
  // Programar mediante la API un fichaje en el futuro y comprobar que se guarda
  const r = await worker.fetch(new Request('https://x/api/puntuales', { method: 'POST', body: JSON.stringify({ fecha: '2099-01-01', hora: '17:30', tipo: '10_2' }) }), e);
  assert.equal(r.status, 200);
  const pasado = await worker.fetch(new Request('https://x/api/puntuales', { method: 'POST', body: JSON.stringify({ fecha: '2020-01-01', hora: '17:30', tipo: '10_2' }) }), e);
  assert.equal(pasado.status, 400);
  assert.ok(ahora);

  // Simular uno para el lunes 14-12-2026 a las 17:30
  await e.FICHAJE.put('puntuales', JSON.stringify([{ id: 'p1', fecha: '2026-12-14', hora: '17:30', tipo: '10_2', ubicacion: '1' }]));
  await tick(e, new Date('2026-12-14T16:29:00Z')); // 17:29
  assert.equal(fichajes().length, 0);
  await tick(e, new Date('2026-12-14T16:30:00Z')); // 17:30
  await tick(e, new Date('2026-12-14T16:31:00Z')); // 17:31: no se repite
  assert.equal(fichajes().length, 1);
  assert.equal(JSON.parse(fichajes()[0].body).tipo_incidencia, '10_2');
  assert.deepEqual(await e.FICHAJE.get('puntuales', 'json'), []);
  assert.equal((await e.FICHAJE.get('log', 'json'))[0].origen, 'programado');
});

test('fichaje suelto perdido: no se ficha tarde, se avisa', async () => {
  const e = env();
  await e.FICHAJE.put('puntuales', JSON.stringify([{ id: 'p1', fecha: '2026-12-14', hora: '17:30', tipo: '10_2', ubicacion: '1' }]));
  await tick(e, new Date('2026-12-14T16:45:00Z')); // 17:45
  assert.equal(fichajes().length, 0);
  const log = await e.FICHAJE.get('log', 'json');
  assert.equal(log[0].ok, false);
  assert.deepEqual(await e.FICHAJE.get('puntuales', 'json'), []);
});
