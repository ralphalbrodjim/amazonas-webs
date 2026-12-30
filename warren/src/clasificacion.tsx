import { useMemo, useState } from "react";
import { perForward } from "./detalle-model";
import { notaSobre100 } from "./ficha-model";
import { fmt, pct2, precioObjetivo } from "./format";
import { cifrasDeListado, type CifrasListado, type ListadoFuente } from "./listado-metricas";
import { polvoronAvatar } from "./polvoronAvatar";
import { logoEmpresa, PUNTOS_POLVORON } from "./podium";
import type { Bundle, RadarItem } from "./types";

/**
 * Clasificación: elige empresas en el desplegable y compara de un vistazo
 * las 4 versiones (Warren, TIKR, Mixto y Muse) en columnas. Mixto sigue
 * siendo media de Warren y TIKR; Muse sale solo de los informes de Polvorón.
 * Dato que una versión no tiene (puntos/estrellas de TIKR y Mixto, PER
 * forward en Muse) sale con —, no se inventa.
 */

const VERSIONES: { id: ListadoFuente; label: string }[] = [
  { id: "warren", label: "Warren" },
  { id: "tikr", label: "TIKR" },
  { id: "mixto", label: "Mixto" },
  { id: "muse", label: "Muse" },
];

const CLAVE = "warren.clasificacion.empresas";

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
    return <span className="clasif-logo clasif-logo-inicial" aria-hidden="true">{props.name.trim().charAt(0).toUpperCase() || props.ticker.charAt(0)}</span>;
  }
  return <img className="clasif-logo" src={logo} alt="" aria-hidden="true" loading="lazy" onError={() => setFallo(true)} />;
}

function puntosEstrellas(version: ListadoFuente, row: CifrasListado): string {
  if (version === "warren") {
    const puntos = notaSobre100(row.company?.opportunity_stars_note, row.company?.report_json);
    const estrellas = row.company?.opportunity_stars;
    const partes = [puntos === null ? null : puntos + " pts", typeof estrellas === "number" ? fmt(estrellas, estrellas % 1 ? 1 : 0) + "★" : null].filter(Boolean);
    return partes.length ? partes.join(" · ") : "—";
  }
  if (version === "muse") {
    if (!row.muse) return "—";
    const puntos = row.muse.nota ?? PUNTOS_POLVORON[row.ticker.toUpperCase()] ?? null;
    const partes = [puntos === null ? null : puntos + " pts", row.muse.estrellas === null ? null : fmt(row.muse.estrellas, row.muse.estrellas % 1 ? 1 : 0) + "★"].filter(Boolean);
    return partes.length ? partes.join(" · ") : "—";
  }
  return "—";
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
  const visibles = elegidas.map((ticker) => empresas.find((row) => row.ticker === ticker)).filter((row): row is CifrasListado => Boolean(row));

  function alternar(ticker: string) {
    setElegidas((antes) => {
      const despues = antes.includes(ticker) ? antes.filter((item) => item !== ticker) : [...antes, ticker];
      try { window.localStorage.setItem(CLAVE, JSON.stringify(despues)); } catch { /* sin guardar */ }
      return despues;
    });
  }

  function perFwd(row: CifrasListado): string {
    const years = row.company ? props.bundle.years.filter((year) => year.company_id === row.company!.id) : [];
    const lectura = perForward(row.price, row.priceDate, years, props.today, row.currency);
    return lectura.value === null ? "—" : fmt(lectura.value, 1) + "x";
  }

  return (
    <section className="clasif" aria-label="Clasificación">
      <h2 className="clasif-titulo">🏆 Clasificación</h2>
      <p className="clasif-nota">Elige un par de empresas y compáralas de un vistazo: Warren, TIKR, Mixto y Muse en columnas. El Mixto no cambia; Muse sale de mis informes. Lo que una versión no tiene va con —.</p>
      <div className="clasif-desplegable">
        <button type="button" className="clasif-boton" aria-expanded={abierto} onClick={() => setAbierto((value) => !value)}>
          <span>{visibles.length ? visibles.map((row) => row.ticker).join(" · ") : "Elegir empresas"}</span>
          <span aria-hidden="true">{abierto ? "▴" : "▾"}</span>
        </button>
        {abierto ? (
          <div className="clasif-lista" role="listbox" aria-label="Empresas" aria-multiselectable="true">
            {empresas.map((row) => {
              const marcada = elegidas.includes(row.ticker);
              return (
                <button key={row.ticker} type="button" role="option" aria-selected={marcada} className={marcada ? "clasif-opcion on" : "clasif-opcion"} onClick={() => alternar(row.ticker)}>
                  <Logo ticker={row.ticker} name={row.name} />
                  <span className="clasif-opcion-nombre">{row.name}</span>
                  <span className="clasif-opcion-ticker">{row.ticker}</span>
                  <span className="clasif-check" aria-hidden="true">{marcada ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {visibles.length === 0 ? <p className="clasif-nota">Elige al menos una empresa en el desplegable.</p> : null}
      {visibles.map((empresa) => {
        const filas: { label: string; valor: (version: ListadoFuente, row: CifrasListado) => string }[] = [
          { label: "Puntos / estrellas", valor: puntosEstrellas },
          { label: "PER forward", valor: (version, row) => (version === "muse" ? "—" : perFwd(row)) },
          { label: "CAGR 1a", valor: (_version, row) => (row.cagr1 === null ? "—" : pct2(row.cagr1)) },
          { label: "CAGR 3a", valor: (_version, row) => (row.cagr3 === null ? "—" : pct2(row.cagr3)) },
          { label: "Objetivo 1a", valor: (_version, row) => precioObjetivo(row.target1, row.currency) },
          { label: "Objetivo 3a", valor: (_version, row) => precioObjetivo(row.target3, row.currency) },
          { label: "Precio hoy", valor: (_version, row) => precioObjetivo(row.price, row.currency) },
        ];
        return (
          <div key={empresa.ticker} className="clasif-tabla-wrap">
            <button type="button" className="clasif-empresa" onClick={() => props.onOpen(empresa.ticker)} title={"Abrir ficha de " + empresa.name}>
              <Logo ticker={empresa.ticker} name={empresa.name} />
              <span>{empresa.name}</span>
              <small>{empresa.ticker} · {precioObjetivo(empresa.price, empresa.currency)}</small>
            </button>
            <table className="clasif-tabla">
              <thead>
                <tr>
                  <th scope="col"><span className="clasif-sr">Dato</span></th>
                  {VERSIONES.map((version) => (
                    <th key={version.id} scope="col" className={"clasif-col-" + version.id}>
                      {version.id === "muse" ? <img className="clasif-cara" src={polvoronAvatar} alt="" aria-hidden="true" /> : null}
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
                      return <td key={version.id} className={"clasif-col-" + version.id}>{fila.valor(version.id, row)}</td>;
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
