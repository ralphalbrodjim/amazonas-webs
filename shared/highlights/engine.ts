import { createHighlight, deleteHighlight, listHighlights, onHighlightsChanged, updateHighlight } from "./api";
import { buildAnchor, locateAnchor, rangeFromOffsets, selectionOffsets } from "./anchor";
import { readHighlightSession, signInHighlight } from "./session";
import { HIGHLIGHT_COLORS, type GlobalHighlight, type HighlightColor, type HighlightDoc } from "./types";
import highlightCss from "../highlights.css?inline";

function ensureHighlightCss() {
  if (document.getElementById("hl-css")) return;
  const style = document.createElement("style");
  style.id = "hl-css";
  style.textContent = highlightCss;
  document.head.appendChild(style);
}

type AttachOptions = HighlightDoc & {
  root: HTMLElement;
  onMissingSession?: () => void;
};

type MenuState = {
  x: number;
  y: number;
  highlight: GlobalHighlight | null;
  selection: { start: number; end: number; text: string } | null;
};

const attached = new WeakMap<HTMLElement, () => void>();

function closestMark(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Element)) return null;
  return node.closest("mark.hl-mark");
}

function clearMarks(root: HTMLElement) {
  root.querySelectorAll("mark.hl-mark").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });
}

function wrapRange(range: Range, highlight: GlobalHighlight) {
  const mark = document.createElement("mark");
  mark.className = "hl-mark";
  mark.dataset.highlightId = highlight.id;
  mark.dataset.hlColor = highlight.highlight_color;
  try {
    range.surroundContents(mark);
  } catch {
    const fragment = range.extractContents();
    mark.appendChild(fragment);
    range.insertNode(mark);
  }
}

function applyHighlights(root: HTMLElement, rows: GlobalHighlight[]) {
  clearMarks(root);
  const text = root.textContent ?? "";
  for (const row of rows) {
    const found = locateAnchor(text, row.text_anchor, row.highlighted_text);
    if (!found) continue;
    const range = rangeFromOffsets(root, found.start, found.end);
    if (!range || range.collapsed) continue;
    wrapRange(range, row);
  }
}

function placeMenu(menu: HTMLElement, x: number, y: number) {
  const pad = 8;
  const width = menu.offsetWidth || 240;
  const height = menu.offsetHeight || 160;
  const left = Math.min(window.innerWidth - width - pad, Math.max(pad, x));
  const top = Math.min(window.innerHeight - height - pad, Math.max(pad, y));
  menu.style.left = left + "px";
  menu.style.top = top + "px";
}

function ensureLogin(): Promise<boolean> {
  if (readHighlightSession()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "hl-login";
    overlay.innerHTML = '<form><b>Entra para guardar favoritos</b><p>Los subrayados se guardan en tu cuenta y aparecen en Mi Semana → Favoritos.</p><input type="email" name="email" placeholder="Correo" autocomplete="username" required /><input type="password" name="password" placeholder="Contraseña" autocomplete="current-password" required /><p class="hl-login-msg" hidden></p><button class="hl-login-go" type="submit">Entrar</button><button class="hl-login-cancel" type="button">Cancelar</button></form>';
    const form = overlay.querySelector("form")!;
    const msg = overlay.querySelector(".hl-login-msg") as HTMLElement;
    const close = (ok: boolean) => { overlay.remove(); resolve(ok); };
    overlay.querySelector(".hl-login-cancel")!.addEventListener("click", () => close(false));
    overlay.addEventListener("click", (event) => { if (event.target === overlay) close(false); });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
      const password = (form.elements.namedItem("password") as HTMLInputElement).value;
      void signInHighlight(email, password).then((error) => {
        if (error) { msg.hidden = false; msg.textContent = error; return; }
        close(true);
      });
    });
    document.body.appendChild(overlay);
    (form.elements.namedItem("email") as HTMLInputElement).focus();
  });
}

function confirmDelete(): boolean {
  return window.confirm("¿Eliminar este favorito? Se quitará del documento original y de Favoritos.");
}

