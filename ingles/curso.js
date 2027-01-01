import { BLOQUES, BLOQUES_CERRADOS, actividadHecha, bloqueAbierto, bloqueCompleto, buscarActividad, desfaseCurso, estadoActividad, fechaCorta, fechaLarga, mesesDelCamino, posicionTiempo, rango, resumen } from "./curso-model.mjs?v=20261219a";
import { answersFieldHtml, audioEpisodioHtml, enunciadoHtml, passageShows, textoLecturaHtml } from "./bank-live.mjs?v=20261226audio";

const root = document.getElementById("curso-root");
const audioAbierto = {};

function hoyMadrid() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function progreso() {
  const state = window.state || {};
  return { hoy: hoyMadrid(), attempts: state.attemptByCode || {}, writings: state.writings || [], speakings: state.speakings || [] };
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char]));
}

function anillo(pct, clase) {
  const giro = Math.max(0, Math.min(100, pct)) * 3.6;
  return '<div class="anillo ' + clase + '" style="background:conic-gradient(#7ec8ff ' + giro + 'deg, rgba(255,255,255,.18) 0)"><i>' + pct + '%</i></div>';
}

function chip(estado) {
  if (estado === "completado") return '<span class="chip hecho">Completado</span>';
  if (estado === "en-curso") return '<span class="chip curso">En curso</span>';
  if (estado === "a-medias") return '<span class="chip medias">A medias</span>';
  if (estado === "cerrado") return '<span class="chip cerrado">🔒 Pendiente · Bloque bloqueado</span>';
  return '<span class="chip pendiente">Pendiente</span>';
}

function mostrar() {
  document.documentElement.classList.add("curso-boot");
  document.body.classList.add("curso-on");
  if (root) root.hidden = false;
}

function ocultar() {
  document.documentElement.classList.remove("curso-boot");
  document.body.classList.remove("curso-on");
  if (root) { root.hidden = true; root.innerHTML = ""; }
}

function ejercicio(code) {
  if (window.CH_BY_CODE && window.CH_BY_CODE[code]) return window.CH_BY_CODE[code];
  const pools = [window.CH_PROMPTS && window.CH_PROMPTS.grammar, window.CH_PROMPTS && window.CH_PROMPTS.reading, window.CH_PROMPTS && window.CH_PROMPTS.listening, window.CH_PROMPTS && window.CH_PROMPTS.vocab, window.CH_PLACEMENT];
  for (const pool of pools) {
    const found = (pool || []).find((item) => item.code === code);
    if (found) return found;
  }
  return null;
}

function conSesion() {
  const session = window.chCloud && window.chCloud.session;
  return !!(session && session.user);
}

function engancharSalir() {
  const salir = document.getElementById("curso-salir");
  if (salir) salir.onclick = () => { window.chCloud.signOut(); render(); };
}

function pintarCuenta() {
  const form = document.getElementById("curso-cuenta");
  const salir = document.getElementById("curso-salir");
  if (salir) salir.onclick = () => { window.chCloud.signOut(); location.reload(); };
  if (!form) return;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const msg = document.getElementById("curso-msg");
    try {
      await window.chCloud.signIn(document.getElementById("curso-email").value.trim(), document.getElementById("curso-pass").value);
      if (msg) msg.textContent = "Sesión abierta.";
      render();
    } catch (error) {
      if (msg) msg.textContent = error.message;
    }
  };
  const crear = document.getElementById("curso-crear");
  if (crear) crear.onclick = async () => {
    const msg = document.getElementById("curso-msg");
    try {
      const text = await window.chCloud.signUp(document.getElementById("curso-email").value.trim(), document.getElementById("curso-pass").value);
      render();
      const aviso = document.getElementById("curso-msg");
      if (aviso && !conSesion()) aviso.textContent = text;
    } catch (error) {
      if (msg) msg.textContent = error.message;
    }
  };
}

