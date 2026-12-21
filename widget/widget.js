// Jornada de hoy: cuánto falta para cumplirla, a qué hora sales, bolsa y horas extras.
// Lee el panel de fichaje (sin clave): /api/widget
const URL_DATOS = "https://fichaje-automatico.angelcamaraherrero.workers.dev/api/widget";
const ZONA = "Europe/Madrid";

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark });
const PALETA = { ground: P("#EAF0F7", "#0C1A2C"), well: P("#FFFFFF", "#16273D"), ink: P("#0F2A4A", "#EAF1FA"), gray: P("#0F2A4AB8", "#EAF1FAB8"), muted: P("#0F2A4A9E", "#EAF1FA94"), accent: P("#1D5FA8", "#7FB2F0") };
const HECHO = P("#1E7B34", "#5FD07A");

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};

const hm = (m) => (m < 0 ? "-" : "") + Math.floor(Math.abs(m) / 60) + ":" + String(Math.abs(m) % 60).padStart(2, "0");
const largo = (m) => (m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min");
const reloj = (ms) => formatOf("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: ZONA }).format(new Date(ms));

// Estado de la jornada en el instante ctx.now (el tiempo corre aunque no haya recarga).
function jornada(ctx) {
  const d = ctx.state.d;
  if (!d) return { modo: "cargando" };
  const deHoy = dayOf(d.fecha, ZONA) === dayOf(ctx.now, ZONA);
  if (!deHoy) return { modo: "sin", teoricas: d.teoricas || 485, trabajado: 0 };
  if (d.estado === "sin-fichar") return { modo: "sin", teoricas: d.teoricas, trabajado: 0 };
  if (d.estado === "viaje") return { modo: "viaje", teoricas: d.teoricas, trabajado: d.teoricas };
  const corre = (d.estado === "trabajando" || d.estado === "permiso") && d.salida;
  if (corre && ctx.now < d.salida) {
    const restante = Math.ceil((d.salida - ctx.now) / 60000);
    return { modo: "corre", teoricas: d.teoricas, trabajado: d.teoricas - restante, restante, salida: d.salida };
  }
  const trabajado = corre ? d.teoricas + Math.floor((ctx.now - d.salida) / 60000) : d.trabajado;
  if (trabajado >= d.teoricas) return { modo: "hecho", teoricas: d.teoricas, trabajado, exceso: trabajado - d.teoricas };
  return { modo: d.estado === "pausa" ? "pausa" : "fuera", teoricas: d.teoricas, trabajado, restante: d.teoricas - trabajado };
}

widget = {
  layout: 2,
  initialState: { d: null },
  refreshMinutes: 15,
  async load(ctx) {
    const r = await fetch(URL_DATOS);
    if (!r.ok) throw new Error("HTTP " + r.status + " for jornada: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    if (!d || typeof d.teoricas !== "number") throw new Error("Respuesta sin jornada");
    ctx.state.d = d;
  },
  timeline(ctx) {
    const d = ctx.state.d;
    return d && d.salida > ctx.now ? [{ at: d.salida, state: {} }, { at: d.salida + 3600000, state: {} }] : [];
  },
  relevantNow(ctx) { const j = jornada(ctx); return j.modo === "corre" && j.restante <= 30; },
  actions: { async refrescar(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refrescar"] },
  lockScreen: {
    circular: (ctx) => {
      const j = jornada(ctx);
      if (!j.teoricas) return Gauge({ value: 0, max: 1, valueLabel: "–", label: "Jornada", style: "circularCapacity" });
      return Gauge({ value: Math.min(Math.max(j.trabajado, 0), j.teoricas), max: j.teoricas, valueLabel: j.modo === "hecho" || j.modo === "viaje" ? "OK" : hm(j.restante ?? j.teoricas), label: "Jornada", style: "circularCapacity" });
    },
    rectangular: (ctx) => {
      const j = jornada(ctx);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("Jornada", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(linea(j), { font: 15, lineLimit: 1, minScale: 0.6 }),
        j.teoricas ? Progress({ value: Math.min(Math.max(j.trabajado, 0), j.teoricas), total: j.teoricas }) : Text("Sin datos", { font: 15, color: "secondary" }));
    },
    inline: (ctx) => Text(linea(jornada(ctx)), { lineLimit: 1 }),
  },
  extraWide: (ctx) => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, j = jornada(ctx), d = ctx.state.d || {};
    const S = system(PALETA), { t, second, round, root, box } = S;
    const verde = j.modo === "hecho" || j.modo === "viaje";
    const tinta = verde ? HECHO : PALETA.ink;

    // El valor principal: cuenta atrás en vivo mientras se trabaja.
    const heroFont = f === "small" ? 28 : f === "extraLarge" ? 48 : 34;
    const cara = { font: heroFont, weight: "bold", lineLimit: 1, height: heroFont * 1.2, maxWidth: "infinity", frameAlign: "leading", color: tinta, accentable: true };
    const valor = j.modo === "corre"
      ? Text({ timerInterval: [ctx.now, j.salida], countsDown: true, monospacedDigit: true, ...cara })
      : Text(j.modo === "hecho" ? "Hecho" : j.modo === "viaje" ? "Viaje" : j.modo === "cargando" ? "–" : largo(j.restante ?? j.teoricas), { ...cara, contentTransition: "numericText" });
    const etiqueta = { corre: "Te queda", pausa: "En pausa", fuera: "Te queda", sin: "Jornada hoy", hecho: "Jornada", viaje: "Hoy", cargando: "Jornada" }[j.modo];
    const hero = VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" }, t(etiqueta, 15, "semibold"), valor);

    // El raíl de la jornada: de la entrada a la salida, lleno hasta ahora.
    const parte = j.teoricas ? Math.min(1, Math.max(0, j.trabajado / j.teoricas)) : 0;
    const rail = (w) => ZStack({ align: "leading", width: w, height: 10 },
      Capsule({ fill: { color: PALETA.ink, opacity: 0.15 }, width: w, height: 10 }),
      Capsule({ fill: verde ? HECHO : PALETA.accent, width: Math.max(10, parte * w), height: 10, hidden: parte === 0 }));
    const salidaTxt = j.modo === "corre" ? reloj(j.salida) : j.modo === "hecho" && j.exceso > 0 ? "+" + hm(j.exceso) : j.modo === "viaje" || j.modo === "hecho" ? "✓" : "–";
    const extremos = (font) => HStack({ spacing: 0 }, S.t(d.entrada && j.modo !== "sin" ? d.entrada : "Entrada", font, "regular", { color: PALETA.muted }), Spacer({ minLength: 4 }), S.t(salidaTxt, font, "semibold", { color: tinta }));
    const pie = j.modo === "corre" ? "Sales a las " + reloj(j.salida) : j.modo === "pausa" ? "En pausa: el tiempo no corre" : j.modo === "fuera" ? "Has fichado la salida" : j.modo === "hecho" ? (j.exceso > 0 ? hm(j.exceso) + " de más" : "A tu hora") : j.modo === "viaje" ? "No fiches nada más" : j.modo === "sin" ? "Aún no has fichado" : "Cargando";
    const saldo = (nombre, m) => VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" }, second(nombre, 15), t(m == null ? "–" : hm(m), 20, "semibold", { monospacedDigit: true, privacy: true }));
    const refrescar = round("arrow-clockwise", "Actualizar", "refrescar", null, { frameAlign: "topTrailing" });
    const card = { ...root, align: "leading", spacing: 0 }, gap = Spacer({ minLength: 0 });
    const ancho = ctx.width - 40;

    if (f === "small") {
      return VStack(card, hero, gap, rail(ancho), Spacer({ minLength: 0, maxHeight: 8 }), second(pie, 13, { minScale: 0.9, opacity: 0.6 }));
    }
    if (f === "medium") {
      return VStack(card,
        HStack({ spacing: 12, align: "top" }, hero, VStack({ align: "trailing", spacing: 2, width: 96 }, refrescar, second(j.modo === "corre" ? "Sales" : "Trabajado", 15, { frameAlign: "trailing", maxWidth: "infinity" }), t(j.modo === "corre" ? reloj(j.salida) : hm(Math.max(0, j.trabajado || 0)), 20, "semibold", { monospacedDigit: true, frameAlign: "trailing", maxWidth: "infinity" }))),
        gap, extremos(13), Spacer({ minLength: 0, maxHeight: 6 }), rail(ancho));
    }
    const filas = [
      ["Trabajado", j.teoricas ? hm(Math.max(0, j.trabajado)) + " de " + hm(j.teoricas) : "–"],
      ["Hora de salida", j.modo === "corre" ? reloj(j.salida) + (d.comido ? "" : " · " + reloj(j.salida + 1800000) + " si comes") : pie],
    ];
    if (f === "extraLarge") filas.push(["Entrada", d.entrada && j.modo !== "sin" ? d.entrada : "Sin fichar"], ["Comida", d.comido ? "Fichada" : "Mínimo 30 min"]);
    const fila = ([a, b]) => HStack({ spacing: 8, height: 40 }, second(a, 15), Spacer({ minLength: 8 }), t(b, 15, "semibold", { monospacedDigit: true }));
    const bloque = VStack({ spacing: 0 }, filas.map(fila));
    const saldos = HStack({ spacing: 8 }, box({ maxWidth: "infinity", cornerRadius: "concentric" }, saldo("Bolsa de horas", d.bolsa)), box({ maxWidth: "infinity", cornerRadius: "concentric" }, saldo("Horas extras", d.extras)));
    const arriba = VStack({ spacing: 0, align: "leading" }, HStack({ align: "top", spacing: 8 }, hero, refrescar), Spacer({ minLength: 0, maxHeight: 16 }), extremos(13), Spacer({ minLength: 0, maxHeight: 6 }), rail(f === "extraWide" ? (ctx.width - 72) / 2 : ancho));
    const nota = box({ maxWidth: "infinity", cornerRadius: "concentric" }, t("Cómo cuenta el portal", 15, "semibold"), second("Comida: mínimo 30 min", 13), second("Descansos: no cuentan", 13), second("El exceso: pídelo", 13));
    if (f === "extraWide") {
      return HStack({ ...root, spacing: 32, align: "top" }, VStack({ spacing: 16, align: "leading", maxWidth: "infinity", maxHeight: "infinity" }, arriba, gap, nota), VStack({ spacing: 16, maxWidth: "infinity", maxHeight: "infinity" }, saldos, bloque, gap));
    }
    if (f === "extraLarge") return VStack({ ...card, spacing: 16 }, arriba, bloque, nota, gap, saldos);
    return VStack({ ...card, spacing: 16 }, arriba, bloque, gap, saldos);
  },
};

function linea(j) {
  if (j.modo === "corre") return "Sales " + reloj(j.salida);
  if (j.modo === "hecho") return j.exceso > 0 ? "Hecho, +" + hm(j.exceso) : "Jornada hecha";
  if (j.modo === "viaje") return "Día de viaje";
  if (j.modo === "pausa" || j.modo === "fuera") return "Quedan " + hm(j.restante);
  if (j.modo === "sin") return "Jornada " + hm(j.teoricas);
  return "Jornada";
}
