import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerIcs, clasificar, diasDeViaje } from '../src/calendario.js';
import worker, { tick, validarConfig } from '../src/index.js';

const ICS = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT', 'UID:viaje-1', 'SUMMARY:Viaje Ma', 'DTSTART;VALUE=DATE:20261214', 'DTEND;VALUE=DATE:20261217', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:cena-1', 'SUMMARY:Cena de empresa', 'DTSTART;VALUE=DATE:20261218', 'DTEND;VALUE=DATE:20261219', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:reu-1', 'SUMMARY:Reunión', 'DTSTART;TZID=Europe/Madrid:20261221T100000', 'DTEND;TZID=Europe/Madrid:20261221T110000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:anulado', 'SUMMARY:Viaje anulado', 'STATUS:CANCELLED', 'DTSTART;VALUE=DATE:20261222', 'DTEND;VALUE=DATE:20261223', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:largo', 'SUMMARY:Visita a cliente\\, Madrid y ', ' Zaragoza', 'DTSTART;VALUE=DATE:20270111', 'DTEND;VALUE=DATE:20270112', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('lee el .ics: todo el día del día tal al cual, sin cancelados', () => {
  const ev = leerIcs(ICS);
  assert.deepEqual(ev.map((e) => e.uid), ['viaje-1', 'cena-1', 'reu-1', 'largo']);
  assert.equal(ev[0].inicio, '2026-12-14');
  assert.equal(ev[0].fin, '2026-12-16'); // DTEND es el día siguiente al último
  assert.equal(ev[2].hora, '10:00');
  assert.equal(ev[3].titulo, 'Visita a cliente, Madrid y Zaragoza');
});

test('viaje = todo el día salvo cenas y similares; se puede corregir a mano', () => {
  const ev = leerIcs(ICS);
  let c = clasificar(ev, { desde: '2026-12-01', hasta: '2027-01-31' });
  assert.deepEqual(diasDeViaje(c), ['2026-12-14', '2026-12-15', '2026-12-16', '2027-01-11']);
  c = clasificar(ev, { desde: '2026-12-01', hasta: '2027-01-31', marcas: { largo: false, 'cena-1': true } });
  assert.deepEqual(diasDeViaje(c), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-18']);
});

function kv() {
  const m = new Map();
  return {
    async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}

test('un día de viaje del calendario solo ficha «Viaje»', async () => {
  const llamadas = [];
  let calendarioPedido = 0;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    llamadas.push({ url: u, body: init.body });
    if (u.startsWith('https://p01-caldav.icloud.com/')) { calendarioPedido++; return new Response(ICS); }
    if (u.endsWith('/inc/procesa_dao.php')) return new Response('', { status: 302, headers: { location: '../gest/index.php', 'set-cookie': 'sec_session_id=a' } });
    if (u.endsWith('/common/save_elem.php')) return new Response('0|ok');
    return new Response('<html></html>');
  };
  const e = { FICHAJE: kv(), KB_USER: 'u', KB_PASS: 'p', ICAL_URL: 'webcal://p01-caldav.icloud.com/published/2/xyz' };
  await e.FICHAJE.put('config', JSON.stringify(validarConfig({ activo: true, fichajes: [{ hora: '08:00', tipo: '10_1', dias: [1, 2, 3, 4, 5] }] })));
  await tick(e, new Date('2026-12-15T06:59:00Z')); // 07:59: nada que hacer, ni mira el calendario
  assert.equal(calendarioPedido, 0);
  await tick(e, new Date('2026-12-15T07:00:00Z')); // martes 08:00, dentro del viaje
  const fichados = llamadas.filter((l) => l.url.endsWith('save_elem.php')).map((l) => JSON.parse(l.body).tipo_incidencia);
  assert.deepEqual(fichados, ['32_2']);
  assert.equal(calendarioPedido, 1);

  // La API devuelve el calendario y los días de viaje
  const r = await worker.fetch(new Request('https://x/api/calendario'), e);
  const d = await r.json();
  assert.equal(d.configurado, true);
  assert.ok(Array.isArray(d.eventos) && Array.isArray(d.diasViaje));
});