function cabecera() {
  return '<header class="camino-top"><div class="emblema" aria-hidden="true"><div>CH<small>HOUSE</small></div></div><div class="marca"><b>The Cambridge House</b><span>Tu camino de B2 a C1 · Aprende. Practica. Avanza.</span></div><div class="top-derecha"><nav class="top-acciones" aria-label="Programación, Anexos y Biblia"><button type="button" class="anexos-btn top-btn" id="curso-programacion-btn"><span aria-hidden="true">📅</span> Programación</button><button type="button" class="anexos-btn top-btn" id="curso-anexos-btn"><span aria-hidden="true">📎</span> Anexos <b id="curso-anexos-n" hidden></b></button><button type="button" class="anexos-btn top-btn" id="curso-biblia-btn"><span aria-hidden="true">📖</span> Biblia</button></nav><button type="button" class="salir" id="curso-salir">Salir</button></div><svg class="skyline" viewBox="0 0 280 78" aria-hidden="true"><path fill="#16386a" d="M0 78V48h18v-16h10v16h14V30h22v48h16V22h8v-14h6v14h8v56h20V36h28v42h12V18h10V6h8v12h10v60h16V40h24v38h18V28h20v50z"/><circle cx="214" cy="28" r="5" fill="#9fd0ff"/></svg></header>';
}

function engancharTop() {
  const programacionBtn = document.getElementById("curso-programacion-btn");
  if (programacionBtn) programacionBtn.onclick = () => { location.hash = "#/programacion"; };
  const anexos = document.getElementById("curso-anexos-btn");
  if (anexos) anexos.onclick = () => { location.hash = "#/anexos"; };
  const biblia = document.getElementById("curso-biblia-btn");
  if (biblia) biblia.onclick = () => { location.hash = "#/biblia"; };
  engancharSalir();
  void marcarCuentaAnexos();
}

function textoDesfase(desfase) {
  if (desfase.estado === "adelantado") return desfase.dias === 1 ? "1 día adelantado" : desfase.dias + " días adelantado";
  if (desfase.estado === "retraso") return desfase.dias === 1 ? "1 día de retraso" : desfase.dias + " días de retraso";
  return "Al día";
}

function lineaTiempo(datos) {
  const desfase = desfaseCurso(datos);
  const hecho = Math.round(desfase.realPct * 1000) / 10;
  const hoyPct = Math.round(desfase.planPct * 1000) / 10;
  const tuPct = Math.round((desfase.realFecha ? posicionTiempo(desfase.realFecha) : 0) * 1000) / 10;
  const meses = mesesDelCamino().map((mes) => {
    const left = Math.round(posicionTiempo(mes.iso) * 1000) / 10;
    return '<span style="left:' + left + '%">' + mes.etiqueta + "</span>";
  }).join("");
  const claseHoy = hoyPct < 8 ? "tiempo-hoy inicio" : "tiempo-hoy";
  const claseTu = tuPct < 8 ? "tiempo-tu inicio" : "tiempo-tu";
  const planTxt = fechaCorta(desfase.planFecha);
  const realTxt = desfase.realFecha ? fechaCorta(desfase.realFecha) : "Sin avance";
  return '<section class="tiempo-bloque"><div class="tiempo-desfase ' + desfase.estado + '"><b>' + desfase.dias + '</b><span>' + textoDesfase(desfase) + '</span></div><p class="tiempo-leyenda"><span><i class="plan"></i> Plan hoy · ' + planTxt + '</span><span><i class="tu"></i> Tú · ' + realTxt + '</span></p><div class="tiempo-scroll"><div class="tiempo" role="img" aria-label="Plan de hoy frente a tu avance real"><div class="tiempo-barra"><i style="width:' + hecho + '%"></i><b class="' + claseHoy + '" style="left:' + hoyPct + '%">Hoy</b><em class="' + claseTu + '" style="left:' + tuPct + '%">Tú</em></div><div class="tiempo-meses">' + meses + "</div></div></div></section>";
}

function profesorDe(actividad) {
  if (actividad.kind === "writing") return "Emma";
  if (actividad.kind === "speaking") return "James";
  if (/listening|vocabulary/i.test(actividad.titulo)) return "Sarah";
  return "Oliver";
}

function adjuntosGuardados() {
  try { return JSON.parse(localStorage.getItem("ch-programacion-adjuntos") || "{}"); } catch { return {}; }
}

function diaCorto(iso) {
  const dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const [year, month, day] = iso.split("-").map(Number);
  return dias[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] + " " + fechaCorta(iso);
}

