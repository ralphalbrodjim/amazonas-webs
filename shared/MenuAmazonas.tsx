const CSS = `
.amz-menu{position:sticky;top:0;z-index:9999;display:flex;align-items:center;gap:6px;padding:8px 10px;background:linear-gradient(180deg,rgba(11,19,34,.97),rgba(11,19,34,.92));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid rgba(56,189,248,.4);box-shadow:0 12px 32px rgba(0,0,0,.4);font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.amz-logo{display:flex;align-items:center;gap:7px;text-decoration:none;flex:0 0 auto;padding:2px 2px}
.amz-a{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:linear-gradient(160deg,#38BDF8,#0B6FD6);color:#fff;font-weight:900;font-size:20px;line-height:1;box-shadow:0 6px 18px rgba(27,140,255,.55);transform:scaleY(1.08)}
.amz-word{color:#1B8CFF;font-weight:900;font-size:14px;letter-spacing:.16em;text-transform:uppercase;text-shadow:0 0 16px rgba(27,140,255,.55)}
`;

const PAGINAS = ["warren", "chef", "semana", "ingles"] as const;

export type PaginaAmazonas = (typeof PAGINAS)[number];

export function MenuAmazonas(props: { actual: PaginaAmazonas }) {
  const logo = (
    <>
      <span className="amz-a" aria-hidden="true">A</span>
      <span className="amz-word">Amazonas</span>
    </>
  );
  // Solo El Chef la tiene más gente: ahí el logo no lleva al menú principal.
  if (props.actual === "chef") {
    return (
      <div className="amz-menu" aria-label="Amazonas">
        <style>{CSS}</style>
        <span className="amz-logo" aria-label="Amazonas">{logo}</span>
      </div>
    );
  }
  return (
    <nav className="amz-menu" aria-label="Menú principal de Amazonas">
      <style>{CSS}</style>
      <a className="amz-logo" href="../" aria-label="Amazonas, página principal" title="Amazonas">
        {logo}
      </a>
    </nav>
  );
}
