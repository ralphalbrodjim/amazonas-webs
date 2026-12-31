import { useMemo, useState, type ReactNode } from "react";
import { perActual, perForward } from "./detalle-model";
import { notaSobre100 } from "./ficha-model";
import { fmt, fmtCompact, pct2, precioObjetivo } from "./format";
import { multiplosDe } from "./multiplo";
import { radarDeListado } from "./listado-metricas";
import { cifrasDeListado, type CifrasListado, type ListadoFuente } from "./listado-metricas";
import { polvoronAvatar } from "./polvoronAvatar";
import { logoEmpresa, PUNTOS_POLVORON } from "./podium";
import type { Bundle, RadarItem } from "./types";

/**
 * Clasificación: elige empresas en el desplegable y compara de un vistazo
 * las 4 versiones (Warren, TIKR, Mixto y Muse) en columnas. Mixto sigue
 * siendo media de Warren y TIKR; Muse sale solo de los informes de Polvorón.
 * Dato que una versión no tiene (puntos/estrellas de TIKR y Mixto) sale
 * con —, no se inventa. PER actual Muse = precio hoy / BPA actual de su
 * plantilla. Objetivo 1a en las 4 versiones (Muse interpolado a 1 año
 * desde su base dic-2029). CAGR >30 % dorado y PER <15x verde.
 * Afinado 2026-12-31:
 * nombre y cabecera más pequeños, todo más fino y ningún número cortado.
 *
 * Rediseño 2026-12-31 (Alberto: «es horrible» por dentro): la pantalla se
 * había quedado sin estilos al subirse los botones de arriba. Ahora lleva
 * sus estilos dentro de este archivo, con clases propias, para que ningún
 * otro cambio de la hoja común la deje otra vez sin vestir. Solo lo pedido:
 * puntos/estrellas, PER forward, CAGR 1a, CAGR 3a, objetivo 3a y precio.
 */

const VERSIONES: { id: ListadoFuente; label: string }[] = [
  { id: "warren", label: "Warren" },
  { id: "tikr", label: "TIKR" },
  { id: "mixto", label: "Mixto" },
  { id: "muse", label: "Muse" },
];

const CLAVE = "warren.clasificacion.empresas";
const CLAVE_FCF_BPA = "warren.clasificacion.fcfBpa";

/**
 * PER de Polvorón por empresa: el usado en el escenario base de su informe
 * (tabla final «precio según el PER usado», dic-2026; CSU: su PER forward
 * ajustado, porque su informe no publica PER de salida base; Zegona va por
 * EV/EBITDAaL). Sin dato en el informe, no se inventa.
 */
const PER_MUSE: Record<string, string> = {
  META: "PER 20,0x", JD: "PER 7,5x", CSU: "PER 16,5x", GOOGL: "PER 24,7x",
  MSFT: "PER 26,0x", NVDA: "PER 14,6x", ORCL: "PER 14,5x", BKNG: "PER 20,0x",
  ZEG: "EV/EBITDAaL 6,4x", AMZN: "PER 29,3x", INTU: "PER 22,0x", AVGO: "PER 19,6x",
  ASML: "PER 29,2x", UBER: "PER 19,2x", NKE: "PER 21,6x", ACN: "PER 20,1x",
  UNH: "PER 17,5x", CRM: "PER 22,9x", ADBE: "PER 13,4x", WKL: "PER 21,5x",
  LULU: "PER 16,3x", MC: "PER 20,8x", CMG: "PER 26,9x", "NOVO.B": "PER 20,3x",
  DUOL: "PER 36,1x", SPGI: "PER 28,6x", RACE: "PER 35,8x", IDR: "PER 21,3x",
  CPRT: "PER 23,8x", MAP: "PER 11,6x",
};

function perMuse(ticker: string): string | null {
  const key = ticker.trim().toUpperCase();
  return PER_MUSE[key] ?? PER_MUSE[key === "GOOG" ? "GOOGL" : key === "MAPFRE" ? "MAP" : key] ?? null;
}

/**
 * BPA actual de Polvorón por empresa: columna K (LTM/último año) de su
 * plantilla de valoración, en la divisa del precio. JD va convertido de
 * RMB/ADS a USD/ADS al cambio de su plantilla (6,7038). PER actual Muse =
 * precio hoy / este BPA. Sin BPA con sentido: CRWD (BPA GAAP negativo, va
 * por P/FCF reportado) y ZEG (BPA trailing negativo, va por EV/EBITDAaL).
 */