export function attachHighlighter(options: AttachOptions): () => void {
  const root = options.root;
  attached.get(root)?.();
  ensureHighlightCss();
  root.classList.add("hl-root");
  let rows: GlobalHighlight[] = [];
  let menu: HTMLElement | null = null;
  let applying = false;
  let longPress: number | null = null;

  const hideMenu = () => { menu?.remove(); menu = null; };

  async function reload() {
    if (!readHighlightSession()) { rows = []; clearMarks(root); return; }
    const loaded = await listHighlights({ appId: options.appId, documentId: options.documentId });
    rows = loaded.rows;
    applying = true;
    applyHighlights(root, rows);
    applying = false;
    const wanted = new URLSearchParams(location.search).get("highlight") || (location.hash.startsWith("#highlight=") ? decodeURIComponent(location.hash.slice(11)) : null);
    if (wanted) {
      const mark = root.querySelector("[data-highlight-id='" + CSS.escape(wanted) + "']") as HTMLElement | null;
      if (mark) {
        mark.classList.add("hl-flash");
        mark.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => mark.classList.remove("hl-flash"), 1800);
      }
    }
  }

  function showMenu(state: MenuState) {
    hideMenu();
    menu = document.createElement("div");
    menu.className = "hl-menu";
    menu.setAttribute("role", "menu");
    const colors = HIGHLIGHT_COLORS.map((color) => '<button type="button" data-color="' + color + '" aria-label="Subrayar en ' + color + '"></button>').join("");
    menu.innerHTML = '<div class="hl-menu-colors">' + colors + "</div>"
      + '<button type="button" class="hl-action" data-act="comment">' + (state.highlight?.personal_comment ? "Editar comentario" : "Añadir comentario") + "</button>"
      + (state.highlight ? '<button type="button" class="hl-action" data-act="delete">Eliminar subrayado</button>' : "");
    document.body.appendChild(menu);
    placeMenu(menu, state.x, state.y);

    menu.querySelectorAll("[data-color]").forEach((button) => {
      button.addEventListener("click", () => {
        const color = (button as HTMLElement).dataset.color as HighlightColor;
        void (async () => {
          if (!(await ensureLogin())) return;
          if (state.highlight) {
            await updateHighlight(state.highlight.id, { color });
          } else if (state.selection) {
            const text = root.textContent ?? "";
            await createHighlight({
              ...options,
              text: state.selection.text,
              color,
              anchor: buildAnchor(text, state.selection.start, state.selection.end, { page: options.pageNumber ?? undefined, selector: options.documentId }),
            });
          }
          hideMenu();
          window.getSelection()?.removeAllRanges();
          await reload();
        })();
      });
    });

    menu.querySelector("[data-act='comment']")?.addEventListener("click", () => {
      if (!menu) return;
      const existing = menu.querySelector("textarea");
      if (existing) return;
      const area = document.createElement("textarea");
      area.value = state.highlight?.personal_comment ?? "";
      area.placeholder = "Comentario personal";
      const save = document.createElement("button");
      save.type = "button";
      save.className = "hl-action";
      save.textContent = "Guardar comentario";
      menu.append(area, save);
      area.focus();
      save.addEventListener("click", () => {
        void (async () => {
          if (!(await ensureLogin())) return;
          if (state.highlight) {
            await updateHighlight(state.highlight.id, { comment: area.value });
          } else if (state.selection) {
            const text = root.textContent ?? "";
            await createHighlight({
              ...options,
              text: state.selection.text,
              color: "yellow",
              comment: area.value,
              anchor: buildAnchor(text, state.selection.start, state.selection.end, { page: options.pageNumber ?? undefined }),
            });
          }
          hideMenu();
          await reload();
        })();
      });
    });

    menu.querySelector("[data-act='delete']")?.addEventListener("click", () => {
      if (!state.highlight || !confirmDelete()) return;
      void deleteHighlight(state.highlight.id).then(() => { hideMenu(); return reload(); });
    });
  }

  function selectionState(clientX: number, clientY: number): MenuState | null {
    const selection = window.getSelection();
    if (!selection) return null;
    const offsets = selectionOffsets(root, selection);
    if (!offsets) return null;
    return { x: clientX, y: clientY, highlight: null, selection: offsets };
  }

  const onMouseUp = (event: MouseEvent) => {
    if (menu && menu.contains(event.target as Node)) return;
    const mark = closestMark(event.target);
    if (mark && root.contains(mark)) {
      const id = mark.dataset.highlightId;
      const highlight = rows.find((row) => row.id === id) ?? null;
      showMenu({ x: event.clientX, y: event.clientY + 8, highlight, selection: null });
      return;
    }
    window.setTimeout(() => {
      const state = selectionState(event.clientX, event.clientY + 8);
      if (state) showMenu(state);
      else hideMenu();
    }, 0);
  };

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    longPress = window.setTimeout(() => {
      const mark = closestMark(document.elementFromPoint(touch.clientX, touch.clientY));
      if (mark && root.contains(mark)) {
        const highlight = rows.find((row) => row.id === mark.dataset.highlightId) ?? null;
        showMenu({ x: touch.clientX, y: touch.clientY + 8, highlight, selection: null });
      }
    }, 480);
  };
  const clearPress = () => { if (longPress) window.clearTimeout(longPress); longPress = null; };
  const onTouchEnd = (event: TouchEvent) => {
    clearPress();
    const touch = event.changedTouches[0];
    if (!touch) return;
    window.setTimeout(() => {
      const state = selectionState(touch.clientX, touch.clientY + 8);
      if (state) showMenu(state);
    }, 30);
  };

  const onDoc = (event: Event) => {
    if (menu && event.target instanceof Node && menu.contains(event.target)) return;
    if (event.target instanceof Node && root.contains(event.target)) return;
    hideMenu();
  };

  const observer = new MutationObserver(() => {
    if (applying) return;
    if (!rows.length) return;
    if (root.querySelector("mark.hl-mark")) return;
    applying = true;
    applyHighlights(root, rows);
    applying = false;
  });

  root.addEventListener("mouseup", onMouseUp);
  root.addEventListener("touchstart", onTouchStart, { passive: true });
  root.addEventListener("touchend", onTouchEnd);
  root.addEventListener("touchmove", clearPress, { passive: true });
  document.addEventListener("mousedown", onDoc);
  observer.observe(root, { childList: true, subtree: true, characterData: true });
  const off = onHighlightsChanged(() => { void reload(); });
  void reload();

  const detach = () => {
    hideMenu();
    root.removeEventListener("mouseup", onMouseUp);
    root.removeEventListener("touchstart", onTouchStart);
    root.removeEventListener("touchend", onTouchEnd);
    root.removeEventListener("touchmove", clearPress);
    document.removeEventListener("mousedown", onDoc);
    observer.disconnect();
    off();
    clearMarks(root);
    attached.delete(root);
  };
  attached.set(root, detach);
  return detach;
}

export function showMissingDocument(message: string) {
  if (document.querySelector(".hl-missing")) return;
  const box = document.createElement("div");
  box.className = "hl-missing";
  box.setAttribute("role", "status");
  box.textContent = message;
  const host = document.querySelector("main") || document.body;
  host.prepend(box);
}