function explicacionDe(actividad) {
  const textos = {
    "b0-reading": "Comprensión lectora del examen inicial",
    "b0-uoe": "Gramática y vocabulario del examen inicial",
    "b0-listening": "Comprensión auditiva del examen inicial",
    "b0-writing": "Ensayo de opinión del examen inicial",
    "b0-speaking": "Conversación del examen inicial",
    "b1-p1": "Huecos con opciones: vocabulario en contexto",
    "b1-p2": "Huecos abiertos: gramática en contexto",
    "b1-p3": "Formación de palabras a partir de una raíz",
    "b1-p4": "Transformar frases con una palabra clave",
    "b1-r56": "Lectura: preguntas y textos que encajan",
    "b1-r78": "Lectura: emparejar y completar el texto",
    "b1-voc": "Vocabulario y escucha de la semana",
  };
  if (textos[actividad.id]) return textos[actividad.id];
  if (actividad.kind === "writing") return "Redacción para entregar";
  if (actividad.kind === "speaking") return "Práctica oral guiada";
  return "Ejercicios del bloque";
}

function programacion(datos) {
  const adjuntos = adjuntosGuardados();
  const hoy = hoyMadrid();
  const items = BLOQUES.flatMap((bloque, indice) => bloque.actividades.map((actividad) => ({ bloque, indice, actividad })))
    .sort((a, b) => a.actividad.fecha.localeCompare(b.actividad.fecha) || a.indice - b.indice);
  const deHoy = items.filter(({ actividad }) => actividad.fecha === hoy);
  const hechas = items.filter(({ actividad }) => actividadHecha(actividad, datos)).length;
  const pendientes = items.length - hechas;
  const resumenHoy = deHoy.length
    ? "⭐ Hoy toca: " + deHoy.map(({ actividad }) => escapeHtml(actividad.titulo)).join(" · ")
    : "⭐ Hoy no toca tarea";
  const resumen = '<div class="prog-resumen"><span class="prog-resumen-hoy">' + resumenHoy + '</span><span class="prog-resumen-chip hecho">✅ ' + hechas + ' hechas</span><span class="prog-resumen-chip pendiente">⏳ ' + pendientes + ' pendientes</span></div>';
  let diaAnterior = "";
  const filas = items.map(({ indice, actividad }) => {
      const abierto = bloqueAbierto(indice, datos);
      const estado = abierto ? estadoActividad(actividad, datos) : "cerrado";
      const status = abierto ? chip(estado) : '<span class="chip cerrado">🔒 Bloqueado</span>';
      const tarea = abierto
        ? '<button class="prog-tarea" type="button" data-ir="' + actividad.id + '">' + escapeHtml(actividad.titulo) + "</button>"
        : "<span>" + escapeHtml(actividad.titulo) + "</span>";
      const adjunto = adjuntos[actividad.id];
      const etiqueta = adjunto ? "📎 " + escapeHtml(adjunto) : "📎 Adjuntar";
      const esHoy = actividad.fecha === hoy;
      const esPasado = actividad.fecha < hoy;
      const nuevoDia = actividad.fecha !== diaAnterior;
      diaAnterior = actividad.fecha;
      const [year, month, day] = actividad.fecha.split("-").map(Number);
      const dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
      const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
      const diaSemana = dias[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
      const dia = '<span class="prog-dia-badge"><small>' + diaSemana + '</small><b>' + day + '</b><small>' + meses[month - 1] + "</small></span>" + (esHoy ? '<span class="prog-hoy-pill">HOY</span>' : "");
      const profesor = profesorDe(actividad);
      const clases = "prog-fila estado-" + estado + (esHoy ? " es-hoy" : "") + (esPasado && !esHoy ? " es-pasado" : "") + (nuevoDia ? " nuevo-dia" : "");
      return '<tr class="' + clases + '"' + (esHoy && nuevoDia ? ' id="prog-hoy"' : "") + '><td class="prog-dia">' + dia + "</td><td>" + tarea + '</td><td class="prog-explicacion">' + escapeHtml(explicacionDe(actividad)) + '</td><td><span class="prog-profesor"><i>' + profesor.charAt(0) + "</i>" + profesor + '</span></td><td class="prog-status">' + status + '</td><td><label class="prog-adjunto" title="' + escapeHtml(adjunto || "Adjuntar documento") + '">' + etiqueta + '<input type="file" data-adjunto="' + actividad.id + '" hidden></label></td></tr>';
    }).join("");
  return '<section class="panel programacion"><div class="prog-head"><h2>📅 Programación</h2><span>Día a día</span></div>' + resumen + '<div class="prog-scroll"><table class="prog-tabla"><thead><tr><th>Día</th><th>Tarea</th><th>Explicación</th><th>Profesor</th><th>Status</th><th>Adjunto</th></tr></thead><tbody>' + filas + "</tbody></table></div></section>";
}

function engancharAdjuntos() {
  root.querySelectorAll("[data-adjunto]").forEach((input) => {
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const adjuntos = adjuntosGuardados();
      adjuntos[input.dataset.adjunto] = file.name;
      try { localStorage.setItem("ch-programacion-adjuntos", JSON.stringify(adjuntos)); } catch {}
      const etiqueta = input.closest(".prog-adjunto");
      if (etiqueta) { etiqueta.title = file.name; etiqueta.firstChild.textContent = "📎 " + file.name; }
    };
  });
}

