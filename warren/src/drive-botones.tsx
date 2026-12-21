// Botones azules al final de la fila de la ficha de empresa.
// Enlaces DIRECTOS al archivo de Drive de cada empresa
// (https://drive.google.com/file/d/ID/view), nunca a la carpeta.
// Si un ticker no tiene archivo, el boton queda deshabilitado
// con la marca "Pendiente".

const archivo = (id: string) => `https://drive.google.com/file/d/${id}/view`;

export const DRIVE_POR_TICKER: Record<
  string,
  { informe?: string; plantilla?: string }
> = {
  CSU: {
    informe: archivo("1LCSXZZ4pEQ2i9S1PlgkW_DDIJWTZ-95e"),
    plantilla: archivo("1zddXupnX_pQv00ZTXkFb5j89wgdho85s"),
  },
  META: {
    informe: archivo("1UZttlSmMRaCwa-kwVJbLY0O45302__v6"),
    plantilla: archivo("1zAQ9QuFhxx5x_i_5DODwfqJ_OqFIucMj"),
  },
  JD: {
    informe: archivo("14LxGcoQ1hQoCTfr-i8W5Y1Ka3A8D2H4N"),
    plantilla: archivo("1W9Kd5QFZsWw8xnTx7ZEBZ2ucmDvhOLVb"),
  },
  GOOGL: {
    informe: archivo("14gBVRQsEA_k4BABW_hYmDC4o0AmwD1H0"),
    plantilla: archivo("1ifFTyWzyJeuJBxSPc_Q0U8wPPoXPHDju"),
  },
  MSFT: {
    informe: archivo("18KD3CT8lS_mZ9FZF10l0pEfm3gQIrHfm"),
    plantilla: archivo("1inHB6jEATMgoz1-6rri24z35r7XShtmD"),
  },
  ZEG: {
    informe: archivo("1p3pAfv4lyvou8tljfbuBmlUofB7YqE-X"),
    plantilla: archivo("1bu9QMkKEDzJwnxKmoNAnJL0mEteMiOho"),
  },
  BKNG: {
    informe: archivo("1kW0OgZYbY1NH5IavNBcspMRa0KHbvoM6"),
    plantilla: archivo("1mYAOjatgZbRjgynhX7PloAeJbazpLpOD"),
  },
  NVDA: {
    informe: archivo("1Srvkjd3EKJ_HY5krWKtvg6TrjPo228dJ"),
    plantilla: archivo("1l1gAzaXWPOIdSTSLCvZR15ivxbZXcwGv"),
  },
};

const ALIAS: Record<string, string> = {
  "CSU.TO": "CSU",
  ZEGONA: "ZEG",
  GOOG: "GOOGL",
  GOOGLE: "GOOGL",
  META_PLATFORMS: "META",
};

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
  minHeight: 52,
  flex: "1 1 140px",
  boxSizing: "border-box",
  padding: "8px 14px",
  borderRadius: 999,
  border: "1px solid #479aff",
  background: "#479aff",
  color: "#0d1933",
  fontWeight: 700,
  textDecoration: "none",
} as const;

function BotonDrive(props: { href?: string; label: string }) {
  if (!props.href) {
    return (
      <button
        type="button"
        disabled
        style={{ ...estiloAzul, opacity: 0.45, cursor: "default" }}
      >
        <Muneco /> {props.label} <span className="stamp">Pendiente</span>
      </button>
    );
  }
  return (
    <a href={props.href} target="_blank" rel="noreferrer" style={estiloAzul}>
      <Muneco /> {props.label}
    </a>
  );
}

export function BotonesDrive(props: { ticker: string }) {
  const bruto = props.ticker.trim().toUpperCase();
  const clave = ALIAS[bruto] ?? bruto;
  const enlaces = DRIVE_POR_TICKER[clave] ?? {};
  return (
    <>
      <BotonDrive href={enlaces.informe} label="Análisis" />
      <BotonDrive href={enlaces.plantilla} label="Plantilla" />
    </>
  );
}