const BPA_ACTUAL_MUSE: Record<string, number> = {
  META: 29.79, JD: 0.4132, CSU: 59.56, GOOGL: 8.97, MSFT: 16.54,
  NVDA: 9.33, ORCL: 6.71, BKNG: 8.77, AMZN: 8.22, INTU: 15.08,
  AVGO: 9.31, ASML: 41.04, UBER: 2.65, NKE: 2.1, ACN: 13.54,
  UNH: 19.39, CRM: 6.16, ADBE: 18.28, WKL: 5.66, LULU: 11.86,
  MC: 21.37, CMG: 1.07, "NOVO.B": 23.39, DUOL: 2.9, SPGI: 15.24,
  RACE: 9.56, IDR: 2.84, CPRT: 1.49, MAP: 0.3815,
};

/** FCF (M divisa) y BPA años 1-3 de la plantilla de Polvorón. */
const FCF_BPA_MUSE: Record<string, { fcf: (number|null)[]; bpa: (number|null)[] }> = {
  "ACN": { fcf: [9041, 9402, 9918], bpa: [14.44, 15.49, 16.73] },
  "ADBE": { fcf: [8539, 9579, 10456], bpa: [21.62, 24.84, 29.08] },
  "AMZN": { fcf: [130329, 162777, 185818], bpa: [10.17, 12.37, 14.39] },
  "ASML": { fcf: [17146, 19799, 21857], bpa: [48.20, 54.46, 61.03] },
  "AVGO": { fcf: [77747, 126677, 159748], bpa: [16.70, 25.49, 31.45] },
  "BKNG": { fcf: [8489, 9317, 10366], bpa: [10.22, 11.99, 14.07] },
  "CMG": { fcf: [1708, 1924, 2158], bpa: [1.34, 1.57, 1.82] },
  "CPRT": { fcf: [1390, 1548, 1702], bpa: [1.57, 1.79, 2.02] },
  "CRM": { fcf: [11049, 12811, 14086], bpa: [9.11, 11.04, 13.28] },
  "CRWD": { fcf: [794, 1194, 1472], bpa: [0.15, 0.32, 0.49] },
  "CSU": { fcf: [3636, 4033, 4373], bpa: [76.38, 87.06, 97.88] },
  "DUOL": { fcf: [219, 261, 313], bpa: [3.46, 4.37, 5.45] },
  "GOOGL": { fcf: [159128, 205148, 238211], bpa: [13.84, 17.27, 19.54] },
  "IDR": { fcf: [910, 717, 793], bpa: [3.43, 4.06, 4.78] },
  "INTU": { fcf: [6029, 6676, 7517], bpa: [20.39, 23.42, 27.05] },
  "JD": { fcf: [14930, 17970, 21376], bpa: [8.48, 12.21, 15.43] },
  "LULU": { fcf: [1125, 1212, 1221], bpa: [9.33, 10.30, 11.78] },
  "MAP": { fcf: [1363, 1189, 1265], bpa: [0.363, 0.401, 0.429] },
  "MC": { fcf: [14464, 15812, 17073], bpa: [23.35, 26.30, 29.66] },
  "META": { fcf: [88569, 112022, 133678], bpa: [35.51, 42.91, 50.48] },
  "MSFT": { fcf: [150103, 174237, 199051], bpa: [19.77, 22.94, 26.53] },
  "NKE": { fcf: [2740, 2189, 2450], bpa: [1.19, 1.10, 1.67] },
  "NOVO.B": { fcf: [103854, 104247, 111225], bpa: [21.18, 23.48, 26.29] },
  "NVDA": { fcf: [260924, 373139, 446099], bpa: [13.76, 17.21, 19.92] },
  "ORCL": { fcf: [41584, 51172, 62486], bpa: [9.38, 12.46, 16.89] },
  "RACE": { fcf: [1607, 1763, 1851], bpa: [10.34, 11.07, 11.82] },
  "SPGI": { fcf: [5786, 6209, 6632], bpa: [17.31, 19.22, 21.26] },
  "UBER": { fcf: [6425, 7658, 10224], bpa: [3.16, 3.98, 5.04] },
  "UNH": { fcf: [18641, 23652, 26021], bpa: [22.39, 24.90, 27.69] },
  "WKL": { fcf: [1383, 1485, 1570], bpa: [6.17, 6.75, 7.35] },
  "ZEG": { fcf: [648, 855, 977], bpa: [0.537, 1.030, 1.432] },
};