function bloqueCero(datos, vista) {
  const bloque = BLOQUES[0];
  const estado = bloqueCompleto(bloque, datos) ? "completado" : vista.hechas > 0 && vista.bloque.id === "b0" ? "en-curso" : "pendiente";
  const siguiente = bloque.actividades.find((item) => !actividadHecha(item, datos)) || bloque.actividades[0];
  return '<article class="bloque oro"><div class="bloque-head"><div class="ico" aria-hidden="true">📋</div><div><div class="kicker">BLOQUE 0</div><h2>Examen inicial</h2><div class="cuando">📅 ' + fechaLarga(bloque.desde) + " " + chip(estado) + '</div><p>Reading, Use of English, Listening, Writing y Speaking</p></div><button class="abrir" type="button" data-ir="' + siguiente.id + '">▶ Comenzar examen</button></div></article>';
}

function bloqueUno(datos) {
  const abierto = bloqueAbierto(1, datos);
  const bloque = BLOQUES[1];
  if (!abierto) {
    return '<article class="bloque navy"><div class="bloque-head"><div class="ico" aria-hidden="true">🔒</div><div><div class="kicker">BLOQUE 1</div><h2>Semana 1 (Consolidación B2)</h2><div class="cuando">📅 ' + rango(bloque.desde, bloque.hasta) + " " + chip("cerrado") + '</div><p>Se desbloquea al completar el examen inicial.</p></div></div></article>';
  }
  const hechas = bloque.actividades.filter((item) => actividadHecha(item, datos)).length;
  const total = bloque.actividades.length;
  const pct = Math.round((hechas / total) * 100);
  const estado = hechas === total ? "completado" : hechas ? "a-medias" : "pendiente";
  const filas = bloque.actividades.map((item) => {
    const hecho = actividadHecha(item, datos);
    const parcial = estadoActividad(item, datos);
    return '<button class="item" type="button" data-ir="' + item.id + '"><span class="tick ' + (hecho ? "on" : "") + '">' + (hecho ? "✓" : "") + '</span><span><b>' + escapeHtml(item.titulo) + "</b><small>" + fechaCorta(item.fecha) + "</small></span><span>" + (hecho ? '<span class="chip hecho">Hecho</span>' : chip(parcial)) + "</span></button>";
  }).join("");
  return '<article class="bloque navy"><div class="bloque-head"><div class="ico" aria-hidden="true">📘</div><div><div class="kicker">BLOQUE 1</div><h2>Semana 1 (Consolidación B2)</h2><div class="cuando">📅 ' + rango(bloque.desde, bloque.hasta) + " " + chip(estado) + "</div></div><div class=\"lado\">" + anillo(pct, "mini-anillo") + "<small>" + hechas + "/" + total + " actividades</small></div></div><div class=\"bloque-body\"><div class=\"lista\">" + filas + "</div></div></article>";
}

function cerrados() {
  return '<section class="bloques-cerrados">' + BLOQUES_CERRADOS.map((bloque) => '<article class="bloque navy"><div class="bloque-head"><div class="ico" aria-hidden="true">🔒</div><div><div class="kicker">' + bloque.kicker + "</div><h2>" + escapeHtml(bloque.titulo) + '</h2><div class="cuando">📅 ' + rango(bloque.desde, bloque.hasta) + " " + chip("cerrado") + '</div><p>Se desbloquea al completar el bloque anterior.</p></div></div></article>').join("") + "</section>";
}

