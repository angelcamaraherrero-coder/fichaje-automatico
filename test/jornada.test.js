import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ordinarias, resumenHoy, horasSinContar, calcularDia } from '../src/jornada.js';

const dias = JSON.parse(readFileSync(new URL('./dias-reales.json', import.meta.url)));
const f = (s) => s.split(' ').map((x) => { const [hora, es, inc = ''] = x.split('|'); return { hora, es, incidencia: inc }; });

test('las ordinarias calculadas coinciden con las del portal en todos los días reales', () => {
  assert.ok(dias.length >= 40);
  for (const d of dias) assert.equal(ordinarias(d.fichajes, d.teoricas), d.ordinarias, d.fecha);
});

test('comida mínima de 30 min, descansos no cuentan, redondeo al minuto', () => {
  // 08:05–16:35 (8:30) - comida 20→30 - descanso 15 = 7:45
  assert.equal(ordinarias(f('08:05:00|E 10:30:00|S|Descansos 10:45:00|E|Descansos 13:00:00|S|Comida 13:20:00|E|Comida 16:35:00|S'), 485), 465);
  // permiso retribuido cuenta
  assert.equal(ordinarias(f('07:59:59|E 08:00:00|S|Horas Día Libre Disposición 16:00:00|E 16:00:01|S'), 485), 480);
});

test('resumen de hoy: restante, salida estimada y pausa', () => {
  const ahoraMs = Date.UTC(2026, 11, 21, 11, 0, 0);
  const dia = { teoricas: 485, fichajes: f('07:10:00|E') };
  const r = resumenHoy(dia, 12 * 3600, ahoraMs); // 12:00 en Madrid
  assert.equal(r.trabajado, 290);
  assert.equal(r.restante, 195);
  assert.equal(r.estado, 'trabajando');
  assert.equal(r.salida, ahoraMs + 195 * 60000);
  assert.equal(r.comido, false);

  const enComida = resumenHoy({ teoricas: 485, fichajes: f('07:10:00|E 13:00:00|S|Comida') }, 13 * 3600 + 600, ahoraMs);
  assert.equal(enComida.estado, 'pausa');
  assert.equal(enComida.trabajado, 350);
  assert.equal(enComida.salida, null);

  const hecho = resumenHoy({ teoricas: 480, fichajes: f('07:00:00|E 16:00:00|S') }, 17 * 3600, ahoraMs);
  assert.equal(hecho.restante, 0);
  assert.equal(hecho.exceso, 60);

  const viaje = resumenHoy({ teoricas: 485, fichajes: f('07:00:00|S|Viajes') }, 9 * 3600, ahoraMs);
  assert.equal(viaje.viaje, true);
  assert.equal(viaje.restante, 0);

  assert.equal(resumenHoy(null, 9 * 3600, ahoraMs, 480).estado, 'sin-fichar');
  assert.equal(calcularDia([], null).trabajado, 0);
});

test('horas sin contar: portal, estimadas recientes, viajes y lo ya pedido', () => {
  const r = horasSinContar({
    hoy: '2026-12-21',
    bolsa: [
      { fecha: '2026-12-17', exceso: 1, estado: 'Horas no solicitadas' },
      { fecha: '2026-12-18', exceso: 75, estado: 'Horas no solicitadas' },
      { fecha: '2026-12-19', exceso: 0, estado: '' },
    ],
    dias: [
      { fecha: '2026-12-18', teoricas: 485, fichajes: f('07:12:00|E 16:32:00|S') },
      { fecha: '2026-12-20', teoricas: 485, fichajes: f('07:00:00|E 17:00:00|S') }, // aún sin calcular: 10h - 8:05
      { fecha: '2026-12-21', teoricas: 485, fichajes: f('07:00:00|E') }, // hoy no cuenta
    ],
    solicitudes: [
      { fecha: '2026-12-18', minutos: 60, estado: 'Pendiente' },
      { fecha: '2026-12-17', minutos: 1, estado: 'Rechazado' },
    ],
    horasReales: { '2026-12-10': 660 },
  });
  assert.deepEqual(r.map((d) => [d.fecha, d.sinPedir, d.origen]), [
    ['2026-12-20', 115, 'estimado'],
    ['2026-12-18', 15, 'portal'],
    ['2026-12-17', 1, 'portal'],
    ['2026-12-10', 175, 'viaje'],
  ]);
});
