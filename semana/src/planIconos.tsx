import type { ReactNode } from "react";
import type { EstadoVisible } from "./planTareasModel";

function svg(children: ReactNode, viewBox = "0 0 24 24") {
  return (
    <svg viewBox={viewBox} aria-hidden="true">
      {children}
    </svg>
  );
}

export function IconoCalendario() {
  return svg(
    <>
      <rect x="3.5" y="5" width="17" height="15.2" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 9.6h17M8 3.4v3.4M16 3.4v3.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>,
  );
}

export function IconoReloj() {
  return svg(
    <>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7.6V12l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  );
}

export function IconoEnlace() {
  return svg(
    <>
      <path d="M14 5.5h4.5V10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18.2 5.8 10.5 13.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M11 6.5H8.2A2.7 2.7 0 0 0 5.5 9.2v6.6A2.7 2.7 0 0 0 8.2 18.5h6.6a2.7 2.7 0 0 0 2.7-2.7V13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>,
  );
}

export function IconoInfo() {
  return svg(
    <>
      <circle cx="12" cy="12" r="10" fill="#2563EB" />
      <path d="M12 10.6v6" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="7.6" r="1.15" fill="#fff" />
    </>,
  );
}

export function IconoRed() {
  return svg(
    <>
      <circle cx="5.2" cy="12" r="2.7" fill="#fff" />
      <circle cx="17.4" cy="6" r="2.7" fill="#fff" />
      <circle cx="17.4" cy="18" r="2.7" fill="#fff" />
      <path d="M7.6 11 14.8 7.2M7.6 13l7.2 3.8" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
    </>,
  );
}