function pies(vista) {
  const fecha = vista.siguiente ? fechaLarga(vista.siguiente.fecha) : "Sin pendiente";
  const cual = vista.bloque ? vista.bloque.kicker : "";
  const plazo = vista.retrasado ? '<b class="retraso">Retrasado</b>' : '<b class="en-plazo">En plazo</b>';
  return '<section class="pies"><article class="panel"><span>📅</span><span>Próxima recomendación</span><b>' + fecha + "</b><small>" + cual + '</small></article><article class="panel"><span>⏳</span><span>Seguimiento de fechas</span>' + plazo + '</article><article class="panel"><span>⭐</span><span>Tu plan semanal</span><b>45 min diarios</b><small>5 días por semana</small></article></section>';
}

async function leerAnexos() {
  if (!window.chCloud || !window.chCloud.listAnexos) return [];
  const rows = await window.chCloud.listAnexos();
  return Array.isArray(rows) ? rows : [];
}

function htmlAnexos(rows) {
  if (!rows.length) return "<p>Aún no hay anexos.</p>";
  return rows.map((row) => '<article class="anexo"><b>' + escapeHtml(row.titulo) + "</b><p>" + escapeHtml(row.cuerpo || "") + "</p>" + (row.url ? '<a href="' + escapeHtml(row.url) + '" target="_blank" rel="noopener noreferrer">Abrir</a>' : "") + "</article>").join("");
}

async function marcarCuentaAnexos() {
  const marca = document.getElementById("curso-anexos-n");
  if (!marca) return;
  const rows = await leerAnexos();
  if (!rows.length) return;
  marca.hidden = false;
  marca.textContent = String(rows.length);
}

function pintarAnexosPagina() {
  root.innerHTML = '<div class="camino"><div class="camino-wrap">' + cabecera() + '<button class="volver" type="button" id="curso-volver">← Volver</button><h1>Anexos</h1><div id="curso-anexos"><p>Aún no hay anexos.</p></div></div></div>';
  document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; };
  engancharTop();
  void leerAnexos().then((rows) => {
    const host = document.getElementById("curso-anexos");
    if (host) host.innerHTML = htmlAnexos(rows);
  });
}

function pintarProgramacionPagina() {
  const datos = progreso();
  root.innerHTML = '<div class="camino programacion-pagina"><div class="camino-wrap">' + cabecera() + '<button class="volver" type="button" id="curso-volver">← Volver</button><h1>Programación</h1>' + programacion(datos) + "</div></div>";
  document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; };
  root.querySelectorAll("[data-ir]").forEach((button) => { button.onclick = () => { location.hash = "#/actividad/" + button.dataset.ir; }; });
  engancharAdjuntos();
  engancharTop();
  const filaHoy = document.getElementById("prog-hoy");
  if (filaHoy) filaHoy.scrollIntoView({ block: "center" });
}

function pintarBibliaPagina() {
  root.innerHTML = '<div class="camino biblia-pagina"><div class="camino-wrap">' + cabecera() + '<button class="volver" type="button" id="curso-volver">← Volver</button><h1>Biblia</h1><iframe class="biblia-marco" src="biblia.html?v=20261223formatos" title="Biblia de inglés"></iframe></div></div>';
  document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; };
  engancharTop();
  // Al abrir un tema, la biblia avisa y el tema se queda con la página
  // entera: sin cabecera Cambridge encima, solo el tema y su
  // «Volver al temario». Al volver al temario se restaura la cabecera.
  const pagina = root.querySelector(".biblia-pagina");
  const alMensaje = (event) => {
    if (event.origin !== location.origin) return;
    if (!event.data || event.data.type !== "biblia-tema") return;
    if (!document.body.contains(pagina)) { window.removeEventListener("message", alMensaje); return; }
    pagina.classList.toggle("tema-entero", Boolean(event.data.abierto));
    window.scrollTo(0, 0);
  };
  window.addEventListener("message", alMensaje);
}

function pintarCamino() {
  const datos = progreso();
  const vista = resumen(datos);
  const texto = vista.bloque && vista.bloque.id === "b0"
    ? "Avanza en el Bloque 0 y completa el examen inicial."
    : vista.siguiente
      ? "Sigue con " + vista.siguiente.titulo + " para desbloquear el siguiente bloque."
      : "Has completado los bloques que ya están abiertos.";
  root.innerHTML = '<div class="camino"><div class="camino-wrap">' + cabecera() + lineaTiempo(datos) +
    '<section class="fila"><article class="panel progreso">' + anillo(vista.pct, "") + '<div><b>Progreso general</b><span>' + vista.hechas + " de " + vista.total + ' actividades completadas</span><div class="barra"><i style="width:' + vista.pct + '%"></i></div></div></article><article class="panel reco"><div class="bombilla" aria-hidden="true">💡</div><div><b>Recomendación de la semana</b><span>' + escapeHtml(texto) + "</span></div></article></section>" +
    bloqueCero(datos, vista) + bloqueUno(datos) + cerrados() +
    pies(vista) + '<button class="academia" type="button" id="curso-academia">Resto de la academia</button></div></div>';
  root.querySelectorAll("[data-ir]").forEach((button) => { button.onclick = () => { location.hash = "#/actividad/" + button.dataset.ir; }; });
  const academia = document.getElementById("curso-academia");
  if (academia) academia.onclick = () => { if (window.go) window.go("home"); };
  engancharTop();
}

