/** Live ch_exercise_bank rows replace bank.js per skill. bank.js stays the offline fallback. */

export const EXERCISE_BANK_SELECT = "id,code,skill,part,type,prompt,options,grammar,level,audio_url,accent,duration_label,sort";
export const EXERCISE_BANK_ORDER = "sort.asc,code.asc";
const MARKER = "\n\n❓ ";

export function exerciseBankPath() {
  return "/rest/v1/ch_exercise_bank?select=" + EXERCISE_BANK_SELECT + "&order=" + EXERCISE_BANK_ORDER;
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char]));
}

export function splitExercisePrompt(prompt) {
  const text = String(prompt ?? "");
  const at = text.indexOf(MARKER);
  if (at === -1) return { texto: "", q: text };
  return { texto: text.slice(0, at).trim(), q: text.slice(at + MARKER.length).trim() };
}

export function parseOptions(options) {
  if (options == null || options === "") return null;
  let value = options;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return null; }
  }
  if (!Array.isArray(value)) return null;
  return value.map((option) => String(option));
}

function partKey(part) {
  return part == null || part === "" ? "" : String(part);
}

function bySortCode(a, b) {
  const as = Number(a.sort) || 0;
  const bs = Number(b.sort) || 0;
  if (as !== bs) return as - bs;
  return String(a.code).localeCompare(String(b.code));
}

function byPartThenSort(a, b) {
  const ap = a.part == null || a.part === "" ? 1000 : Number(a.part);
  const bp = b.part == null || b.part === "" ? 1000 : Number(b.part);
  if (Number.isFinite(ap) && Number.isFinite(bp) && ap !== bp) return ap - bp;
  return bySortCode(a, b);
}

export function itemFromRow(row, fallback) {
  if (!row || !row.code) return null;
  const split = splitExercisePrompt(row.prompt);
  const type = row.type === "choice" ? "choice" : "text";
  const options = parseOptions(row.options);
  const item = {
    id: row.id,
    code: row.code,
    skill: row.skill,
    part: row.part == null || row.part === "" ? null : Number(row.part),
    type,
    grammar: row.grammar || "",
    level: row.level || "",
    q: split.q,
    texto: split.texto,
    audioUrl: row.audio_url || "",
    accent: row.accent || "",
    duration: row.duration_label || "",
    sort: Number(row.sort) || 0,
  };
  if (fallback && fallback.keyword) item.keyword = fallback.keyword;
  if (type === "choice") item.answers = options || [];
  return item;
}

function offlineItems(state) {
  const items = [];
  for (const list of Object.values(state.prompts || {})) {
    if (Array.isArray(list)) items.push(...list);
  }
  if (Array.isArray(state.placement)) items.push(...state.placement);
  if (Array.isArray(state.muestra)) items.push(...state.muestra);
  return items;
}

function indexByCode(items) {
  const map = new Map();
  for (const item of items) {
    if (item && item.code && !map.has(item.code)) map.set(item.code, item);
  }
  return map;
}

function groupBySkill(items) {
  const map = new Map();
  for (const item of items) {
    if (!map.has(item.skill)) map.set(item.skill, []);
    map.get(item.skill).push(item);
  }
  return map;
}

function syncActivity(activity, liveBySkill, offlineByCode) {
  if (!Array.isArray(activity.codes) || !activity.codes.length) return;
  const original = activity.codes.slice();
  const groups = [];
  const seen = new Set();
  for (const code of original) {
    const item = offlineByCode.get(code);
    if (!item) continue;
    const key = item.skill + "\0" + partKey(item.part);
    if (seen.has(key)) continue;
    seen.add(key);
    groups.push({ skill: item.skill, part: partKey(item.part) });
  }
  const next = [];
  for (const group of groups) {
    const liveItems = liveBySkill.get(group.skill);
    if (liveItems && liveItems.length) {
      const matched = liveItems.filter((item) => partKey(item.part) === group.part).slice().sort(bySortCode);
      for (const item of matched) next.push(item.code);
    } else {
      for (const code of original) {
        const item = offlineByCode.get(code);
        if (item && item.skill === group.skill && partKey(item.part) === group.part) next.push(code);
      }
    }
  }
  for (const code of original) {
    if (!offlineByCode.has(code) && !next.includes(code)) next.push(code);
  }
  if (next.length) activity.codes = next;
}

function expandMixed(codes, liveBySkill, liveByCode, offlineByCode, offlineCodes) {
  const kept = [];
  const groups = [];
  const seen = new Set();
  for (const code of codes) {
    const item = liveByCode.get(code) || offlineByCode.get(code);
    if (!item) {
      kept.push({ code, skill: "", part: "" });
      continue;
    }
    if (liveBySkill.has(item.skill) && !liveByCode.has(code)) continue;
    const part = partKey(item.part);
    kept.push({ code, skill: item.skill, part });
    const key = item.skill + "\0" + part;
    if (!seen.has(key)) {
      seen.add(key);
      groups.push({ skill: item.skill, part, key });
    }
  }
  const extrasByGroup = new Map();
  for (const group of groups) {
    const liveItems = liveBySkill.get(group.skill) || [];
    const extras = liveItems
      .filter((item) => partKey(item.part) === group.part && !offlineCodes.has(item.code))
      .slice()
      .sort(bySortCode);
    extrasByGroup.set(group.key, extras);
  }
  const out = [];
  const emitted = new Set();
  for (let i = 0; i < kept.length; i++) {
    const row = kept[i];
    out.push(row.code);
    const later = kept.slice(i + 1).some((other) => other.skill === row.skill && other.part === row.part);
    if (later) continue;
    const extras = extrasByGroup.get(row.skill + "\0" + row.part) || [];
    for (const extra of extras) {
      if (emitted.has(extra.code) || out.includes(extra.code)) continue;
      out.push(extra.code);
      emitted.add(extra.code);
    }
  }
  return out;
}

