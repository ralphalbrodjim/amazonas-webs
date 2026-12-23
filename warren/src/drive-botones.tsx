import type { CSSProperties } from "react";

function Muneco() {
  return (
    <svg className="ficha-muse" width="34" height="34" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="15.6" r="14.6" fill="#ffffff" stroke="#0d1933" strokeWidth="1.8" />
      <ellipse cx="16" cy="12.6" rx="10.4" ry="9.4" fill="#e8b87d" stroke="#0d1933" strokeWidth="1.4" />
      <ellipse cx="16" cy="13.1" rx="7.6" ry="6.9" fill="#ffe3b3" />
      <circle className="ficha-muse-ojo" cx="12.3" cy="12.4" r="1.7" fill="#0d1933" />
      <circle className="ficha-muse-ojo" cx="19.7" cy="12.4" r="1.7" fill="#0d1933" />
      <circle cx="12.9" cy="11.8" r="0.55" fill="#ffffff" />
      <circle cx="20.3" cy="11.8" r="0.55" fill="#ffffff" />
      <ellipse cx="9.9" cy="15.8" rx="2" ry="1.35" fill="#f2708a" />
      <ellipse cx="22.1" cy="15.8" rx="2" ry="1.35" fill="#f2708a" />
      <path d="M13.4 16.2 Q16 18.4 18.6 16.2" fill="none" stroke="#0d1933" strokeWidth="1.3" strokeLinecap="round" />
      <ellipse cx="10.8" cy="22.6" rx="2.4" ry="1.7" fill="#e8b87d" stroke="#0d1933" strokeWidth="1.1" />
      <ellipse cx="21.2" cy="22.6" rx="2.4" ry="1.7" fill="#e8b87d" stroke="#0d1933" strokeWidth="1.1" />
      <circle className="ficha-muse-bola" cx="16" cy="24.4" r="4.6" fill="#2563eb" stroke="#0d1933" strokeWidth="1.4" />
      <circle className="ficha-muse-brillo" cx="14.4" cy="22.8" r="1.25" fill="#ffffff" opacity="0.95" />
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