function claveMuse(ticker: string): string {
  const key = ticker.trim().toUpperCase();
  return key === "GOOG" ? "GOOGL" : key === "MAPFRE" ? "MAP" : key;
}

/** PER actual Muse: precio hoy / BPA actual de su plantilla. */
function perActualMuse(row: CifrasListado): ReactNode {
  const key = claveMuse(row.ticker);
  if (row.price === null || !(row.price > 0)) return <span className="c2-guion">—</span>;
  if (key === "CRWD") {
    // BPA GAAP negativo: P/FCF reportado FY26 (1.235 M$ / 1.005 M acciones).
    return perCelda(row.price / 1.229, "P/FCF " + fmt(row.price / 1.229, 0) + "x");
  }
  if (key === "ZEG") {
    // BPA trailing negativo: EV/EBITDAaL FY26 de su plantilla (EV en M€).
    const ev = row.price * 1.1955 * 223.1 + 3169;
    return perCelda(ev / 1679, "EV/EB. " + fmt(ev / 1679, 1) + "x");
  }
  const bpa = BPA_ACTUAL_MUSE[key];
  if (!bpa || !(bpa > 0)) return <span className="c2-guion">—</span>;
  return perCelda(row.price / bpa);
}

/** PER forward Muse con sombreado si queda por debajo de 15x. */
function perFwdMuse(row: CifrasListado): ReactNode {
  const texto = perMuse(row.ticker);
  if (!texto) return <span className="c2-guion">—</span>;
  const numero = Number(texto.replace(/[^0-9,]/g, "").replace(",", "."));
  return perCelda(Number.isFinite(numero) && numero > 0 ? numero : null, multiploCompacto(texto));
}

/** Múltiplo compacto para que quepa en su columna: «PER implícito 8x» → «8x». */
function multiploCompacto(texto: string): string {
  return texto
    .replace(/^PER implícito /, "")
    .replace(/^PER /, "")
    .replace(" implícito", "")
    .replace(" interp.", "")
    .replace(/^EV\/EBITDAaL /, "EV/EB. ");
}


type Serie = { fcf: (number | null)[]; bpa: (number | null)[] };
const serieVacia = (): Serie => ({ fcf: [null, null, null], bpa: [null, null, null] });

function cifraSerie(v: number | null, esFcf: boolean): ReactNode {
  if (v === null || !Number.isFinite(v)) return <span className="c2-guion">—</span>;
  return esFcf ? fmtCompact(v) : fmt(v, Math.abs(v) < 10 ? 2 : 1);
}