export function exerciseIndex(state) {
  const map = {};
  for (const list of Object.values(state.prompts || {})) {
    for (const item of list || []) if (item && item.code) map[item.code] = item;
  }
  for (const item of state.placement || []) if (item && item.code) map[item.code] = item;
  for (const item of state.muestra || []) if (item && item.code && !map[item.code]) map[item.code] = item;
  return map;
}

export function hydrateExerciseLists(state, rows) {
  const source = state || {};
  const offline = offlineItems(source);
  const offlineByCode = indexByCode(offline);
  const offlineCodes = new Set(offlineByCode.keys());
  const live = [];
  const seen = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    const item = itemFromRow(row, offlineByCode.get(row && row.code));
    if (!item || seen.has(item.code)) continue;
    seen.add(item.code);
    live.push(item);
  }
  live.sort(bySortCode);
  const liveBySkill = groupBySkill(live);
  const liveByCode = indexByCode(live);
  const prompts = source.prompts || {};
  for (const skill of Object.keys(prompts)) {
    const next = liveBySkill.get(skill);
    if (next && next.length) prompts[skill] = next.slice().sort(byPartThenSort);
  }
  if (Array.isArray(source.placement)) {
    const next = liveBySkill.get("placement");
    if (next && next.length) source.placement.splice(0, source.placement.length, ...next.slice().sort(bySortCode));
  }
  const mocks = source.mocks || {};
  for (const skill of ["reading", "listening", "grammar"]) {
    const next = liveBySkill.get(skill);
    if (next && next.length && Array.isArray(mocks[skill])) mocks[skill] = next.slice().sort(byPartThenSort).map((item) => item.code);
  }
  for (const kind of ["mini", "full"]) {
    if (!Array.isArray(mocks[kind])) continue;
    mocks[kind] = expandMixed(mocks[kind], liveBySkill, liveByCode, offlineByCode, offlineCodes);
  }
  for (const block of source.blocks || []) {
    for (const activity of block.actividades || []) syncActivity(activity, liveBySkill, offlineByCode);
  }
  return { items: live, byCode: liveByCode };
}

export function textoLecturaHtml(texto) {
  if (!texto) return "";
  return '<div class="texto-lectura">' + escapeHtml(texto) + "</div>";
}

export function enunciadoHtml(question) {
  return '<b class="enunciado">' + escapeHtml(question ?? "") + "</b>";
}

export function isDirectAudioUrl(url) {
  const path = String(url || "").trim().split("#")[0].split("?")[0];
  return /\.(mp3|m4a|ogg|wav|aac)$/i.test(path);
}

export function audioEpisodioHtml(item, attrs) {
  if (!item || !item.audioUrl) return "";
  const extra = attrs ? " " + attrs : "";
  const bits = [item.duration, item.accent].filter((bit) => String(bit || "").trim());
  const meta = bits.length ? ' <span class="mini">' + bits.map((bit) => escapeHtml(bit)).join(" · ") + "</span>" : "";
  const href = escapeHtml(item.audioUrl);
  const player = isDirectAudioUrl(item.audioUrl)
    ? '<audio class="audio-inline" controls preload="none" src="' + href + '"></audio>'
    : "";
  return '<p class="audio-episodio"><a class="btn small primary" href="' + href + '" target="_blank" rel="noopener noreferrer"' + extra + ">Abrir audio en otra pestaña</a>" + meta + player + "</p>";
}

export function answersFieldHtml(item, options = {}) {
  const name = options.name || ("q-" + (item.code || ""));
  if (item.type === "choice") {
    return (item.answers || []).map((option) => '<label><input type="radio" name="' + escapeHtml(name) + '" value="' + escapeHtml(option) + '"> ' + escapeHtml(option) + "</label>").join("");
  }
  const attrName = options.textAttribute || "data-texto";
  const placeholder = options.placeholder || "Tu respuesta";
  return '<input class="input" type="text" ' + attrName + '="' + escapeHtml(item.code || "") + '" placeholder="' + escapeHtml(placeholder) + '">';
}

export function passageShows(items) {
  let previous = "";
  return (items || []).map((item) => {
    const texto = item && item.texto ? item.texto : "";
    const show = !!texto && texto !== previous;
    previous = texto;
    return show;
  });
}

export function questionBlockHtml(item, showTexto, options = {}) {
  if (!item) return "";
  const texto = showTexto ? textoLecturaHtml(item.texto) : "";
  const audio = audioEpisodioHtml(item, options.audioAttrs || "");
  return texto + enunciadoHtml(item.q) + audio + answersFieldHtml(item, options);
}
