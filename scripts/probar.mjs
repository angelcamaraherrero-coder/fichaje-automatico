// Prueba sin fichar: inicia sesión y muestra los fichajes de hoy.
// Uso: KB_USER=... KB_PASS=... node scripts/probar.mjs
import { KbClient, TIPOS } from '../src/kb.js';

const { KB_USER, KB_PASS } = process.env;
if (!KB_USER || !KB_PASS) {
  console.error('Faltan KB_USER y KB_PASS');
  process.exit(1);
}
const kb = new KbClient(KB_USER, KB_PASS);
await kb.login();
console.log('Login correcto.');
const filas = await kb.historial();
console.log(filas.length ? filas : 'Sin fichajes hoy.');

// Fichar de verdad solo si se pide expresamente: node scripts/probar.mjs --fichar 10_1
const i = process.argv.indexOf('--fichar');
if (i > 0) {
  const tipo = process.argv[i + 1];
  console.log(`Fichando ${TIPOS[tipo] ?? tipo}...`);
  console.log(await kb.fichar(tipo, process.argv[i + 2] || '1'));
}
