import type { CSSProperties } from "react";
import { polvoronAvatar } from "./polvoronAvatar";

function Muneco() {
  return <img className="ficha-muse" src={polvoronAvatar} alt="" aria-hidden="true" />;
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
