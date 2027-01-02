import { useEffect, useMemo, useState } from "react";
import { deleteHighlight, formatHighlightDate, highlightOpenUrl, listHighlights, matchesHighlightQuery, updateHighlight } from "../../shared/highlights/api";
import { onHighlightSession, readHighlightSession, signInHighlight } from "../../shared/highlights/session";
import { badgeFor, HIGHLIGHT_COLORS, type GlobalHighlight, type HighlightColor } from "../../shared/highlights/types";
import { MenuAmazonas } from "../../shared/MenuAmazonas";

const PAGE = 40;

function SearchIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c5d4ea" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
}
function CalendarIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3.5V6.5M16 3.5V6.5" /></svg>;
}
function CommentIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 6.5h14v9H9l-4 3z" /></svg>;
}
function OpenIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M14 5h5v5" /><path d="M10 14L19 5" /><path d="M19 13v6H5V5h6" /></svg>;
}
function StarIcon() {
  return <svg width="28" height="28" viewBox="0 0 24 24" fill="#1a1a1a" aria-hidden="true"><path d="M12 3.6l2.4 4.86 5.36.78-3.88 3.78.92 5.34L12 15.84 7.2 18.36l.92-5.34L4.24 9.24l5.36-.78z" /></svg>;
}

export function Favoritos() {
  const [session, setSession] = useState(readHighlightSession);
  const [rows, setRows] = useState<GlobalHighlight[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [edit, setEdit] = useState<GlobalHighlight | null>(null);
  const [colorFor, setColorFor] = useState<GlobalHighlight | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginMsg, setLoginMsg] = useState("");

  async function pull() {
    if (!readHighlightSession()) { setRows([]); return; }
    const loaded = await listHighlights({ limit: 500 });
    setError(loaded.error ?? "");
    setRows(loaded.rows);
  }

  useEffect(() => onHighlightSession(setSession), []);
  useEffect(() => { void pull(); }, [session]);
  useEffect(() => {
    const onChange = () => { void pull(); };
    window.addEventListener("global-highlights-changed", onChange);
    return () => window.removeEventListener("global-highlights-changed", onChange);
  }, []);

  const filtered = useMemo(() => rows.filter((row) => matchesHighlightQuery(row, query)), [rows, query]);
  const visible = filtered.slice(0, limit);

  async function saveComment(row: GlobalHighlight, value: string) {
    const result = await updateHighlight(row.id, { comment: value });
    if (result.error) setError(result.error);
    else await pull();
    setEdit(null);
  }

  async function changeColor(row: GlobalHighlight, color: HighlightColor) {
    const result = await updateHighlight(row.id, { color });
    if (result.error) setError(result.error);
    else await pull();
    setColorFor(null);
  }

  async function remove(row: GlobalHighlight) {
    if (!window.confirm("¿Eliminar este favorito? Se quitará de Favoritos y del documento original.")) return;
    const errorText = await deleteHighlight(row.id);
    if (errorText) setError(errorText);
    else await pull();
    setMenuId(null);
  }

  return (
    <div className="fav-page">
      <MenuAmazonas actual="semana" />
      <header className="fav-head">
        <div className="fav-icon"><StarIcon /></div>
        <div>
          <h1>Favoritos</h1>
          <p>Textos destacados de todas mis aplicaciones.</p>
        </div>
        <a className="fav-back" href="./">Mi Semana</a>
      </header>

      <label className="fav-search">
        <SearchIcon />
        <input value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE); }} placeholder="Buscar en favoritos..." aria-label="Buscar en favoritos" />
      </label>
      {!session ? (
        <section className="fav-login">
          <p>Entra con la misma cuenta de Warren y Mi Semana para ver tus favoritos.</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            void signInHighlight(email, password).then((message) => {
              setLoginMsg(message ?? "");
              if (!message) setSession(readHighlightSession());
            });
          }}>
            <input type="email" aria-label="Correo" placeholder="Correo" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <input type="password" aria-label="Contraseña" placeholder="Contraseña" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="submit">Entrar</button>
            {loginMsg ? <p>{loginMsg}</p> : null}
          </form>
        </section>
      ) : (
        <>
          {error ? <p className="fav-empty">{error}</p> : null}
          {visible.length === 0 ? <p className="fav-empty">{query ? "Ningún favorito coincide con la búsqueda." : "Todavía no hay textos destacados."}</p> : (
            <div className="fav-list">
              {visible.map((row) => {
                const badge = badgeFor(row.app_id, row.app_name);
                return (
                  <article key={row.id} className="fav-row">
                    <button type="button" className="fav-star" aria-label="Menú del favorito" onClick={() => setMenuId(menuId === row.id ? null : row.id)}>★</button>
                    <div className="fav-main">
                      <div className={"fav-pill " + row.highlight_color}>{row.highlighted_text}</div>
                      <div className="fav-meta">
                        <span className="fav-app">
                          <span className="fav-badge" style={{ background: badge.bg, color: badge.fg }}>{badge.mark}</span>
                          <b>{row.app_name}</b>
                          <small>{row.document_name}</small>
                        </span>
                        <span className="fav-date"><CalendarIcon /><span>{formatHighlightDate(row.created_at)}</span></span>
                        <span className="fav-comment">
                          <CommentIcon />
                          <button type="button" onClick={() => { setEdit(row); setCommentDraft(row.personal_comment ?? ""); }}>
                            {row.personal_comment || "Añadir comentario"}
                          </button>
                        </span>
                      </div>
                    </div>
                    <div className="fav-actions">
                      <a className="fav-open" href={highlightOpenUrl(row)} aria-label="Abrir documento original"><OpenIcon /></a>
                      {menuId === row.id ? (
                        <div className="fav-menu" role="menu">
                          <button type="button" onClick={() => { setEdit(row); setCommentDraft(row.personal_comment ?? ""); setMenuId(null); }}>Editar comentario</button>
                          <button type="button" onClick={() => { setColorFor(row); setMenuId(null); }}>Cambiar color</button>
                          <button type="button" onClick={() => { void navigator.clipboard.writeText(row.highlighted_text); setMenuId(null); }}>Copiar texto</button>
                          <button type="button" onClick={() => { location.href = highlightOpenUrl(row); }}>Abrir documento original</button>
                          <button type="button" onClick={() => void remove(row)}>Eliminar favorito</button>
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {filtered.length > visible.length ? <p className="fav-more"><button type="button" onClick={() => setLimit((n) => n + PAGE)}>Cargar más</button></p> : null}
        </>
      )}

      {edit ? (
        <div className="fav-dialog" role="dialog" aria-label="Editar comentario">
          <div>
            <b>Comentario personal</b>
            <textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} />
            <button type="button" onClick={() => void saveComment(edit, commentDraft)}>Guardar</button>
            {" "}
            <button type="button" onClick={() => void saveComment(edit, "")}>Borrar comentario</button>
            {" "}
            <button type="button" onClick={() => setEdit(null)}>Cancelar</button>
          </div>
        </div>
      ) : null}

      {colorFor ? (
        <div className="fav-dialog" role="dialog" aria-label="Cambiar color">
          <div>
            <b>Cambiar color</b>
            <div className="fav-colors">
              {HIGHLIGHT_COLORS.map((color) => (
                <button key={color} type="button" aria-label={color} style={{ background: color === "yellow" ? "#ffe58a" : color === "green" ? "#b7f0c8" : color === "blue" ? "#b9ddff" : "#ffc6dc" }} onClick={() => void changeColor(colorFor, color)} />
              ))}
            </div>
            <button type="button" onClick={() => setColorFor(null)}>Cancelar</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