const ESTILOS = `
.c2 { padding: 2px 0 14px; }
.c2-top { display: flex; gap: 6px; align-items: stretch; }
.c2-top .c2-selector { flex: 1 1 auto; min-width: 0; }
.c2-reset { flex: 0 0 auto; padding: 0 10px; border-radius: 13px; border: 1px solid rgba(255,225,74,0.55); background: linear-gradient(180deg,rgba(255,225,74,0.18),rgba(255,225,74,0.08)); color: #FFE14A; font-size: 12.5px; white-space: nowrap; font-weight: 850; cursor: pointer; }
.c2-reset:active { transform: scale(0.97); }
.c2-fcfbpa { flex: 0 0 auto; padding: 0 7px; border-radius: 13px; border: 1px solid rgba(154,209,255,0.55); background: linear-gradient(180deg,rgba(71,154,255,0.28),rgba(71,154,255,0.14)); color: #CFE7FF; font-size: 11.5px; white-space: nowrap; font-weight: 850; cursor: pointer; }
.c2-fcfbpa.off { border-color: rgba(160,190,235,0.3); background: rgba(22,38,63,0.55); color: #8FA6CF; }
.c2-fcfbpa:active { transform: scale(0.97); }
.c2-ok { flex: 0 0 auto; padding: 0 13px; border-radius: 13px; border: 1px solid rgba(95,227,161,0.7); background: linear-gradient(180deg,#2FBF71,#1E9E57); color: #fff; font-size: 18px; font-weight: 900; cursor: pointer; box-shadow: 0 6px 18px rgba(30,158,87,0.35); }
.c2-ok:active { transform: scale(0.97); }
.c2-lista-ok { position: sticky; bottom: 0; width: 100%; margin-top: 6px; padding: 10px; border: 0; border-radius: 11px; background: linear-gradient(180deg,#2FBF71,#1E9E57); color: #fff; font-size: 15px; font-weight: 900; cursor: pointer; }
.c2-lista-ok:active { transform: scale(0.98); }
.c2-todo { position: sticky; top: 0; width: 100%; margin-bottom: 6px; padding: 10px; border: 1px solid rgba(130,170,230,0.55); border-radius: 11px; background: linear-gradient(180deg,#33507E,#2A4470); color: #fff; font-size: 14.5px; font-weight: 850; cursor: pointer; }
.c2-todo:active { transform: scale(0.98); }
.c2-selector { width: 100%; display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 7px 10px; border-radius: 13px; border: 1px solid rgba(130,170,230,0.45); background: linear-gradient(180deg,#33507E,#2A4470); color: #fff; cursor: pointer; text-align: left; box-shadow: 0 6px 18px rgba(0,0,0,0.25); }
.c2-selector-logos { display: flex; align-items: center; }
.c2-selector-logos .c2-logo { width: 24px; height: 24px; border-radius: 8px; margin-left: -7px; border: 2px solid #2A4470; }
.c2-selector-logos .c2-logo:first-child { margin-left: 0; }
.c2-selector-texto { flex: 1 1 auto; min-width: 0; }
.c2-selector-texto b { display: block; font-size: 13.5px; font-weight: 800; line-height: 1.25; overflow-wrap: anywhere; }
.c2-selector-texto small { display: block; color: #B9CBEA; font-size: 11px; font-weight: 650; margin-top: 1px; }
.c2-selector-flecha { flex: 0 0 auto; font-size: 12.5px; white-space: nowrap; color: #CFE0F7; font-weight: 800; }
.c2-lista { margin-top: 8px; max-height: 54vh; overflow: auto; border-radius: 13px; border: 1px solid rgba(130,170,230,0.4); background: #16263F; padding: 5px; box-shadow: 0 14px 34px rgba(0,0,0,0.4); }
.c2-opcion { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 6px 8px; border: 0; border-radius: 12px; background: transparent; color: #fff; cursor: pointer; text-align: left; }
.c2-opcion.on { background: rgba(71,154,255,0.24); }
.c2-opcion-nombre { flex: 1 1 auto; min-width: 0; }
.c2-opcion-nombre b { display: block; font-size: 14.5px; font-weight: 750; line-height: 1.2; }
.c2-opcion-nombre small { display: block; color: #8FA6CF; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; }
.c2-check { flex: 0 0 auto; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; border: 1.5px solid rgba(160,190,235,0.55); color: transparent; font-size: 15px; font-weight: 900; }
.c2-opcion.on .c2-check { background: #479AFF; border-color: #479AFF; color: #081426; }
.c2-logo { width: 30px; height: 30px; border-radius: 8px; object-fit: contain; background: #fff; flex: 0 0 auto; }
.c2-logo-inicial { display: grid; place-items: center; background: #479AFF; color: #0D1933; font-weight: 900; font-size: 14px; }
.c2-vacio { margin: 12px 2px; color: #B9CBEA; font-size: 14px; }
.c2-card { margin-top: 10px; border: 1px solid rgba(130,170,230,0.32); border-radius: 16px; background: linear-gradient(180deg,#2E4A78,#283F68); overflow: hidden; box-shadow: 0 10px 26px rgba(0,0,0,0.28); }
.c2-card-cab { width: 100%; display: flex; align-items: center; gap: 9px; padding: 9px 12px 8px; border: 0; background: transparent; color: #fff; cursor: pointer; text-align: left; }
.c2-card-cab .c2-logo { width: 34px; height: 34px; border-radius: 9px; }
.c2-card-nombre { flex: 1 1 auto; min-width: 0; }
.c2-card-nombre b { display: block; font-size: 15.5px; font-weight: 800; line-height: 1.15; }
.c2-card-nombre small { display: block; color: #A9BFE3; font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; margin-top: 2px; }
.c2-card-precio { flex: 0 0 auto; text-align: right; }
.c2-card-precio b { display: block; font-size: 15.5px; font-weight: 850; font-variant-numeric: tabular-nums; white-space: nowrap; }
.c2-card-precio small { display: block; color: #A9BFE3; font-size: 10px; font-weight: 700; letter-spacing: 0.05em; }
.c2-tabla { width: 100%; table-layout: fixed; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.c2-tabla th, .c2-tabla td { padding: 6px 0; text-align: center; white-space: nowrap; }
.c2-tabla thead th { padding: 6px 1px 7px; font-size: 11.5px; font-weight: 800; color: #D7E4F8; border-top: 1px solid rgba(160,190,235,0.22); border-bottom: 1px solid rgba(160,190,235,0.22); background: rgba(10,24,48,0.28); }
.c2-tabla thead th:first-child { width: 15%; text-align: left; padding-left: 10px; color: #8FA6CF; font-size: 10px; letter-spacing: 0.05em; }
.c2-tabla tbody th { width: 15%; text-align: left; padding-left: 9px; color: #A9BFE3; font-size: 10.5px; font-weight: 750; white-space: normal; line-height: 1.2; }
.c2-tabla tbody td { width: 21.25%; font-size: 12px; overflow: visible; letter-spacing: -0.02em; font-weight: 800; color: #fff; }
.c2-tabla tbody tr + tr th, .c2-tabla tbody tr + tr td { border-top: 1px solid rgba(160,190,235,0.13); }
.c2-col-mixto { background: rgba(255,225,74,0.09); }
.c2-tabla thead th.c2-col-mixto { color: #FFE14A; }
.c2-col-muse { background: linear-gradient(180deg,rgba(71,154,255,0.22),rgba(71,154,255,0.12)); box-shadow: inset 1px 0 0 rgba(154,209,255,0.45), inset -1px 0 0 rgba(154,209,255,0.45); }
.c2-tabla thead th.c2-col-muse { color: #9AD1FF; }
.c2-cara { width: 22px; height: 22px; border-radius: 50%; object-fit: cover; display: block; margin: 0 auto 2px; border: 2px solid #9AD1FF; background: #fff; }
.c2-mult { font-size: 12px; line-height: 1.25; white-space: nowrap; display: block; }
.c2-pts { display: block; font-size: 12.5px; }
.c2-estrellas { display: block; font-size: 12px; color: #FFE14A; font-weight: 800; margin-top: 1px; }
.c2-pos { color: #5FE3A1 !important; }
.c2-neg { color: #FF8A8A !important; }
.c2-alto { display: inline-block; padding: 1px 5px; border-radius: 7px; background: linear-gradient(180deg,#FFE14A,#F5C518); color: #231A00 !important; font-weight: 900; }
.c2-perbajo { display: inline-block; padding: 1px 5px; border-radius: 7px; background: linear-gradient(180deg,#2FBF71,#1E9E57); color: #fff !important; font-weight: 900; }
.c2-guion { color: #7188AC !important; font-weight: 650 !important; }
@media (max-width: 380px) {
  .c2-tabla tbody td { font-size: 11px; }
  .c2-tabla tbody th { font-size: 10px; padding-left: 8px; }
  .c2-tabla thead th { font-size: 11px; }
  .c2-tabla thead th:first-child { padding-left: 8px; }
  .c2-card-nombre b, .c2-card-precio b { font-size: 14.5px; }
}
`;

