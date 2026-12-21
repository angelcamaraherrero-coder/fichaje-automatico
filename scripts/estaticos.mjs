// Genera src/estaticos.js con los ficheros de public/ (icono y manifiesto) dentro del código.
// Ejecuta: node scripts/estaticos.mjs   (después de cambiar algo en public/)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const TIPOS = { '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const ficheros = {};
for (const f of readdirSync('public')) {
  const ext = f.slice(f.lastIndexOf('.'));
  if (!TIPOS[ext]) continue;
  ficheros['/' + f] = { tipo: TIPOS[ext], base64: readFileSync('public/' + f).toString('base64') };
}
writeFileSync('src/estaticos.js', '// Generado por scripts/estaticos.mjs: no editar a mano.\nexport const ESTATICOS = ' + JSON.stringify(ficheros, null, 1) + ';\n');
console.log(Object.keys(ficheros).join(', '));
