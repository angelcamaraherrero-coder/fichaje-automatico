// Panel web (una sola página, sin dependencias). Pensado para el móvil.
export const PANEL_HTML = /* html */ `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0f3d6e">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="robots" content="noindex">
<title>Fichaje automático</title>
<style>
  :root { --azul:#0f3d6e; --azul2:#1d5fa8; --gris:#6b7280; --borde:#e5e7eb; --ok:#15803d; --err:#b91c1c; --fondo:#f3f5f8; }
  * { box-sizing:border-box; }
  body { margin:0; font:16px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--fondo); color:#111827; }
  header { background:var(--azul); color:#fff; padding:16px 16px 14px; padding-top:max(16px,env(safe-area-inset-top)); }
  header h1 { margin:0; font-size:20px; }
  header p { margin:4px 0 0; opacity:.85; font-size:14px; }
  main { max-width:640px; margin:0 auto; padding:12px; }
  section { background:#fff; border:1px solid var(--borde); border-radius:14px; padding:14px; margin-bottom:12px; }
  h2 { font-size:16px; margin:0 0 10px; }
  button, select, input { font:inherit; }
  button { border:0; border-radius:10px; padding:10px 14px; background:var(--azul2); color:#fff; cursor:pointer; }
  button.sec { background:#e8eef6; color:var(--azul); }
  button.peligro { background:#fde8e8; color:var(--err); }
  button:disabled { opacity:.5; }
  select, input[type=time], input[type=date], input[type=password] { border:1px solid var(--borde); border-radius:10px; padding:9px 10px; background:#fff; min-width:0; }
  .fila { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .grande { width:100%; padding:14px; font-size:17px; }
  .estado { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  .pill { font-weight:600; padding:4px 10px; border-radius:999px; font-size:14px; }
  .pill.on { background:#dcfce7; color:var(--ok); } .pill.off { background:#fee2e2; color:var(--err); }
  .prog { border:1px solid var(--borde); border-radius:12px; padding:10px; margin-bottom:8px; }
  .prog .fila + .fila { margin-top:8px; }
  .prog select.tipo { flex:1; }
  .dias { display:flex; gap:4px; }
  .dias label { width:34px; height:34px; display:grid; place-items:center; border-radius:50%; border:1px solid var(--borde); font-size:13px; font-weight:600; color:var(--gris); cursor:pointer; user-select:none; }
  .dias input { display:none; }
  .dias input:checked + span { color:#fff; }
  .dias label:has(input:checked) { background:var(--azul2); border-color:var(--azul2); color:#fff; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
  .chip { background:#eef2f7; border-radius:999px; padding:4px 6px 4px 10px; font-size:14px; display:flex; gap:6px; align-items:center; }
  .chip button { padding:2px 8px; background:transparent; color:var(--err); }
  .log { list-style:none; margin:0; padding:0; font-size:14px; }
  .log li { padding:8px 0; border-top:1px solid var(--borde); }
  .log li:first-child { border-top:0; }
  .ok { color:var(--ok); } .err { color:var(--err); }
  .gris { color:var(--gris); font-size:14px; }
  .aviso { position:fixed; left:12px; right:12px; bottom:max(12px,env(safe-area-inset-bottom)); max-width:616px; margin:0 auto; background:#111827; color:#fff; padding:12px 14px; border-radius:12px; display:none; }
  table { width:100%; border-collapse:collapse; font-size:14px; } td, th { text-align:left; padding:6px 4px; border-top:1px solid var(--borde); }
  #login { max-width:360px; margin:15vh auto; text-align:center; }
  #login input { width:100%; margin:12px 0; }
  .oculto { display:none !important; }
</style>
</head>
<body>
<div id="login" class="oculto">
  <section>
    <h2>Fichaje automático</h2>
    <p class="gris">Introduce la clave del panel</p>
    <input id="pin" type="password" autocomplete="current-password" placeholder="Clave">
    <button class="grande" id="entrar">Entrar</button>
  </section>
</div>

<div id="app" class="oculto">
  <header>
    <h1>Fichaje automático</h1>
    <p id="proximo">Cargando…</p>
  </header>
  <main>
    <section>
      <div class="estado">
        <div><strong>Fichaje automático</strong><br><span class="gris" id="hoyTxt"></span></div>
        <span class="pill" id="pill"></span>
      </div>
      <div class="fila" style="margin-top:12px">
        <button id="toggle" style="flex:1"></button>
        <button class="sec" id="saltarHoy" style="flex:1">Hoy no fichar</button>
      </div>
    </section>

    <section>
      <h2>Fichar ahora</h2>
      <div class="fila">
        <select id="manTipo" style="flex:1"></select>
        <select id="manUbi"></select>
      </div>
      <button class="grande" id="manBtn" style="margin-top:10px">Fichar ahora</button>
      <p class="gris oculto" id="viajeHecho" style="margin:8px 0 0">Hoy ya se fichó «Viaje»: no se fichará nada más automáticamente.</p>
    </section>

    <section>
      <h2>Horario programado <span class="gris">(hora de España)</span></h2>
      <div id="progs"></div>
      <div class="fila">
        <button class="sec" id="anadir">+ Añadir fichaje</button>
        <button id="guardar" style="margin-left:auto">Guardar horario</button>
      </div>
      <p class="gris" style="margin:10px 0 0">Inicio y Fin Comida en <b>Presencial</b> para que cuente el ticket restaurant. Si no corresponde ticket, usa «Comida sin ticket».</p>
    </section>

    <section>
      <h2>Días de viaje</h2>
      <p class="gris" style="margin:0 0 8px">Ese día solo se pulsa «Viaje», una vez, a la hora de tu primer fichaje (entre 07:00 y 19:00), y no se ficha nada más. En fin de semana o festivo necesitas antes un cambio de horario aprobado.</p>
      <div class="fila">
        <input type="date" id="viaFecha">
        <button class="sec" id="viaAdd">Añadir</button>
      </div>
      <div class="chips" id="vias"></div>
    </section>

    <section>
      <h2>Días sin fichar <span class="gris">(vacaciones, festivos, bajas)</span></h2>
      <div class="fila">
        <input type="date" id="vacFecha">
        <button class="sec" id="vacAdd">Añadir</button>
      </div>
      <div class="chips" id="vacs"></div>
    </section>

    <section>
      <div class="fila"><h2 style="margin:0">Fichajes en el portal</h2>
        <button class="sec" id="verHist" style="margin-left:auto">Consultar</button></div>
      <div id="hist" class="gris" style="margin-top:8px">Pulsa «Consultar» para ver lo que tiene registrado el portal.</div>
    </section>

    <section>
      <h2>Registro de esta herramienta</h2>
      <ul class="log" id="log"></ul>
      <div class="fila" style="margin-top:8px">
        <button class="sec oculto" id="probarAviso">Probar aviso al móvil</button>
        <button class="sec" id="salir" style="margin-left:auto">Cerrar sesión</button>
      </div>
    </section>
  </main>
</div>
<div class="aviso" id="aviso"></div>

<script>
const DIAS = ['L','M','X','J','V','S','D'];
let S = null; // estado del servidor
let pin = localStorage.getItem('pin') || '';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function aviso(txt, ms = 3500) { const a = $('aviso'); a.textContent = txt; a.style.display = 'block'; clearTimeout(a._t); a._t = setTimeout(() => a.style.display = 'none', ms); }

async function llamar(ruta, opciones = {}) {
  const r = await fetch(ruta, { ...opciones, headers: { 'Content-Type': 'application/json', 'x-pin': pin, ...(opciones.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { pin = ''; localStorage.removeItem('pin'); mostrarLogin(); throw new Error('Clave incorrecta'); }
  if (!r.ok) throw new Error(d.error || ('Error ' + r.status));
  return d;
}

function mostrarLogin() { $('app').classList.add('oculto'); $('login').classList.remove('oculto'); $('pin').focus(); }

async function cargar() {
  S = await llamar('/api/estado');
  $('login').classList.add('oculto'); $('app').classList.remove('oculto');
  pintar();
}

function opcionesTipos(sel, sinViaje) { return Object.entries(S.tipos).filter(([k]) => !(sinViaje && k === '32_2')).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); }
function opcionesUbi(sel) { return Object.entries(S.ubicaciones).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); }

function proximo() {
  const c = S.config, a = S.ahora;
  if (!c.activo) return 'Pausado: no se fichará automáticamente.';
  const base = new Date(a.fecha + 'T00:00:00Z');
  for (let i = 0; i < 15; i++) {
    const d = new Date(base.getTime() + i * 864e5);
    const f = d.toISOString().slice(0, 10), dia = ((d.getUTCDay() + 6) % 7) + 1;
    if (c.vacaciones.includes(f)) continue;
    if (i === 0 && S.viajeHecho) continue;
    if (c.viajes.includes(f)) {
      const primera = c.fichajes.filter((x) => x.dias.includes(dia)).map((x) => x.hora).sort()[0] || '08:00';
      const h = primera < '07:00' ? '07:00' : primera > '19:00' ? '19:00' : primera;
      if (i > 0 || h > a.hora) return 'Próximo: Viaje ' + (i === 0 ? 'hoy' : i === 1 ? 'mañana' : f.split('-').reverse().join('/')) + ' a las ' + h;
      continue;
    }
    const p = c.fichajes.filter((x) => x.dias.includes(dia) && (i > 0 || x.hora > a.hora))[0];
    if (p) {
      const cuando = i === 0 ? 'hoy' : i === 1 ? 'mañana' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
      return 'Próximo: ' + S.tipos[p.tipo] + ' ' + cuando + ' a las ' + p.hora;
    }
  }
  return 'No hay fichajes programados.';
}

function pintar() {
  const c = S.config;
  $('proximo').textContent = proximo();
  $('pill').textContent = c.activo ? 'ACTIVADO' : 'PAUSADO';
  $('pill').className = 'pill ' + (c.activo ? 'on' : 'off');
  $('toggle').textContent = c.activo ? 'Pausar' : 'Activar';
  $('toggle').className = c.activo ? 'peligro' : '';
  const hoySaltado = c.vacaciones.includes(S.ahora.fecha);
  $('hoyTxt').textContent = hoySaltado ? 'Hoy está marcado como día sin fichar' : 'Hoy ' + S.ahora.fecha.split('-').reverse().join('/');
  $('saltarHoy').textContent = hoySaltado ? 'Volver a fichar hoy' : 'Hoy no fichar';

  if (!$('manTipo').options.length) { $('manTipo').innerHTML = opcionesTipos('10_1'); $('manUbi').innerHTML = opcionesUbi('1'); }

  $('progs').innerHTML = c.fichajes.length ? c.fichajes.map((f, i) =>
    '<div class="prog" data-i="' + i + '">' +
      '<div class="fila"><input type="time" class="hora" value="' + f.hora + '" required>' +
      '<select class="tipo">' + opcionesTipos(f.tipo, true) + '</select></div>' +
      '<div class="fila"><div class="dias">' + DIAS.map((d, j) => '<label><input type="checkbox" value="' + (j + 1) + '"' + (f.dias.includes(j + 1) ? ' checked' : '') + '><span>' + d + '</span></label>').join('') + '</div>' +
      '<select class="ubi">' + opcionesUbi(f.ubicacion) + '</select>' +
      '<button class="peligro borrar" title="Borrar">✕</button></div>' +
    '</div>').join('') : '<p class="gris">No hay fichajes programados.</p>';

  $('vacs').innerHTML = c.vacaciones.map((d) => '<span class="chip">' + d.split('-').reverse().join('/') + '<button data-d="' + d + '">✕</button></span>').join('') || '<span class="gris">Ninguno</span>';

  $('vias').innerHTML = c.viajes.map((d) => '<span class="chip">' + d.split('-').reverse().join('/') + '<button data-d="' + d + '">✕</button></span>').join('') || '<span class="gris">Ninguno</span>';
  $('viajeHecho').classList.toggle('oculto', !S.viajeHecho);

  $('log').innerHTML = S.log.length ? S.log.slice(0, 30).map((l) =>
    '<li><span class="' + (l.ok ? 'ok' : 'err') + '">' + (l.ok ? '✔' : '✘') + ' ' + esc(l.nombre) + '</span> <span class="gris">· ' + esc(l.cuando) + ' · ' + esc(l.origen) + '</span><br><span class="gris">' + esc(l.mensaje) + '</span></li>').join('')
    : '<li class="gris">Todavía no ha fichado nada.</li>';
  $('probarAviso').classList.toggle('oculto', !S.avisos);
}

function leerFormulario() {
  return [...document.querySelectorAll('.prog')].map((el) => ({
    id: S.config.fichajes[el.dataset.i]?.id,
    hora: el.querySelector('.hora').value,
    tipo: el.querySelector('.tipo').value,
    ubicacion: el.querySelector('.ubi').value,
    dias: [...el.querySelectorAll('.dias input:checked')].map((x) => Number(x.value)),
  }));
}

async function guardar(cambios, okTxt) {
  const config = { ...S.config, fichajes: leerFormulario(), ...cambios };
  const r = await llamar('/api/config', { method: 'PUT', body: JSON.stringify(config) });
  S.config = r.config; pintar(); aviso(okTxt || 'Guardado');
}

async function seguro(fn) { try { await fn(); } catch (e) { aviso(e.message, 6000); } }

$('entrar').onclick = () => seguro(async () => { pin = $('pin').value; localStorage.setItem('pin', pin); await cargar(); });
$('pin').onkeydown = (e) => { if (e.key === 'Enter') $('entrar').click(); };
$('salir').onclick = () => { pin = ''; localStorage.removeItem('pin'); mostrarLogin(); };

$('toggle').onclick = () => seguro(() => guardar({ activo: !S.config.activo }, S.config.activo ? 'Fichaje automático pausado' : 'Fichaje automático activado'));
$('saltarHoy').onclick = () => seguro(() => {
  const h = S.ahora.fecha, v = S.config.vacaciones;
  return guardar({ vacaciones: v.includes(h) ? v.filter((x) => x !== h) : [...v, h] }, v.includes(h) ? 'Hoy se fichará' : 'Hoy no se fichará');
});
$('guardar').onclick = () => seguro(() => guardar({}, 'Horario guardado'));
$('anadir').onclick = () => { S.config.fichajes = leerFormulario(); S.config.fichajes.push({ hora: '08:00', tipo: '10_1', ubicacion: '1', dias: [1,2,3,4,5] }); pintar(); };
$('progs').onclick = (e) => { if (e.target.classList.contains('borrar')) { S.config.fichajes = leerFormulario(); S.config.fichajes.splice(Number(e.target.closest('.prog').dataset.i), 1); pintar(); aviso('Borrado. Pulsa «Guardar horario» para aplicarlo.'); } };
$('vacAdd').onclick = () => seguro(() => { const d = $('vacFecha').value; if (!d) throw new Error('Elige una fecha'); return guardar({ vacaciones: [...S.config.vacaciones, d] }, 'Día añadido'); });
$('vacs').onclick = (e) => { const d = e.target.dataset.d; if (d) seguro(() => guardar({ vacaciones: S.config.vacaciones.filter((x) => x !== d) }, 'Día quitado')); };

$('viaAdd').onclick = () => seguro(() => { const d = $('viaFecha').value; if (!d) throw new Error('Elige una fecha'); return guardar({ viajes: [...S.config.viajes, d] }, 'Día de viaje añadido'); });
$('vias').onclick = (e) => { const d = e.target.dataset.d; if (d) seguro(() => guardar({ viajes: S.config.viajes.filter((x) => x !== d) }, 'Día de viaje quitado')); };

$('manBtn').onclick = () => seguro(async () => {
  const tipo = $('manTipo').value, nombre = S.tipos[tipo];
  const extra = tipo === '32_2' ? '\\n\\nDespués no se fichará nada más hoy (ni automático).' : '';
  if (!confirm('¿Fichar «' + nombre + '» ahora en el portal?' + extra)) return;
  $('manBtn').disabled = true;
  try { const r = await llamar('/api/fichar', { method: 'POST', body: JSON.stringify({ tipo, ubicacion: $('manUbi').value }) }); aviso('✔ ' + nombre + ': ' + r.mensaje, 6000); }
  finally { $('manBtn').disabled = false; S = await llamar('/api/estado'); pintar(); }
});

$('verHist').onclick = () => seguro(async () => {
  $('hist').textContent = 'Consultando el portal…';
  try {
    const { filas } = await llamar('/api/historial');
    $('hist').innerHTML = filas.length ? '<table><tr><th>Fecha</th><th>Hora</th><th>E/S</th><th>Incidencia</th></tr>' + filas.map((f) => '<tr><td>' + esc(f.fecha) + '</td><td>' + esc(f.hora) + '</td><td>' + esc(f.es) + '</td><td>' + esc(f.incidencia) + '</td></tr>').join('') + '</table>' : 'El portal no muestra fichajes hoy.';
  } catch (e) { $('hist').textContent = 'No se pudo consultar: ' + e.message; }
});
$('probarAviso').onclick = () => seguro(async () => { await llamar('/api/probar-aviso', { method: 'POST' }); aviso('Aviso enviado'); });

if (pin) cargar().catch(() => mostrarLogin()); else mostrarLogin();
setInterval(() => { if (S) llamar('/api/estado').then((d) => { const editando = document.activeElement && document.activeElement.closest('.prog'); S.ahora = d.ahora; S.log = d.log; S.viajeHecho = d.viajeHecho; if (!editando) { $('proximo').textContent = proximo(); } }).catch(() => {}); }, 60000);
</script>
</body>
</html>`;