function preguntaHtml(item, showTexto) {
  if (!item) return "<p class=\"aviso\">Material próximamente.</p>";
  const texto = showTexto ? textoLecturaHtml(item.texto) : "";
  const audio = audioEpisodioHtml(item, 'data-audio="' + escapeHtml(item.code) + '"');
  const field = answersFieldHtml(item, { name: "q-" + item.code, textAttribute: "data-texto", placeholder: "Tu respuesta" });
  const hecho = ejercicioHechoLocal(item.code);
  return '<div class="pregunta">' + texto + enunciadoHtml(item.q) + audio + field + '<div class="row"><button class="enviar" type="button" data-enviar="' + item.code + '">' + (hecho ? "Enviada" : "Enviar") + '</button></div><p class="aviso" id="aviso-' + item.code + '"></p></div>';
}

function ejercicioHechoLocal(code) {
  const registro = (window.state && window.state.attemptByCode || {})[code];
  return !!(registro && registro.status && registro.status !== "empty" && registro.counts !== false);
}

function pintarActividad(id) {
  const found = buscarActividad(id);
  if (!found) { root.innerHTML = '<div class="camino"><div class="camino-wrap"><button class="volver" type="button" id="curso-volver">← Volver</button><p>Esa actividad no está en el camino.</p></div></div>'; document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; }; return; }
  const indice = BLOQUES.findIndex((bloque) => bloque.id === found.bloque.id);
  if (!bloqueAbierto(indice, progreso())) {
    root.innerHTML = '<div class="camino"><div class="camino-wrap"><button class="volver" type="button" id="curso-volver">← Volver</button><h1>Bloque bloqueado</h1><p>Se abre cuando el bloque anterior está completado.</p></div></div>';
    document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; };
    return;
  }
  const actividad = found.actividad;
  let cuerpo = "";
  if (actividad.kind === "writing") {
    cuerpo = '<div class="pregunta pregunta-redaccion"><p>' + escapeHtml(actividad.prompt) + '</p><textarea id="curso-texto" class="input" rows="8" placeholder="Escribe el ensayo"></textarea><button class="enviar" type="button" id="curso-writing">Enviar</button><p class="aviso" id="curso-writing-msg"></p></div>';
  } else if (actividad.kind === "speaking") {
    cuerpo = '<div class="pregunta pregunta-redaccion"><p>' + escapeHtml(actividad.prompt) + '</p><textarea id="curso-habla" class="input" rows="5" placeholder="Tu respuesta en inglés"></textarea><button class="enviar" type="button" id="curso-speaking">Enviar turno</button><p class="aviso" id="curso-speaking-msg"></p></div>';
  } else {
    const items = (actividad.codes || []).map((code) => ejercicio(code));
    const shows = passageShows(items);
    cuerpo = items.some(Boolean) ? '<div class="actividad-ejercicios">' + items.map((item, index) => preguntaHtml(item, shows[index])).join("") + "</div>" : "<p class=\"aviso\">Material próximamente.</p>";
  }
  const hecha = actividadHecha(actividad, progreso()) ? '<p class="chip hecho">Completado</p>' : "";
  root.innerHTML = '<div class="camino actividad"><div class="camino-wrap">' + cabecera() + '<button class="volver" type="button" id="curso-volver">← Volver</button><p class="kicker">' + escapeHtml(found.bloque.kicker) + " · " + fechaLarga(actividad.fecha) + "</p><h1>" + escapeHtml(actividad.titulo) + "</h1>" + hecha + cuerpo + "</div></div>";
  document.getElementById("curso-volver").onclick = () => { location.hash = "#/camino"; };
  engancharTop();
  root.querySelectorAll("[data-audio]").forEach((link) => {
    const mark = () => { audioAbierto[link.dataset.audio] = true; };
    link.addEventListener("click", mark);
    const player = link.parentElement && link.parentElement.querySelector("audio.audio-inline");
    if (player) player.addEventListener("play", mark);
  });
  root.querySelectorAll("[data-enviar]").forEach((button) => { button.onclick = () => enviarEjercicio(button.dataset.enviar); });
  const writing = document.getElementById("curso-writing");
  if (writing) writing.onclick = () => enviarWriting(actividad);
  const speaking = document.getElementById("curso-speaking");
  if (speaking) speaking.onclick = () => enviarSpeaking(actividad);
}

