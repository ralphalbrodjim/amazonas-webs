// Botones azules de Drive al final de la ficha de empresa.
// Analisis: informe por empresa en muse/informes
//   (patron "YYYY-MM-DD - Informe - Empresa.pdf").
// Plantilla: un solo boton que abre el Excel de la empresa en
//   muse/plantillas (patron "TICKER - Valoracion TIKR.xlsx").
// Si un ticker no esta en el mapa, se enlaza a la carpeta.

export const DRIVE_INFORMES =
  "https://drive.google.com/drive/folders/1x1f30D_Vg6hYsw6Rrb76bcsa-wOQl8KN";
export const DRIVE_PLANTILLAS =
  "https://drive.google.com/drive/folders/1Y_PS-8VkaBZrYcqkX6oQnskCzcqSvFrD";

// Mapa configurable ticker -> URL de Drive del archivo concreto.
// Anadir aqui las URL conocidas, p. ej.:
//   MSFT: { informe: "https://drive.google.com/file/d/.../view",
//           plantilla: "https://drive.google.com/file/d/.../view" },
export const DRIVE_POR_TICKER: Record<
  string,
  { informe?: string; plantilla?: string }
> = {};

function Muneco() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="10" r="7" fill="#f3e2c7" stroke="#d9b98a" />
      <circle cx="9.4" cy="9.4" r="1.05" fill="#1c1c1c" />
      <circle cx="14.6" cy="9.4" r="1.05" fill="#1c1c1c" />
      <circle cx="7.8" cy="12" r="1.5" fill="#f4a7b9" opacity="0.85" />
      <circle cx="16.2" cy="12" r="1.5" fill="#f4a7b9" opacity="0.85" />
      <path d="M10 12.6c.7.6 3.3.6 4 0" fill="none" stroke="#8a5a3b" strokeWidth="1" strokeLinecap="round" />
      <circle cx="12" cy="20" r="3" fill="#bfe3ff" stroke="#479aff" />
      <circle cx="10.9" cy="19" r="0.8" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

const estiloAzul = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  minHeight: 44,
  padding: "8px 14px",
  borderRadius: 999,
  border: "1px solid #479aff",
  background: "#479aff",
  color: "#0d1933",
  fontWeight: 700,
  textDecoration: "none",
} as const;

export function BotonesDrive(props: { ticker: string }) {
  const clave = props.ticker.trim().toUpperCase();
  const enlaces = DRIVE_POR_TICKER[clave] ?? {};
  return (
    <div className="ficha-acciones" style={{ marginTop: 12 }}>
      <a href={enlaces.informe ?? DRIVE_INFORMES} target="_blank" rel="noreferrer" style={estiloAzul}>
        <Muneco /> Análisis
      </a>
      <a href={enlaces.plantilla ?? DRIVE_PLANTILLAS} target="_blank" rel="noreferrer" style={estiloAzul}>
        <Muneco /> Plantilla
      </a>
    </div>
  );
}
