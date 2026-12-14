// Cliente del portal de fichaje (vpcloud). Funciona en Cloudflare Workers y en Node 18+.
//
// Cómo funciona el portal (visto en su propio código):
//  - Login: POST inc/procesa_dao.php con usuario, password vacío y p = SHA-512(contraseña).
//    Si va bien redirige a ../gest/index.php y deja la cookie sec_session_id.
//  - Fichar: POST common/save_elem.php con JSON {op:5, sub:37, tipo_incidencia:"10_1", ...}.
//    Responde "código|mensaje": 1 = error, 2 = sesión caducada, otro = correcto.
//  - Historial: GET common/gen_content.php?op=5&sub=38&pag=1 (tabla HTML).

export const BASE = 'https://knorr-bremse-railsystemsespana.vpcloud.es';

// Botones de la pantalla "Fichaje Manual" (código -> nombre).
export const TIPOS = {
  '10_1': 'Entrada',
  '10_2': 'Salida',
  '32_2': 'Viajes',
  '15_2': 'Inicio Comida',
  '15_1': 'Fin Comida',
  '58_2': 'Inicio Comida sin ticket',
  '58_1': 'Fin Comida sin ticket',
  '33_2': 'Inicio Descansos',
  '33_1': 'Fin Descansos',
  '55_2': 'Inicio Desplazamiento proveedor o IIPP',
  '55_1': 'Fin Desplazamiento proveedor o IIPP',
  '30_2': 'Inicio Formación empresa Voluntaria',
  '30_1': 'Fin Formación empresa Voluntaria',
  '26_2': 'Inicio Reconocimiento Médico Empresa',
  '26_1': 'Fin Reconocimiento Médico Empresa',
  '38_2': 'Inicio Fisio empresa',
  '38_1': 'Fin Fisio empresa',
  '25_2': 'Inicio Representación de trabajadores',
  '25_1': 'Fin Representación de trabajadores',
  '27_2': 'Inicio Notarías',
  '27_1': 'Fin Notarías',
  '29_2': 'Inicio Consultas Hacienda',
  '29_1': 'Fin Consultas Hacienda',
  '59_2': 'Inicio Huelga',
  '59_1': 'Fin Huelga',
  '72_2': 'Inicio Nacimiento prematuro',
  '72_1': 'Fin Nacimiento prematuro',
  '73_2': 'Inicio Exam prenat/prep parto/prep adop',
  '73_1': 'Fin Exam prenat/prep parto/prep adop',
  '75_2': 'Inicio Imposibilidad Acceso centro',
  '75_1': 'Fin Imposibilidad Acceso centro',
};

// "Lugar de trabajo" (solo lo exige Entrada/Salida).
export const UBICACIONES = { '1': 'Presencial', '2': 'Teletrabajo' };

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function sha512Hex(text) {
  const buf = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sessionCookie(res) {
  const list =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') || '').split(/,(?=\s*\w+=)/);
  let value = null;
  for (const c of list) {
    const m = /sec_session_id=([^;]+)/.exec(c);
    if (m) value = m[1]; // el portal manda varias; vale la última
  }
  return value;
}

export class KbClient {
  constructor(usuario, password) {
    this.usuario = usuario;
    this.password = password;
    this.cookie = null;
  }

  /** fetch que guarda la cookie de sesión nueva si el portal la cambia. */
  async req(url, init = {}) {
    const res = await fetch(url, { redirect: 'manual', ...init });
    this.cookie = sessionCookie(res) || this.cookie;
    return res;
  }

  headers(extra = {}) {
    return {
      'User-Agent': UA,
      Referer: `${BASE}/gest/index.php`,
      ...(this.cookie ? { Cookie: `sec_session_id=${this.cookie}` } : {}),
      ...extra,
    };
  }

  async login() {
    this.cookie = null;
    await this.req(`${BASE}/`, { headers: { 'User-Agent': UA } });

    const body = new URLSearchParams({
      usuario: this.usuario,
      password: '',
      p: await sha512Hex(this.password),
    });
    const res = await this.req(`${BASE}/inc/procesa_dao.php`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/x-www-form-urlencoded', Referer: `${BASE}/` }),
      body,
    });
    const location = res.headers.get('location') || '';
    if (!location.includes('gest/index.php')) {
      throw new Error('Login rechazado (usuario o contraseña incorrectos?)');
    }
    // Abrir el portal una vez, como hace el navegador, para que la sesión quede inicializada.
    await this.req(`${BASE}/gest/index.php`, { headers: this.headers() });
  }

  /** Registra un fichaje. Devuelve el mensaje del portal. */
  async fichar(tipo, ubicacion = '1', informacion = '') {
    if (!TIPOS[tipo]) throw new Error(`Tipo de fichaje desconocido: ${tipo}`);
    const payload = {
      op: 5,
      sub: 37,
      tipo_incidencia: tipo,
      informacion_adicional: informacion,
      id_centros: '',
    };
    if (ubicacion) payload.id_ubicacion_fichaje = String(ubicacion);

    const res = await this.req(`${BASE}/common/save_elem.php`, {
      method: 'POST',
      headers: this.headers({
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      body: JSON.stringify(payload),
    });
    if (res.status !== 200) throw new Error(`El portal respondió HTTP ${res.status}`);
    const text = (await res.text()).trim();
    const [codigo, ...resto] = text.split('|');
    const mensaje = limpiar(resto.join('|')) || '(sin mensaje)';
    if (codigo === '1') throw new Error(`El portal rechazó el fichaje: ${mensaje}`);
    if (codigo === '2') throw new Error(`Sesión caducada: ${mensaje}`);
    if (!text) throw new Error('El portal respondió vacío');
    return mensaje;
  }

  /** Fichajes del día (o de la última consulta del portal): [{fecha, hora, terminal, es, incidencia}] */
  async historial() {
    const res = await this.req(`${BASE}/common/gen_content.php?op=5&sub=38&pag=1`, {
      headers: this.headers({ 'X-Requested-With': 'XMLHttpRequest' }),
    });
    const html = (await res.text()).trim();
    if (html.startsWith('2|')) throw new Error('Sesión caducada');
    if (html.startsWith('1|')) throw new Error(`Error del portal: ${limpiar(html.slice(2))}`);
    const filas = [];
    for (const tr of html.split(/<tr[^>]*>/i).slice(1)) {
      const celdas = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => limpiar(m[1]));
      if (celdas.length >= 6 && /\d{2}-\d{2}-\d{4}/.test(celdas[1])) {
        filas.push({ fecha: celdas[1], hora: celdas[2], terminal: celdas[3], es: celdas[4], incidencia: celdas[5] });
      }
    }
    return filas;
  }
}

function limpiar(html) {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