async function enviarEjercicio(code) {
  const box = document.getElementById("aviso-" + code);
  const chosen = root.querySelector('input[name="q-' + code + '"]:checked');
  const typed = root.querySelector('[data-texto="' + code + '"]');
  const answer = chosen ? chosen.value : typed ? typed.value : "";
  if (!String(answer).trim()) { if (box) box.textContent = "Escribe o elige una respuesta."; return; }
  if (box) box.textContent = "Corrigiendo…";
  const item = ejercicio(code);
  const data = await window.chCloud.grade(code, answer, "camino", !!(item && item.audioUrl && audioAbierto[code]) || !(item && item.audioUrl));
  if (box) box.textContent = data.pending ? data.message : (data.status === "correct" ? "Hecho." : "Respuesta registrada.");
}

async function enviarWriting(actividad) {
  const text = document.getElementById("curso-texto").value.trim();
  const box = document.getElementById("curso-writing-msg");
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  if (words < 30) { box.textContent = "Escribe al menos 30 palabras."; return; }
  const data = await window.chCloud.saveWriting({ kind: "essay", promptCode: actividad.promptCode, body: text, words });
  box.textContent = data && data.pending ? data.message : "Ensayo guardado.";
  if (!(data && data.pending)) render();
}

async function enviarSpeaking(actividad) {
  const text = document.getElementById("curso-habla").value.trim();
  const box = document.getElementById("curso-speaking-msg");
  if (!text) { box.textContent = "Escribe un turno."; return; }
  const data = await window.chCloud.saveSpeaking({ part: 1, duration: 45, cap: 8, turns: [{ activity: actividad.id, text }] });
  box.textContent = data && data.pending ? data.message : "Turno guardado.";
  if (!(data && data.pending)) render();
}

function pintarEntrada() {
  root.innerHTML = '<div class="camino"><div class="camino-wrap entrada-pantalla"><div class="emblema" aria-hidden="true"><div>CH<small>HOUSE</small></div></div><h1>The Cambridge House</h1><p>Tu camino de B2 a C1 · Aprende. Practica. Avanza.</p><form class="cuenta" id="curso-cuenta"><input id="curso-email" type="email" placeholder="Correo" autocomplete="username"><input id="curso-pass" type="password" placeholder="Contraseña" autocomplete="current-password"><button type="submit">Entrar</button><button type="button" id="curso-crear">Crear cuenta</button><p class="aviso" id="curso-msg"></p></form></div></div>';
  pintarCuenta();
}

function esRutaCurso(hash) {
  return !hash || hash === "#/camino" || hash === "#camino" || hash === "#/anexos" || hash === "#/biblia" || hash === "#/programacion" || hash.startsWith("#/actividad/");
}

function render() {
  const hash = location.hash || "";
  if (!esRutaCurso(hash)) {
    location.replace(location.pathname + location.search + "#/camino");
    return;
  }
  mostrar();
  if (!conSesion()) { pintarEntrada(); return; }
  if (hash === "#/anexos") { pintarAnexosPagina(); window.scrollTo(0, 0); return; }
  if (hash === "#/biblia") { pintarBibliaPagina(); window.scrollTo(0, 0); return; }
  if (hash === "#/programacion") { pintarProgramacionPagina(); window.scrollTo(0, 0); return; }
  if (hash.startsWith("#/actividad/")) {
    pintarActividad(decodeURIComponent(hash.slice("#/actividad/".length)));
    window.scrollTo(0, 0);
    return;
  }
  pintarCamino();
}

window.chCursoRefresh = render;
window.chCursoHide = () => { if (location.hash.startsWith("#/")) history.pushState(null, "", location.pathname + location.search); ocultar(); };
window.addEventListener("hashchange", render);
render();
