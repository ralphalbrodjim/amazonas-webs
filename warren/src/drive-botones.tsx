import type { CSSProperties } from "react";

function Muneco() {
  return (
    <svg className="ficha-muse" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <ellipse cx="16" cy="13" rx="10" ry="9.2" fill="#f3e2c7" />
      <ellipse cx="16" cy="13.4" rx="7.2" ry="6.6" fill="#f7ead4" />
      <circle className="ficha-muse-ojo" cx="12.4" cy="12.6" r="1.25" fill="#1c1c1c" />
      <circle className="ficha-muse-ojo" cx="19.6" cy="12.6" r="1.25" fill="#1c1c1c" />
      <ellipse cx="10.2" cy="15.6" rx="1.7" ry="1.15" fill="#f4a7b9" />
      <ellipse cx="21.8" cy="15.6" rx="1.7" ry="1.15" fill="#f4a7b9" />
      <ellipse cx="11.2" cy="22.4" rx="2.1" ry="1.5" fill="#f3e2c7" />
      <ellipse cx="20.8" cy="22.4" rx="2.1" ry="1.5" fill="#f3e2c7" />
      <circle className="ficha-muse-bola" cx="16" cy="24.2" r="4.1" fill="#bfe3ff" stroke="#479aff" strokeWidth="1" />
      <circle className="ficha-muse-brillo" cx="14.6" cy="22.8" r="1" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

const base: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 2,
  minWidth: 0,
  width: "100%",
  minHeight: 72,
  boxSizing: "border-box",
  padding: "6px 4px",
  color: "#0d1933",
  fontWeight: 800,
  textDecoration: "none",
  textAlign: "center",
  lineHeight: 1.1,
};

export function BotonDrive(props: { href: string | null; label: string; sesion: boolean; onEmpty?: () => void }) {
  if (!props.sesion) return null;
  if (!props.href) {
    return (
      <button type="button" className="ficha-btn ficha-btn-muse vacio" style={base} onClick={props.onEmpty}>
        <Muneco />
        <span>{props.label}</span>
      </button>
    );
  }
  return (
    <a className="ficha-btn ficha-btn-muse" href={props.href} target="_blank" rel="noopener noreferrer" style={base}>
      <Muneco />
      <span>{props.label}</span>
    </a>
  );
}
