const CSS = `
.amz-menu{position:sticky;top:0;z-index:9999;display:flex;align-items:center;gap:6px;padding:8px 10px;background:linear-gradient(180deg,rgba(11,19,34,.97),rgba(11,19,34,.92));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid rgba(56,189,248,.4);box-shadow:0 12px 32px rgba(0,0,0,.4);font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.amz-logo{display:flex;align-items:center;gap:7px;text-decoration:none;flex:0 0 auto;padding:2px 2px}
.amz-a{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:linear-gradient(160deg,#38BDF8,#0B6FD6);color:#fff;font-weight:900;font-size:20px;line-height:1;box-shadow:0 6px 18px rgba(27,140,255,.55);transform:scaleY(1.08)}
.amz-word{color:#1B8CFF;font-weight:900;font-size:14px;letter-spacing:.16em;text-transform:uppercase;text-shadow:0 0 16px rgba(27,140,255,.55)}
.amz-links{display:flex;gap:6px;flex:1;min-width:0}
.amz-link{flex:1 1 0;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;text-decoration:none;color:#BFE1FF;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:9px 4px;font-size:12.5px;font-weight:800;line-height:1;transition:transform .15s ease,background .15s ease}
.amz-link:active{transform:scale(.96)}
.amz-link.on{background:linear-gradient(180deg,#38BDF8,#0B6FD6);color:#fff;border-color:rgba(255,255,255,.45);box-shadow:0 8px 22px rgba(27,140,255,.6)}
@media(max-width:640px){.amz-word{display:none}}
@media(hover:hover){.amz-link:hover{background:rgba(56,189,248,.22);color:#fff;transform:translateY(-1px)}.amz-link.on:hover{background:linear-gradient(180deg,#38BDF8,#0B6FD6)}}
`;

const PAGINAS = [
  { id: "warren", href: "../warren/", icono: "📈", label: "Warren" },
  { id: "chef", href: "../chef/", icono: "🍲", label: "Chef" },
  { id: "semana", href: "../semana/", icono: "📅", label: "Semana" },
  { id: "ingles", href: "../ingles/", icono: "🇬🇧", label: "Inglés" },
] as const;

export type PaginaAmazonas = (typeof PAGINAS)[number]["id"];

function apuntar(id: string) {
  try {
    const v = JSON.parse(window.localStorage.getItem("amazonas-ultimas-vistas-v1") || "[]");
    const prev = Array.isArray(v) ? v.filter((x: unknown) => typeof x === "string" && x !== id) : [];
    window.localStorage.setItem("amazonas-ultimas-vistas-v1", JSON.stringify([id, ...prev].slice(0, 4)));
  } catch { /* sin almacenamiento */ }
}

export function MenuAmazonas(props: { actual: PaginaAmazonas }) {
  return (
    <nav className="amz-menu" aria-label="Menú principal de Amazonas">
      <style>{CSS}</style>
      <a className="amz-logo" href="../" aria-label="Amazonas, página principal" title="Amazonas">
        <span className="amz-a" aria-hidden="true">A</span>
        <span className="amz-word">Amazonas</span>
      </a>
      <span className="amz-links">
        {PAGINAS.map((p) => (
          <a
            key={p.id}
            className={"amz-link" + (p.id === props.actual ? " on" : "")}
            href={p.href}
            aria-current={p.id === props.actual ? "page" : undefined}
            onClick={() => apuntar(p.id)}
          >
            <span aria-hidden="true">{p.icono}</span>
            {p.label}
          </a>
        ))}
      </span>
    </nav>
  );
}