function leerElegidas(): string[] | null {
  try {
    const raw = window.localStorage.getItem(CLAVE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : null;
  } catch {
    return null;
  }
}

function Logo(props: { ticker: string; name: string }) {
  const [fallo, setFallo] = useState(false);
  const logo = logoEmpresa(props.ticker);
  if (!logo || fallo) {
    return <span className="c2-logo c2-logo-inicial" aria-hidden="true">{props.name.trim().charAt(0).toUpperCase() || props.ticker.charAt(0)}</span>;
  }
  return <img className="c2-logo" src={logo} alt="" aria-hidden="true" loading="lazy" onError={() => setFallo(true)} />;
}

function puntosEstrellas(version: ListadoFuente, row: CifrasListado): ReactNode {
  let puntos: number | null = null;
  let estrellas: number | null = null;
  if (version === "warren") {
    puntos = notaSobre100(row.company?.opportunity_stars_note, row.company?.report_json);
    estrellas = typeof row.company?.opportunity_stars === "number" ? row.company.opportunity_stars : null;
  } else if (version === "muse" && row.muse) {
    puntos = row.muse.nota ?? PUNTOS_POLVORON[row.ticker.toUpperCase()] ?? null;
    estrellas = row.muse.estrellas;
  }
  if (puntos === null && estrellas === null) return <span className="c2-guion">—</span>;
  return (
    <>
      {puntos !== null ? <span className="c2-pts">{puntos} pts</span> : null}
      {estrellas !== null ? <span className="c2-estrellas">{fmt(estrellas, estrellas % 1 ? 1 : 0)} ★</span> : null}
    </>
  );
}

/** CAGR con sombreado solo si supera el 30 %: dorado. Resto normal. */
function cagr(valor: number | null): ReactNode {
  if (valor === null) return <span className="c2-guion">—</span>;
  const clase = valor > 0.3 ? "c2-alto" : valor < 0 ? "c2-neg" : "c2-pos";
  return <span className={clase}>{pct2(valor)}</span>;
}

/** PER con sombreado solo si queda por debajo de 15x: verde. */
function perCelda(valor: number | null, texto?: string): ReactNode {
  if (valor === null) return <span className="c2-guion">—</span>;
  const contenido = texto ?? fmt(valor, 1) + "x";
  return valor < 15 ? <span className="c2-perbajo">{contenido}</span> : contenido;
}

export function Clasificacion(props: { bundle: Bundle; radar: RadarItem[]; today: string; onOpen: (ticker: string) => void }) {
  const porVersion = useMemo(() => {
    const mapas = new Map<ListadoFuente, Map<string, CifrasListado>>();
    for (const version of VERSIONES) {
      mapas.set(version.id, new Map(cifrasDeListado(props.bundle, props.radar, props.today, version.id).map((row) => [row.ticker, row])));
    }
    return mapas;
  }, [props.bundle, props.radar, props.today]);
  const empresas = useMemo(() => [...(porVersion.get("warren")?.values() ?? [])].sort((a, b) => a.name.localeCompare(b.name, "es")), [porVersion]);
  const [elegidas, setElegidas] = useState<string[]>(() => {
    const guardadas = leerElegidas();
    if (guardadas) return guardadas;
    const preferidas = ["META", "MSFT"].filter((ticker) => empresas.some((row) => row.ticker === ticker));
    return preferidas.length ? preferidas : empresas.slice(0, 2).map((row) => row.ticker);
  });
  const [abierto, setAbierto] = useState(false);
  const [mostrarFcfBpa, setMostrarFcfBpa] = useState<boolean>(() => {
    try { return window.localStorage.getItem(CLAVE_FCF_BPA) !== "0"; } catch { return true; }
  });

  function alternarFcfBpa() {
    setMostrarFcfBpa((antes) => {
      const despues = !antes;
      try { window.localStorage.setItem(CLAVE_FCF_BPA, despues ? "1" : "0"); } catch { /* sin guardar */ }
      return despues;
    });
  }
  const visibles = elegidas.map((ticker) => empresas.find((row) => row.ticker === ticker)).filter((row): row is CifrasListado => Boolean(row));

  function alternar(ticker: string) {
    setElegidas((antes) => {
      const despues = antes.includes(ticker) ? antes.filter((item) => item !== ticker) : [...antes, ticker];
      try { window.localStorage.setItem(CLAVE, JSON.stringify(despues)); } catch { /* sin guardar */ }
      return despues;
    });
  }

  function perFwd(row: CifrasListado): ReactNode {
    const years = row.company ? props.bundle.years.filter((year) => year.company_id === row.company!.id) : [];
    const lectura = perForward(row.price, row.priceDate, years, props.today, row.currency);
    return perCelda(lectura.value);
  }

  function seleccionarTodo() {
    const todas = empresas.map((row) => row.ticker);
    setElegidas(todas);
    try { window.localStorage.setItem(CLAVE, JSON.stringify(todas)); } catch { /* sin guardar */ }
  }

  function resetear() {
    setElegidas([]);
    try { window.localStorage.setItem(CLAVE, JSON.stringify([])); } catch { /* sin guardar */ }
  }

  function perAct(row: CifrasListado): ReactNode {
    const years = row.company ? props.bundle.years.filter((year) => year.company_id === row.company!.id) : [];
    const lectura = perActual(row.price, row.priceDate, years, props.today, row.currency);
    return perCelda(lectura.value);
  }


  function serieWarren(row: CifrasListado): Serie {
    const out = serieVacia();
    if (!row.company) return out;
    for (const h of [1, 2, 3]) {
      const est = props.bundle.estimates.filter((e) => e.company_id === row.company!.id && e.source === "warren" && e.horizon_years === h).sort((a, b) => (a.as_of ?? "").localeCompare(b.as_of ?? "")).at(-1);
      if (est) { out.fcf[h - 1] = est.fcf; out.bpa[h - 1] = est.bpa; }
    }
    return out;
  }
  function serieTikr(row: CifrasListado): Serie {
    const out = serieVacia();
    if (!row.company) return out;
    const day = props.today.slice(0, 10);
    const years = props.bundle.years
      .filter((y) => y.company_id === row.company!.id && y.source.toUpperCase() === "TIKR" && y.kind === "estimado" && y.period_end && y.period_end.slice(0, 10) >= day && !/^(LTM|TTM)\b/i.test(y.fiscal_label ?? "") && !/(?:^|[^A-Z0-9])(?:[1-9]M|H[12]|Q[1-4])(?:$|[^A-Z0-9])/i.test(y.fiscal_label ?? ""))
      .sort((a, b) => (a.period_end! < b.period_end! ? -1 : 1));
    const vistos = new Set<string>();
    let i = 0;
    for (const y of years) {
      const key = y.period_end!.slice(0, 10);
      if (vistos.has(key) || i > 2) continue;
      vistos.add(key);
      out.fcf[i] = y.fcf; out.bpa[i] = y.bpa; i++;
    }
    return out;
  }
  function serieDe(version: ListadoFuente, row: CifrasListado, cache: Map<string, Serie>): Serie {
    const key = version + row.ticker;
    const hit = cache.get(key);
    if (hit) return hit;
    let out: Serie;
    if (version === "warren") out = serieWarren(row);
    else if (version === "tikr") out = serieTikr(row);
    else if (version === "muse") {
      const d = FCF_BPA_MUSE[claveMuse(row.ticker)];
      out = d ? { fcf: d.fcf.map((v) => (v === null ? null : v * 1_000_000)), bpa: d.bpa } : serieVacia();
    } else {
      const w = serieDe("warren", row, cache); const t = serieDe("tikr", row, cache);
      const media = (a: (number | null)[], b: (number | null)[]) => a.map((v, i) => (v !== null && b[i] !== null ? (v + b[i]!) / 2 : null));
      out = { fcf: media(w.fcf, t.fcf), bpa: media(w.bpa, t.bpa) };
    }
    cache.set(key, out);
    return out;
  }
  function multiploUsado(version: ListadoFuente, row: CifrasListado): ReactNode {
    if (version === "muse") return perFwdMuse(row);
    const item = radarDeListado(props.radar, row.company?.id ?? null, row.ticker);
    const m = multiplosDe({
      base: null, today: props.today,
      warren1: item?.target_1a ?? null, tikr1: item?.target_1a_tikr ?? null,
      warren3: item?.target_3a ?? null, tikr3: item?.target_3a_tikr ?? null,
      y2warren: null, y2tikr: null,
      reportJson: row.company?.report_json,
      listingCurrency: row.company?.currency ?? row.currency,
      warrenEstimates: props.bundle.estimates.filter((e) => e.company_id === row.company?.id && e.source === "warren"),
      tikrYears: props.bundle.years.filter((y) => y.company_id === row.company?.id && y.source.toUpperCase() === "TIKR" && y.bpa !== null),
    });
    const elegido = version === "warren" ? (m.warren.y3 ?? m.warren.y1) : version === "tikr" ? (m.tikr.y3 ?? m.tikr.y1) : (m.mixto.y3 ?? m.mixto.y1);
    return elegido ? perCelda(elegido.valor) : <span className="c2-guion">—</span>;
  }


  return (
    <section className="c2" aria-label="Clasificación">
      <style>{ESTILOS}</style>
      <div className="c2-top">
      <button type="button" className="c2-selector" aria-expanded={abierto} onClick={() => setAbierto((value) => !value)}>
        {visibles.length ? (
          <span className="c2-selector-logos" aria-hidden="true">
            {visibles.slice(0, 4).map((row) => <Logo key={row.ticker} ticker={row.ticker} name={row.name} />)}
          </span>
        ) : null}
        <span className="c2-selector-texto">
          <b>{visibles.length === 0 ? "Elegir empresas" : visibles.length === empresas.length ? "Todas · " + visibles.length : visibles.map((row) => row.ticker).join(" · ")}</b>
        </span>
        <span className="c2-selector-flecha" aria-hidden="true">{abierto ? "Cerrar ▴" : "Cambiar ▾"}</span>
      </button>
      {abierto ? <button type="button" className="c2-ok" onClick={() => setAbierto(false)} title="Confirmar la selección" aria-label="Confirmar la selección">✓</button> : null}
      <button type="button" className={mostrarFcfBpa ? "c2-fcfbpa" : "c2-fcfbpa off"} onClick={alternarFcfBpa} aria-pressed={mostrarFcfBpa} title={mostrarFcfBpa ? "Ocultar FCF y BPA" : "Mostrar FCF y BPA"}>{mostrarFcfBpa ? "👁 FCF·BPA" : "🙈 FCF·BPA"}</button>
      <button type="button" className="c2-reset" onClick={resetear} title="Resetear las empresas elegidas">↺ Reset</button>
      </div>
      {abierto ? (
        <div className="c2-lista" role="listbox" aria-label="Empresas" aria-multiselectable="true">
          <button type="button" className="c2-todo" onClick={seleccionarTodo}>Seleccionar todo</button>
          {empresas.map((row) => {
            const marcada = elegidas.includes(row.ticker);
            return (
              <button key={row.ticker} type="button" role="option" aria-selected={marcada} className={marcada ? "c2-opcion on" : "c2-opcion"} onClick={() => alternar(row.ticker)}>
                <Logo ticker={row.ticker} name={row.name} />
                <span className="c2-opcion-nombre">
                  <b>{row.name}</b>
                  <small>{row.ticker}</small>
                </span>
                <span className="c2-check" aria-hidden="true">✓</span>
              </button>
            );
          })}
          <button type="button" className="c2-lista-ok" onClick={() => setAbierto(false)}>✓ Listo</button>
        </div>
      ) : null}
      {visibles.length === 0 ? <p className="c2-vacio">Elige al menos una empresa arriba.</p> : null}
      {visibles.map((empresa) => {
        const cacheSerie = new Map<string, Serie>();
        const filas: { label: string; valor: (version: ListadoFuente, row: CifrasListado) => ReactNode }[] = [
          { label: "★", valor: puntosEstrellas },
          { label: "PER actual", valor: (version, row) => (version === "muse" ? perActualMuse(row) : perAct(row)) },
          { label: "PER fwd", valor: (version, row) => (version === "muse" ? perFwdMuse(row) : perFwd(row)) },
          { label: "Múltiplo usado", valor: multiploUsado },
          ...(mostrarFcfBpa ? [0, 1, 2].map((i) => ({ label: "FCF año " + (i + 1), valor: (version: ListadoFuente, row: CifrasListado) => cifraSerie(serieDe(version, row, cacheSerie).fcf[i], true) })) : []),
          ...(mostrarFcfBpa ? [0, 1, 2].map((i) => ({ label: "BPA año " + (i + 1), valor: (version: ListadoFuente, row: CifrasListado) => cifraSerie(serieDe(version, row, cacheSerie).bpa[i], false) })) : []),
          { label: "CAGR 1a", valor: (_version, row) => cagr(row.cagr1) },
          { label: "CAGR 3a", valor: (_version, row) => cagr(row.cagr3) },
          { label: "Objetivo 1a", valor: (_version, row) => precioObjetivo(row.target1, row.currency) },
          { label: "Objetivo 3a", valor: (_version, row) => precioObjetivo(row.target3, row.currency) },
          { label: "Precio hoy", valor: (_version, row) => precioObjetivo(row.price, row.currency) },
        ];
        return (
          <div key={empresa.ticker} className="c2-card">
            <button type="button" className="c2-card-cab" onClick={() => props.onOpen(empresa.ticker)} title={"Abrir ficha de " + empresa.name}>
              <Logo ticker={empresa.ticker} name={empresa.name} />
              <span className="c2-card-nombre">
                <b>{empresa.name}</b>
                <small>{empresa.ticker}</small>
              </span>
              <span className="c2-card-precio">
                <b>{precioObjetivo(empresa.price, empresa.currency)}</b>
              </span>
            </button>
            <table className="c2-tabla">
              <thead>
                <tr>
                  <th scope="col">DATO</th>
                  {VERSIONES.map((version) => (
                    <th key={version.id} scope="col" className={"c2-col-" + version.id}>
                      {version.id === "muse" ? <img className="c2-cara" src={polvoronAvatar} alt="" aria-hidden="true" /> : null}
                      {version.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr key={fila.label}>
                    <th scope="row">{fila.label}</th>
                    {VERSIONES.map((version) => {
                      const row = porVersion.get(version.id)?.get(empresa.ticker) ?? empresa;
                      return <td key={version.id} className={"c2-col-" + version.id}>{fila.valor(version.id, row)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}