export function IconoEstado(props: { estado: EstadoVisible }) {
  if (props.estado === "completada") {
    return svg(<path d="M5 12.4 9.2 16.8 19 7.2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />);
  }
  if (props.estado === "en_curso") {
    return svg(
      <>
        <path d="M19.2 12a7.2 7.2 0 0 1-12.2 5.1" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M4.8 12a7.2 7.2 0 0 1 12.2-5.1" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M15.2 4.2v3.6h3.5M8.8 19.8v-3.6H5.3" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </>,
    );
  }
  if (props.estado === "pendiente") {
    return svg(<path fill="#fff" d="M7 3.2h10v2c0 2.1-1.5 3.4-3 4.6L12 11.2l-2-1.4C8.5 8.6 7 7.3 7 5.2v-2zm0 17.6h10v-2c0-2.1-1.5-3.4-3-4.6L12 12.8l-2 1.4c-1.5 1.2-3 2.5-3 4.6v2z" />);
  }
  if (props.estado === "fuera_de_plazo") {
    return svg(
      <>
        <path d="M12 4.2 3.6 19.2h16.8L12 4.2z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 9.6v4.3" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="12" cy="16.5" r="1.05" fill="#fff" />
      </>,
    );
  }
  return svg(<circle cx="12" cy="12" r="6.4" fill="none" stroke="#fff" strokeWidth="2.3" />);
}

function IconoLibro() {
  return svg(
    <>
      <path fill="#1D4ED8" d="M3.2 6.1C5.6 4.8 8.2 4.7 12 6v12.2c-3.6-1.1-6.2-1.1-8.8-.3V6.1z" />
      <path fill="#60A5FA" d="M20.8 6.1C18.4 4.8 15.8 4.7 12 6v12.2c3.6-1.1 6.2-1.1 8.8-.3V6.1z" />
      <path d="M12 6.2v11.8" stroke="#1E3A8A" strokeWidth="1" />
    </>,
  );
}

function IconoGuantes() {
  return svg(
    <>
      <path fill="#DC2626" d="M2.6 10.2c.3-2.4 2.1-3.8 4.1-3.4.8.2 1.3.6 1.7 1.2.4-.7 1-1.1 1.8-1 .1 0 .2 0 .3.1.2-1.6 1.6-2.8 3.2-2.6 1.5.2 2.6 1.5 2.5 3l-.2 2.3H3.4l-.8.4z" />
      <path fill="#B91C1C" d="M3.2 12.4h11.4v1.8c0 1.5-1.2 2.7-2.7 2.8l-5.6.3c-1.6.1-3-1.1-2.9-2.7l-.2-2.2z" />
      <path fill="#EF4444" d="M14.2 8.8c.5-1.8 2.2-2.9 3.9-2.5 1.5.3 2.5 1.7 2.3 3.2l-.6 3.1h-5.8l.2-3.8z" />
      <path fill="#FECACA" d="M4.6 13.2h8.2v.9H4.6zM15 10.2h4.4v.8H15z" />
    </>,
  );
}

function IconoMartinez() {
  return svg(
    <>
      <circle cx="12" cy="12" r="11" fill="#FFF7ED" />
      <path fill="#9A3412" d="M6.6 12.2C6.8 8.4 8.8 6 12 6s5.2 2.4 5.4 6.2c-.5.2-1.1 0-1.3-.5-.7-2-2-3.1-4.1-3.1s-3.4 1.1-4.1 3.1c-.2.5-.8.7-1.3.5z" />
      <circle cx="12" cy="11.4" r="2.7" fill="#FDBA74" />
      <path fill="#7C2D12" d="M8.4 16.4c.7-1.7 2-2.6 3.6-2.6s2.9.9 3.6 2.6c.3.6-.2 1.3-.9 1.3H9.3c-.7 0-1.2-.7-.9-1.3z" />
      <path fill="#1D4ED8" d="M6.4 18.4h11.2c.2 1.8-1.6 3.1-5.6 3.1s-5.8-1.3-5.6-3.1z" />
    </>,
  );
}

function IconoGrafica() {
  return svg(
    <>
      <path d="M4 16.5 9 11l3.1 2.4 6.4-7.2" fill="none" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.2 6.2H19v4.6" fill="none" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  );
}

function IconoBandera() {
  return (
    <svg viewBox="0 0 60 36" aria-hidden="true">
      <rect width="60" height="36" fill="#012169" />
      <path d="M0 0l60 36M60 0L0 36" stroke="#fff" strokeWidth="10" />
      <path d="M0 0l60 36M60 0L0 36" stroke="#C8102E" strokeWidth="6" />
      <path d="M30 0v36M0 18h60" stroke="#fff" strokeWidth="14" />
      <path d="M30 0v36M0 18h60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  );
}

function IconoChef() {
  return svg(
    <>
      <path fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.4" strokeLinejoin="round" d="M6.8 10.4c-1.5-.2-2.5-1.6-2.3-3 .2-1.3 1.3-2.2 2.6-2.2.3 0 .6 0 .8.1A3.5 3.5 0 0 1 12 2.6a3.5 3.5 0 0 1 4.1 2.7c.2-.1.5-.1.8-.1 1.3 0 2.4.9 2.6 2.2.2 1.4-.8 2.8-2.3 3H6.8z" />
      <path fill="#fff" stroke="#1E293B" strokeWidth="1.4" d="M8 10.5h8v7.1c0 .8-.6 1.4-1.4 1.4H9.4c-.8 0-1.4-.6-1.4-1.4v-7.1z" />
      <path d="M8 14.4h8" stroke="#1E293B" strokeWidth="1.2" />
    </>,
  );
}

export function IconoAsistente(props: { id: string }) {
  const bandera = props.id === "profesor_ingles";
  let icono = svg(<circle cx="12" cy="9" r="3.2" fill="#64748B" />);
  if (props.id === "don_ateneo") icono = <IconoLibro />;
  else if (props.id === "rocky") icono = <IconoGuantes />;
  else if (props.id === "martinez") icono = <IconoMartinez />;
  else if (props.id === "warren") icono = <IconoGrafica />;
  else if (props.id === "profesor_ingles") icono = <IconoBandera />;
  else if (props.id === "chef") icono = <IconoChef />;
  return <span className={bandera ? "plan-ico plan-ico-bandera" : "plan-ico"}>{icono}</span>;
}
