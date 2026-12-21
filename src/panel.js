// Panel web (una sola página, sin dependencias). Pensado para el móvil e instalable como app.
// Ojo: es un template literal: dentro no se usan comillas invertidas ni "${", y "\n" se escribe "\\n".
export const PANEL_HTML = /* html */ `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0f3d6e">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Fichaje">
<meta name="robots" content="noindex">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icono-180.png">
<link rel="icon" href="/icono-192.png">
<title>Fichaje</title>
<style>
  :root { --azul:#0f3d6e; --azul2:#1d5fa8; --gris:#6b7280; --borde:#e5e7eb; --ok:#15803d; --err:#b91c1c; --aviso:#b45309; --fondo:#f3f5f8; }
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  body { margin:0; font:16px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--fondo); color:#111827; }
  header { background:var(--azul); color:#fff; padding:16px; padding-top:max(16px,env(safe-area-inset-top)); }
  header h1 { margin:0; font-size:20px; }
  header p { margin:4px 0 0; opacity:.85; font-size:14px; }
  main { max-width:640px; margin:0 auto; padding:12px; padding-bottom:max(24px,env(safe-area-inset-bottom)); }
  section { background:#fff; border:1px solid var(--borde); border-radius:14px; padding:14px; margin-bottom:12px; }
  h2 { font-size:16px; margin:0 0 10px; }
  h3 { font-size:14px; margin:14px 0 6px; color:var(--gris); font-weight:600; }
  button, select, input { font:inherit; }
  button { border:0; border-radius:10px; padding:10px 14px; background:var(--azul2); color:#fff; cursor:pointer; }
  button.sec { background:#e8eef6; color:var(--azul); }
  button.peligro { background:#fde8e8; color:var(--err); }
  button.icono { padding:6px 10px; }
  button:disabled { opacity:.5; }
  select, input[type=time], input[type=date], input[type=password], input[type=text] { border:1px solid var(--borde); border-radius:10px; padding:9px 10px; background:#fff; min-width:0; }
  .fila { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .cab { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; }
  .cab h2 { margin:0; }
  .grande { width:100%; padding:14px; font-size:17px; }
  .pill { font-weight:600; padding:4px 10px; border-radius:999px; font-size:14px; }
  .pill.on { background:#dcfce7; color:var(--ok); } .pill.off { background:#fee2e2; color:var(--err); }
  /* Hoy */
  .resta { font-size:44px; font-weight:700; line-height:1.1; letter-spacing:-1px; font-variant-numeric:tabular-nums; }
  .resta small { font-size:17px; font-weight:500; letter-spacing:0; color:var(--gris); }
  .barra { height:10px; background:#e8eef6; border-radius:99px; overflow:hidden; margin:12px 0 8px; }
  .barra div { height:100%; background:var(--azul2); border-radius:99px; transition:width .6s; }
  .barra.hecho div { background:var(--ok); }
  .datos { display:flex; justify-content:space-between; font-size:14px; color:var(--gris); font-variant-numeric:tabular-nums; }
  .salida { margin-top:10px; font-size:15px; }
  .linea { display:flex; gap:10px; overflow-x:auto; padding:4px 0 2px; margin-top:12px; scrollbar-width:none; }
  .linea::-webkit-scrollbar { display:none; }
  .ev { flex:none; background:#f3f5f8; border-radius:10px; padding:6px 10px; font-size:13px; }
  .ev b { display:block; font-size:15px; font-variant-numeric:tabular-nums; }
  /* Mis horas */
  .tiles { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
  .tile { background:#f3f5f8; border-radius:12px; padding:10px; }
  .tile span { display:block; font-size:12px; color:var(--gris); }
  .tile b { font-size:20px; font-variant-numeric:tabular-nums; }
  .neg { color:var(--err); } .pos { color:var(--ok); } .ama { color:var(--aviso); }
  .lista { list-style:none; margin:0; padding:0; font-size:14px; }
  .lista li { padding:8px 0; border-top:1px solid var(--borde); display:flex; justify-content:space-between; gap:10px; }
  .lista li:first-child { border-top:0; }
  .lista li > span:last-child { font-variant-numeric:tabular-nums; white-space:nowrap; font-weight:600; }
  /* Horario */
  .prog { border:1px solid var(--borde); border-radius:12px; padding:10px; margin-bottom:8px; }
  .prog .fila + .fila { margin-top:8px; }
  .prog select.tipo { flex:1; }
  .dias { display:flex; gap:4px; }
  .dias label { width:34px; height:34px; display:grid; place-items:center; border-radius:50%; border:1px solid var(--borde); font-size:13px; font-weight:600; color:var(--gris); cursor:pointer; user-select:none; }
  .dias input { display:none; }
  .dias label:has(input:checked) { background:var(--azul2); border-color:var(--azul2); color:#fff; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
  .chip { background:#eef2f7; border-radius:999px; padding:4px 6px 4px 10px; font-size:14px; display:flex; gap:6px; align-items:center; }
  .chip button { padding:2px 8px; background:transparent; color:var(--err); }
  .log { list-style:none; margin:0; padding:0; font-size:14px; }
  .log li { padding:8px 0; border-top:1px solid var(--borde); }
  .log li:first-child { border-top:0; }
  .ok { color:var(--ok); } .err { color:var(--err); }
  .gris { color:var(--gris); font-size:14px; }
  .nota { color:var(--gris); font-size:13px; margin:8px 0 0; }
  .aviso { position:fixed; left:12px; right:12px; bottom:max(12px,env(safe-area-inset-bottom)); max-width:616px; margin:0 auto; background:#111827; color:#fff; padding:12px 14px; border-radius:12px; display:none; z-index:9; }
  #login { max-width:360px; margin:15vh auto; text-align:center; padding:0 12px; }
  #login input { width:100%; margin:12px 0; }
  .oculto { display:none !important; }
  details summary { cursor:pointer; font-weight:600; list-style:none; }
  details summary::-webkit-details-marker { display:none; }
  details summary::after { content:"›"; float:right; transform:rotate(90deg); color:var(--gris); }
  details[open] summary::after { transform:rotate(-90deg); }
</style>
</head>
<body>
<div id="login" class="oculto">
  <section>
    <h2>Fichaje</h2>
    <p class="gris">Introduce la clave del panel</p>
    <input id="pin" type="password" autocomplete="current-password" placeholder="Clave">
    <button class="grande" id="entrar">Entrar</button>
  </section>
</div>

<div id="app" class="oculto">
  <header>
    <h1>Fichaje</h1>
    <p id="proximo">Cargando…</p>
  </header>
  <main>
    <section id="hoy">
      <div class="cab"><h2 id="hoyTitulo">Hoy</h2><button class="sec icono" id="hoyRef" aria-label="Actualizar">↻</button></div>
      <div class="resta" id="resta">–</div>
      <div class="barra" id="barra"><div style="width:0"></div></div>
      <div class="datos"><span id="trab"></span><span id="teor"></span></div>
      <div class="salida" id="salida"></div>
      <div class="linea" id="linea"></div>
    </section>

    <section>
      <h2>Fichar ahora</h2>
      <div class="fila">
        <select id="manTipo" style="flex:1"></select>
        <select id="manUbi"></select>
      </div>
      <button class="grande" id="manBtn" style="margin-top:10px">Fichar ahora</button>
      <p class="nota oculto" id="viajeHecho">Hoy ya se fichó «Viaje»: no se fichará nada más automáticamente.</p>
    </section>

    <section>
      <h2>Programar un fichaje</h2>
      <div class="fila">
        <input type="date" id="punFecha" style="flex:1">
        <input type="time" id="punHora" style="flex:1">
      </div>
      <div class="fila" style="margin-top:8px">
        <select id="punTipo" style="flex:1"></select>
        <select id="punUbi"></select>
      </div>
      <button class="grande" id="punBtn" style="margin-top:10px">Programar</button>
      <ul class="lista" id="punLista" style="margin-top:10px"></ul>
      <p class="nota">Se ficha solo ese día a esa hora, aunque el horario semanal esté en pausa.</p>
    </section>

    <section id="horas">
      <div class="cab"><h2>Mis horas</h2><button class="sec icono" id="horasRef" aria-label="Actualizar">↻</button></div>
      <div class="tiles">
        <div class="tile"><span>Bolsa</span><b id="tBolsa">–</b></div>
        <div class="tile"><span>Horas extras</span><b id="tExtras">–</b></div>
        <div class="tile"><span>Por aprobar</span><b id="tPend">–</b></div>
      </div>
      <h3>Pendientes de aprobar</h3>
      <ul class="lista" id="pend"></ul>
      <h3>Hechas y sin pedir</h3>
      <ul class="lista" id="sinPedir"></ul>
      <p class="nota">Lo que no pides como horas extras no te cuenta. Pídelas en el portal, en «Horas Extras».</p>
      <h3>Horas reales de un viaje</h3>
      <div class="fila">
        <input type="date" id="realFecha">
        <input type="time" id="realHoras" value="11:00" aria-label="Horas trabajadas">
        <button class="sec" id="realAdd">Añadir</button>
      </div>
      <p class="nota">Los días de viaje el portal no sabe cuánto trabajaste. Apunta aquí las horas reales y te digo cuántas te faltan por pedir.</p>
      <div class="chips" id="reales"></div>
      <p class="nota" id="horasAct"></p>
    </section>

    <section>
      <div class="cab">
        <div><strong>Fichaje automático</strong><br><span class="gris" id="hoyTxt"></span></div>
        <span class="pill" id="pill"></span>
      </div>
      <div class="fila">
        <button id="toggle" style="flex:1"></button>
        <button class="sec" id="saltarHoy" style="flex:1">Hoy no fichar</button>
      </div>
    </section>

    <section>
      <details id="detHorario">
        <summary>Horario programado <span class="gris">(hora de España)</span></summary>
        <div id="progs" style="margin-top:12px"></div>
        <div class="fila">
          <button class="sec" id="anadir">+ Añadir fichaje</button>
          <button id="guardar" style="margin-left:auto">Guardar horario</button>
        </div>
        <p class="nota">Inicio y Fin Comida en <b>Presencial</b> para que cuente el ticket restaurant. Si no corresponde ticket, usa «Comida sin ticket».</p>
      </details>
    </section>

    <section>
      <details>
        <summary>Días de viaje</summary>
        <p class="nota" style="margin:10px 0 8px">Ese día solo se pulsa «Viaje», una vez, a la hora de tu primer fichaje (entre 07:00 y 19:00), y no se ficha nada más. En fin de semana o festivo necesitas antes un cambio de horario aprobado.</p>
        <div class="fila"><input type="date" id="viaFecha"><button class="sec" id="viaAdd">Añadir</button></div>
        <div class="chips" id="vias"></div>
        <div id="calBloque" class="oculto">
          <h3 style="margin:16px 0 4px">Del calendario KNORR-BREMSE <button class="sec" id="calRef" style="float:right;padding:4px 10px">↻</button></h3>
          <p class="nota" style="margin:0 0 6px">Los eventos de todo el día cuentan como viaje. Si uno no lo es (una cena, un festivo…), pulsa «No es viaje».</p>
          <p class="nota err oculto" id="calError"></p>
          <ul class="lista" id="calLista"></ul>
        </div>
        <p class="nota" id="calSin">Puedes conectar tu calendario de iCloud: mira «Calendario» en el README.</p>
      </details>
    </section>

    <section>
      <details>
        <summary>Días sin fichar <span class="gris">(vacaciones, festivos, bajas)</span></summary>
        <div class="fila" style="margin-top:10px"><input type="date" id="vacFecha"><button class="sec" id="vacAdd">Añadir</button></div>
        <div class="chips" id="vacs"></div>
      </details>
    </section>

    <section>
      <details>
        <summary>Registro de esta herramienta</summary>
        <ul class="log" id="log" style="margin-top:10px"></ul>
        <div class="fila" style="margin-top:8px">
          <button class="sec oculto" id="probarAviso">Probar aviso al móvil</button>
          <button class="sec oculto" id="salir" style="margin-left:auto">Cerrar sesión</button>
        </div>
      </details>
    </section>
  </main>
</div>
<div class="aviso" id="aviso"></div>

<script>
const DIAS = ['L','M','X','J','V','S','D'];
let S = null;   // configuración y registro
let H = null;   // hoy
let M = null;   // mis horas
let C = null;   // calendario
let pin = localStorage.getItem('pin') || '';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dd = (iso) => iso.split('-').reverse().join('/');
const hm = (m) => { if (m == null) return '–'; const s = m < 0 ? '-' : ''; m = Math.abs(Math.round(m)); return s + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const largo = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h ' + (r ? r + ' min' : '') : r + ' min'; };
const reloj = (ms) => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });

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
  $('salir').classList.toggle('oculto', !S.conClave);
  pintar();
  cargarHoy();
  cargarHoras();
  cargarCalendario();
}

// ---------- Calendario ----------
async function cargarCalendario(refrescar) {
  if (!S.calendario) return;
  try { C = await llamar('/api/calendario' + (refrescar ? '?refrescar=1' : '')); pintarCalendario(); $('proximo').textContent = proximo(); }
  catch (e) { $('calError').textContent = 'No se pudo leer el calendario: ' + e.message; $('calError').classList.remove('oculto'); $('calBloque').classList.remove('oculto'); }
}

function pintarCalendario() {
  $('calBloque').classList.toggle('oculto', !S.calendario);
  $('calSin').classList.toggle('oculto', !!S.calendario);
  if (!C) return;
  $('calError').classList.toggle('oculto', !C.error);
  $('calError').textContent = C.error ? 'Usando la última copia: ' + C.error : '';
  const ev = C.eventos.filter((e) => e.fin >= C.hoy || e.viaje).slice(-25);
  $('calLista').innerHTML = ev.length ? ev.map((e) => {
    const fechas = dd(e.inicio) + (e.fin !== e.inicio ? ' – ' + dd(e.fin) : '') + (e.hora ? ' · ' + e.hora : '');
    let detalle = '';
    if (e.dias && e.dias.length) {
      const sinViaje = e.dias.filter((d) => !d.viajeFichado).map((d) => dd(d.fecha).slice(0, 5));
      detalle = sinViaje.length ? '<br><span class="err">Sin «Viaje» en el portal: ' + sinViaje.join(', ') + '</span>' : '<br><span class="ok">«Viaje» fichado en el portal</span>';
      const sinHoras = e.dias.filter((d) => d.real == null).length;
      if (sinHoras) detalle += '<br><span class="gris">Apunta las horas reales de ' + sinHoras + (sinHoras === 1 ? ' día' : ' días') + ' en «Mis horas»</span>';
    }
    const boton = '<button class="sec calMarca" data-uid="' + esc(e.uid) + '" data-v="' + (e.viaje ? '0' : '1') + '" style="padding:4px 10px;font-size:13px">' + (e.viaje ? 'No es viaje' : 'Es viaje') + '</button>';
    return '<li><span>' + (e.viaje ? '✈️ ' : '📌 ') + esc(e.titulo) + '<br><span class="gris">' + fechas + (e.manual ? ' · cambiado a mano' : '') + '</span>' + detalle + '</span><span>' + boton + '</span></li>';
  }).join('') : '<li class="gris">No hay eventos próximos.</li>';
}

// ---------- Hoy ----------
function nombreFichaje(f) {
  const inc = f.incidencia || '';
  if (/viaje/i.test(inc)) return 'Viaje';
  if (!inc) return f.es === 'E' ? 'Entrada' : 'Salida';
  return (f.es === 'S' ? 'Inicio ' : 'Fin ') + inc.toLowerCase();
}

async function cargarHoy(refrescar) {
  try { H = await llamar('/api/hoy' + (refrescar ? '?refrescar=1' : '')); H.recibido = Date.now(); pintarHoy(); }
  catch (e) { $('resta').innerHTML = '<small>No se pudo leer el portal: ' + esc(e.message) + '</small>'; }
}

function pintarHoy() {
  if (!H) return;
  const corre = H.estado === 'trabajando' || H.estado === 'permiso';
  const pasado = corre ? (Date.now() - H.recibido) / 60000 : 0;
  const trabajado = H.trabajado + pasado;
  const restante = Math.max(0, H.teoricas - trabajado);
  const exceso = Math.max(0, trabajado - H.teoricas);
  const pct = Math.min(100, (trabajado / H.teoricas) * 100);
  $('hoyTitulo').textContent = 'Hoy · ' + new Date(H.ahora).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Europe/Madrid' });
  $('barra').firstElementChild.style.width = pct + '%';
  $('barra').classList.toggle('hecho', restante <= 0 || H.viaje);
  $('trab').textContent = 'Trabajado ' + hm(trabajado);
  $('teor').textContent = 'Jornada ' + hm(H.teoricas);
  let resta, salida = '';
  if (H.viaje) { resta = 'Día de viaje'; salida = 'Ya fichaste «Viaje»: hoy no hay que fichar nada más.'; }
  else if (H.estado === 'sin-fichar') { resta = largo(H.teoricas) + ' <small>de jornada</small>'; salida = 'Aún no has fichado hoy.'; }
  else if (restante <= 0) { resta = 'Hecho ✓'; salida = exceso >= 1 ? 'Llevas <b>' + hm(exceso) + '</b> de más.' : 'Jornada cumplida.'; }
  else {
    resta = largo(restante) + ' <small>para acabar</small>';
    if (corre) {
      const fin = Date.now() + restante * 60000;
      salida = 'Sales a las <b>' + reloj(fin) + '</b>' + (H.comido ? '' : ' · ' + reloj(fin + 30 * 60000) + ' si paras a comer (mín. 30 min)');
    } else if (H.estado === 'pausa') {
      salida = 'En pausa (' + esc((H.pausa || '').toLowerCase()) + '): el tiempo no corre.';
    } else { salida = 'Has fichado la salida.'; }
  }
  $('resta').innerHTML = resta;
  $('salida').innerHTML = salida;
  $('linea').innerHTML = (H.fichajes || []).map((f) => '<div class="ev"><b>' + esc(f.hora.slice(0, 5)) + '</b>' + esc(nombreFichaje(f)) + '</div>').join('');
  $('viajeHecho').classList.toggle('oculto', !H.viaje);
}

// ---------- Mis horas ----------
async function cargarHoras(refrescar) {
  $('horasAct').textContent = refrescar ? 'Consultando el portal…' : '';
  try { M = await llamar('/api/horas' + (refrescar ? '?refrescar=1' : '')); pintarHoras(); }
  catch (e) { $('horasAct').textContent = 'No se pudo leer el portal: ' + e.message; }
}

function pintarHoras() {
  if (!M) return;
  const sb = M.saldos || {};
  $('tBolsa').textContent = hm(sb.flexible); $('tBolsa').className = sb.flexible < 0 ? 'neg' : 'pos';
  $('tExtras').textContent = hm(sb.extras);
  $('tPend').textContent = hm(M.totalPendiente); $('tPend').className = M.totalPendiente ? 'ama' : '';
  $('pend').innerHTML = M.pendientes.length
    ? M.pendientes.map((p) => '<li><span>' + dd(p.fecha) + ' · ' + esc(p.observaciones) + '<br><span class="gris">' + esc(p.estado) + '</span></span><span>' + hm(p.minutos) + '</span></li>').join('')
    : '<li class="gris">Nada pendiente.</li>';
  const origen = { portal: 'el portal lo marca como no solicitado', estimado: 'calculado aquí (el portal tarda 48 h)', viaje: 'viaje: horas reales apuntadas' };
  $('sinPedir').innerHTML = M.sinContar.length
    ? M.sinContar.map((d) => '<li><span>' + dd(d.fecha) + '<br><span class="gris">' + origen[d.origen] + (d.pedido ? ' · ya pedido ' + hm(d.pedido) : '') + '</span></span><span class="ama">' + hm(d.sinPedir) + '</span></li>').join('')
      + '<li><span><b>Total por pedir</b></span><span class="ama">' + hm(M.totalSinContar) + '</span></li>'
    : '<li class="gris">No tienes horas hechas sin pedir.</li>';
  const reales = Object.entries(S.config.horasReales || {}).sort().reverse();
  $('reales').innerHTML = reales.map(([d, m]) => '<span class="chip">' + dd(d) + ' · ' + hm(m) + '<button data-d="' + d + '" aria-label="Quitar">✕</button></span>').join('');
  $('horasAct').textContent = 'Datos del portal de las ' + reloj(M.leido) + '.';
}

// ---------- Configuración ----------
function opcionesTipos(sel, sinViaje) { return Object.entries(S.tipos).filter(([k]) => !(sinViaje && k === '32_2')).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); }
function opcionesUbi(sel) { return Object.entries(S.ubicaciones).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); }

function cuandoTxt(f) {
  if (f === S.ahora.fecha) return 'hoy';
  const man = new Date(new Date(S.ahora.fecha + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
  if (f === man) return 'mañana';
  return new Date(f + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function pintarPuntuales() {
  const l = S.puntuales || [];
  $('punLista').innerHTML = l.length ? l.map((p) =>
    '<li><span><b>' + p.hora + '</b> ' + esc(S.tipos[p.tipo]) + '<br><span class="gris">' + cuandoTxt(p.fecha) + ' · ' + esc(S.ubicaciones[p.ubicacion]) + '</span></span>' +
    '<span><button class="peligro punBorrar" data-id="' + esc(p.id) + '" aria-label="Quitar" style="padding:4px 10px">✕</button></span></li>').join('')
    : '<li class="gris">No hay fichajes programados.</li>';
}

function proximo() {
  const p = (S.puntuales || [])[0];
  const pTxt = p ? 'Próximo: ' + S.tipos[p.tipo] + ' ' + cuandoTxt(p.fecha) + ' a las ' + p.hora : null;
  const h = proximoHorario();
  if (!h) return pTxt || (S.config.activo ? 'No hay fichajes programados.' : 'Fichaje automático en pausa.');
  if (!pTxt) return h.txt;
  return (p.fecha + ' ' + p.hora) <= h.clave ? pTxt : h.txt;
}

function proximoHorario() {
  const c = S.config, a = S.ahora;
  if (!c.activo) return null;
  const base = new Date(a.fecha + 'T00:00:00Z');
  for (let i = 0; i < 15; i++) {
    const d = new Date(base.getTime() + i * 864e5);
    const f = d.toISOString().slice(0, 10), dia = ((d.getUTCDay() + 6) % 7) + 1;
    if (c.vacaciones.includes(f)) continue;
    if (i === 0 && H && H.viaje) continue;
    const cuando = i === 0 ? 'hoy' : i === 1 ? 'mañana' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
    if (c.viajes.includes(f) || (C && C.diasViaje.includes(f))) {
      const primera = c.fichajes.filter((x) => x.dias.includes(dia)).map((x) => x.hora).sort()[0] || '08:00';
      const h = primera < '07:00' ? '07:00' : primera > '19:00' ? '19:00' : primera;
      if (i > 0 || h > a.hora) return { txt: 'Próximo: Viaje ' + cuando + ' a las ' + h, clave: f + ' ' + h };
      continue;
    }
    const p = c.fichajes.filter((x) => x.dias.includes(dia) && (i > 0 || x.hora > a.hora))[0];
    if (p) return { txt: 'Próximo: ' + S.tipos[p.tipo] + ' ' + cuando + ' a las ' + p.hora, clave: f + ' ' + p.hora };
  }
  return null;
}

function pintar() {
  const c = S.config;
  $('proximo').textContent = proximo();
  $('pill').textContent = c.activo ? 'ACTIVADO' : 'PAUSADO';
  $('pill').className = 'pill ' + (c.activo ? 'on' : 'off');
  $('toggle').textContent = c.activo ? 'Pausar' : 'Activar';
  $('toggle').className = c.activo ? 'peligro' : '';
  const hoySaltado = c.vacaciones.includes(S.ahora.fecha);
  $('hoyTxt').textContent = hoySaltado ? 'Hoy no se fichará' : (c.activo ? 'Ficha solo según tu horario' : 'No ficha nada solo');
  $('saltarHoy').textContent = hoySaltado ? 'Volver a fichar hoy' : 'Hoy no fichar';
  if (!$('manTipo').options.length) { $('manTipo').innerHTML = opcionesTipos('10_1'); $('manUbi').innerHTML = opcionesUbi('1'); }
  if (!$('punTipo').options.length) { $('punTipo').innerHTML = opcionesTipos('10_2'); $('punUbi').innerHTML = opcionesUbi('1'); }
  if (!$('punFecha').value) { $('punFecha').value = S.ahora.fecha; $('punFecha').min = S.ahora.fecha; }
  pintarPuntuales();

  $('progs').innerHTML = c.fichajes.length ? c.fichajes.map((f, i) =>
    '<div class="prog" data-i="' + i + '">' +
      '<div class="fila"><input type="time" class="hora" value="' + f.hora + '" required>' +
      '<select class="tipo">' + opcionesTipos(f.tipo, true) + '</select></div>' +
      '<div class="fila"><div class="dias">' + DIAS.map((d, j) => '<label><input type="checkbox" value="' + (j + 1) + '"' + (f.dias.includes(j + 1) ? ' checked' : '') + '><span>' + d + '</span></label>').join('') + '</div>' +
      '<select class="ubi">' + opcionesUbi(f.ubicacion) + '</select>' +
      '<button class="peligro borrar" aria-label="Borrar">✕</button></div>' +
    '</div>').join('') : '<p class="gris">No hay fichajes programados.</p>';

  const chips = (lista) => lista.map((d) => '<span class="chip">' + dd(d) + '<button data-d="' + d + '" aria-label="Quitar">✕</button></span>').join('') || '<span class="gris">Ninguno</span>';
  $('vacs').innerHTML = chips(c.vacaciones);
  $('vias').innerHTML = chips(c.viajes);

  $('log').innerHTML = S.log.length ? S.log.slice(0, 30).map((l) =>
    '<li><span class="' + (l.ok ? 'ok' : 'err') + '">' + (l.ok ? '✔' : '✘') + ' ' + esc(l.nombre) + '</span> <span class="gris">· ' + esc(l.cuando) + ' · ' + esc(l.origen) + '</span><br><span class="gris">' + esc(l.mensaje) + '</span></li>').join('')
    : '<li class="gris">Todavía no ha fichado nada.</li>';
  $('probarAviso').classList.toggle('oculto', !S.avisos);
  pintarCalendario();
  pintarHoras();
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

async function guardar(cambios, okTxt, recalcular) {
  const config = { ...S.config, fichajes: leerFormulario(), ...cambios };
  const r = await llamar('/api/config', { method: 'PUT', body: JSON.stringify(config) });
  S.config = r.config; pintar(); aviso(okTxt || 'Guardado');
  if (recalcular) cargarHoras();
}

async function seguro(fn) { try { await fn(); } catch (e) { aviso(e.message, 6000); } }

$('entrar').onclick = () => seguro(async () => { pin = $('pin').value; localStorage.setItem('pin', pin); await cargar(); });
$('pin').onkeydown = (e) => { if (e.key === 'Enter') $('entrar').click(); };
$('salir').onclick = () => { pin = ''; localStorage.removeItem('pin'); mostrarLogin(); };
$('hoyRef').onclick = () => cargarHoy(true);
$('horasRef').onclick = () => cargarHoras(true);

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
$('punBtn').onclick = () => seguro(async () => {
  const datos = { fecha: $('punFecha').value, hora: $('punHora').value, tipo: $('punTipo').value, ubicacion: $('punUbi').value };
  if (!datos.fecha || !datos.hora) throw new Error('Elige el día y la hora');
  const r = await llamar('/api/puntuales', { method: 'POST', body: JSON.stringify(datos) });
  S.puntuales = r.puntuales; pintarPuntuales(); $('proximo').textContent = proximo();
  aviso('Programado: ' + S.tipos[datos.tipo] + ' ' + cuandoTxt(datos.fecha) + ' a las ' + datos.hora);
  $('punHora').value = '';
});
$('punLista').onclick = (e) => {
  const b = e.target.closest('.punBorrar'); if (!b) return;
  seguro(async () => {
    const r = await llamar('/api/puntuales?id=' + encodeURIComponent(b.dataset.id), { method: 'DELETE' });
    S.puntuales = r.puntuales; pintarPuntuales(); $('proximo').textContent = proximo(); aviso('Quitado');
  });
};
$('calRef').onclick = () => cargarCalendario(true);
$('calLista').onclick = (e) => {
  const b = e.target.closest('.calMarca'); if (!b) return;
  seguro(async () => {
    await guardar({ marcasCalendario: { ...S.config.marcasCalendario, [b.dataset.uid]: b.dataset.v === '1' } }, b.dataset.v === '1' ? 'Marcado como viaje' : 'Marcado como no viaje');
    await cargarCalendario();
  });
};
$('realAdd').onclick = () => seguro(() => {
  const d = $('realFecha').value, t = $('realHoras').value;
  if (!d || !t) throw new Error('Elige el día y las horas trabajadas');
  const [h, m] = t.split(':').map(Number);
  return guardar({ horasReales: { ...S.config.horasReales, [d]: h * 60 + m } }, 'Horas reales apuntadas', true);
});
$('reales').onclick = (e) => { const d = e.target.dataset.d; if (d) seguro(() => { const r = { ...S.config.horasReales }; delete r[d]; return guardar({ horasReales: r }, 'Quitado', true); }); };

$('manBtn').onclick = () => seguro(async () => {
  const tipo = $('manTipo').value, nombre = S.tipos[tipo];
  const extra = tipo === '32_2' ? '\\n\\nDespués no se fichará nada más hoy (ni automático).' : '';
  if (!confirm('¿Fichar «' + nombre + '» ahora en el portal?' + extra)) return;
  $('manBtn').disabled = true;
  try { const r = await llamar('/api/fichar', { method: 'POST', body: JSON.stringify({ tipo, ubicacion: $('manUbi').value }) }); aviso('✔ ' + nombre + ': ' + r.mensaje, 6000); }
  finally { $('manBtn').disabled = false; S = await llamar('/api/estado'); pintar(); cargarHoy(true); }
});
$('probarAviso').onclick = () => seguro(async () => { await llamar('/api/probar-aviso', { method: 'POST' }); aviso('Aviso enviado'); });

cargar().catch(() => mostrarLogin());
setInterval(pintarHoy, 20000);
setInterval(() => { if (S) llamar('/api/estado').then((d) => { S.ahora = d.ahora; S.log = d.log; S.puntuales = d.puntuales; pintarPuntuales(); $('proximo').textContent = proximo(); }).catch(() => {}); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) { cargarHoy(); } });
</script>
</body>
</html>`;
