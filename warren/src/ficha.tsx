import { useEffect, useState } from "react";
import { fecha, fmt, fmtCompact, pct } from "./format";
import { entrada15, entradaHit } from "./pendientes";
import { saveCompanyDriveUrls, saveManualPrice } from "./db";
import { BotonDrive } from "./drive-botones";
import { AnalysisReader } from "./markdown";
import { readHighlightLink } from "../../shared/highlights/deeplink";
import { getHighlight } from "../../shared/highlights/api";
import { MissingDocumentNotice } from "../../shared/Highlightable";
import {
  baseCalendario,
  bpaForecast,
  cagrDeFicha,
  distanciaEntrada,
  enlaceAnalisis,
  enlacePlantilla,
  escenariosDeFicha,
  etiquetaEstado,
  fotoActual,
  lineaValoracion,
  mesCalendario,
  notaSobre100,
  perActualFicha,
  perForwardFicha,
  persUltimos3Anios,
  posicionBarra,
  serieVentas,
  sumarAnios,
  tonoCagr,
  tonoRentabilidad,
  urlHttps,
  type TonoDato,
} from "./ficha-model";
import { etiquetaBaseBpa, etiquetaPerActual } from "./detalle-model";
import type { Bundle, Company, RadarItem } from "./types";
import type { CompanyView } from "./view";

function dinero(value: number | null, currency: string, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return fmt(value, digits) + " " + currency;
}

function cifraGrande(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return (value / 1_000_000_000).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (abs >= 1_000_000) return (value / 1_000_000).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " M";
  return fmtCompact(value);
}

function Estrellas(props: { stars: number | null | undefined }) {
  const llenas = typeof props.stars === "number" ? Math.max(0, Math.min(5, Math.round(props.stars))) : 0;
  return (
    <div className="ficha-estrellas" aria-label={llenas ? llenas + " de 5 estrellas" : "Sin valorar"}>
      {"★".repeat(llenas)}
      <span>{"★".repeat(5 - llenas)}</span>
    </div>
  );
}

function Cuadro(props: { titulo: string; valor: string; detalle: string; tono?: TonoDato; grande?: boolean }) {
  return (
    <div className={"ficha-cuadro tono-" + (props.tono ?? "neutro")}>
      <div className="ficha-cuadro-k">{props.titulo}</div>
      <div className={"ficha-cuadro-v" + (props.grande ? " grande" : "")}>{props.valor}</div>
      <div className="ficha-cuadro-d">{props.detalle}</div>
    </div>
  );
}

function Fila(props: { label: string; value: string; detail?: string | null; tono?: TonoDato }) {
  return (
    <div className="ficha-fila">
      <div>
        <div className="ficha-fila-k">{props.label}</div>
        {props.detail ? <div className="ficha-fila-d">{props.detail}</div> : null}
      </div>
      <div className={"ficha-fila-v tono-" + (props.tono ?? "neutro")}>{props.value}</div>
    </div>
  );
}

export function Ficha(props: {
  company: Company; companyName: string; ticker: string; currency: string;
  view: CompanyView; bundle: Bundle; companyId: string; radar: RadarItem | null;
  tab: "evo" | "val" | "rent"; setTab: (tab: "evo" | "val" | "rent") => void;
  today: string; missing: boolean; owner: boolean; sesion: boolean;
  backLabel?: string; onBack: () => void; onSaved: () => void;
}) {
  const [driveEdit, setDriveEdit] = useState<"analisis" | "plantilla" | "ambos" | null>(null);
  const [warrenAbierto, setWarrenAbierto] = useState(false);
  useEffect(() => {
    const link = readHighlightLink();
    if (link.doc === "informe:" + props.ticker || link.highlightId) {
      if (link.doc === "informe:" + props.ticker) setWarrenAbierto(true);
      else if (link.highlightId) {
        void getHighlight(link.highlightId).then((loaded) => {
          if (loaded.row?.document_id === "informe:" + props.ticker) setWarrenAbierto(true);
        });
      }
    }
  }, [props.ticker]);
  const [analisisUrl, setAnalisisUrl] = useState(props.company.analisis_url ?? "");
  const [plantillaUrl, setPlantillaUrl] = useState(props.company.plantilla_url ?? "");
  useEffect(() => {
    setAnalisisUrl(props.company.analisis_url ?? "");
    setPlantillaUrl(props.company.plantilla_url ?? "");
  }, [props.company.id, props.company.analisis_url, props.company.plantilla_url]);
  const entrada = entrada15(props.company, props.radar);
  const base = baseCalendario(props.company, props.today);
  const mes0 = mesCalendario(base) ?? "—";
  const mes1 = mesCalendario(sumarAnios(base, 1)) ?? "—";
  const mes3 = mesCalendario(sumarAnios(base, 3)) ?? "—";
  const cagr = cagrDeFicha(props.company, props.view);
  const score = notaSobre100(props.company.opportunity_stars_note, props.company.report_json);
  const estado = etiquetaEstado(props.company.opportunity_stars);
  const quotes = props.bundle.quotes.filter((row) => row.company_id === props.companyId);
  const estimates = props.bundle.estimates.filter((row) => row.company_id === props.companyId);
  const escenarios = escenariosDeFicha(props.company, props.view, props.radar, estimates);
  const per = perActualFicha(props.view.price, props.view.priceDate, props.view.years, props.today, props.view.priceCurrency);
  const per1 = perForwardFicha(props.view.price, props.view.priceDate, props.view.years, props.today, props.view.priceCurrency);
  const pers = persUltimos3Anios(props.view.years, quotes, props.view.priceCurrency);
  const forecast = bpaForecast(props.view);
  const foto = fotoActual(props.view.years);
  const fotoMoneda = foto.currency ?? props.currency;
  const ventas = serieVentas(props.view.years);
  const dist = distanciaEntrada(props.view.price, entrada.price);
  const marca = posicionBarra(props.view.price, entrada.price, props.view.target3);
  const espera = props.view.price !== null && entrada.price !== null ? (entradaHit(props.view.price, entrada.price) ? "en zona" : "esperar") : null;
  const companyLinks = { ...props.company, analisis_url: analisisUrl || null, plantilla_url: plantillaUrl || null };
  const pdf = enlaceAnalisis(companyLinks);
  const excel = enlacePlantilla(companyLinks);
  const tabs = [
    { id: "evo" as const, label: "Evolución", tone: "esmeralda", icono: "↗" },
    { id: "val" as const, label: "Valoración", tone: "bosque", icono: "◎" },
    { id: "rent" as const, label: "Rentab.", tone: "teal", icono: "%" },
  ];
  const objetivoBarra = props.view.target3 === null
    ? "—"
    : fmt(props.view.target3, props.view.target3 >= 100 ? 0 : 2) + " " + props.view.priceCurrency;
  const fuentes = [
    props.view.priceSource || props.view.priceDate ? `${props.view.priceManual ? "Manual" : props.view.priceSource ?? "Precio"} ${fecha(props.view.priceDate)}` : null,
    props.view.financeAsOf ? `Estados financieros ${fecha(props.view.financeAsOf)}` : null,
    props.view.fx ? `${props.view.fx.source} ${fecha(props.view.fx.rate_date)}` : null,
  ].filter(Boolean);

  return (
    <section className="ficha">
      <button type="button" className="ficha-back" onClick={props.onBack}>{props.backLabel ?? "← Resumen"}</button>
      <header className="ficha-head">
        <div>
          <div className="ficha-ticker">{props.ticker}</div>
          <div className="ficha-estado">{props.companyName}{estado ? " · " + estado : ""}</div>
        </div>
        <div className="ficha-score">
          <Estrellas stars={props.company.opportunity_stars} />
          <div className="ficha-nota">{score === null ? "—" : score + " / 100"}</div>
        </div>
      </header>
      <p className="ficha-valorado">{lineaValoracion(props.company, props.view.priceDate)}</p>

      <div className="ficha-precio">
        <div className="ficha-precio-k">Precio actual · cierre {props.view.priceDate ? fecha(props.view.priceDate) : "—"}</div>
        <div className="ficha-precio-v">{dinero(props.view.price, props.view.priceCurrency)}</div>
        <div className="ficha-barra" aria-label="Entrada, precio y objetivo">
          <div className="ficha-barra-labels">
            <span>Entrada {entrada.price === null ? "—" : "≤" + fmt(entrada.price, entrada.price >= 100 ? 0 : 2)}</span>
            <span>Obj. {mes3.toLowerCase()} · {objetivoBarra}</span>
          </div>
          <span className="ficha-barra-track">
            <b style={{ width: (marca ?? 0) + "%" }} />
            <i style={{ left: (marca ?? 0) + "%" }} />
            <em style={{ left: (marca ?? 50) + "%" }}>Estás aquí</em>
          </span>
        </div>
      </div>

      <div className="ficha-cuadros">
        <Cuadro
          titulo={"Entrada · " + mes0}
          valor={entrada.price === null ? "—" : "≤ " + fmt(entrada.price, entrada.price >= 100 ? 0 : 2) + " " + props.view.priceCurrency}
          detalle={[base ? "Valorado " + fecha(base) : null, espera].filter(Boolean).join(" · ") || "—"}
          tono="warren"
        />
        <Cuadro
          titulo={"Objetivo · " + mes3}
          valor={dinero(props.view.target3, props.view.priceCurrency)}
          detalle={props.view.rent3 === null ? "—" : pct(props.view.rent3) + " en 3 años"}
          tono={tonoRentabilidad(props.view.rent3)}
        />
        <Cuadro
          titulo={"CAGR base · " + mes0.slice(-4) + " → " + mes3.slice(-4)}
          valor={cagr.value === null ? "—" : pct(cagr.value)}
          detalle={(mes0.split(" ")[0] ? mes0.split(" ")[0].toLowerCase() + " a " + mes0.split(" ")[0].toLowerCase() : "calendario") + (cagr.conDividendo === true ? " · con dividendo" : cagr.conDividendo === false ? " · solo precio" : "")}
          tono={tonoCagr(cagr.value)}
          grande
        />
        <Cuadro
          titulo={"Rentabilidad · " + mes1}
          valor={props.view.rent1 === null ? "—" : pct(props.view.rent1)}
          detalle={props.view.target1 === null ? "—" : "Obj. " + fmt(props.view.target1, props.view.target1 >= 100 ? 0 : 2) + " " + props.currency + " · en 1 año"}
          tono={tonoRentabilidad(props.view.rent1)}
        />
      </div>

      <div className="ficha-acciones" role="tablist" aria-label="Ficha de empresa">
        <button type="button" className="ficha-btn ficha-btn-warren" onClick={() => setWarrenAbierto(true)}>
          <span className="ficha-btn-ico" aria-hidden="true">★</span>
          <span>Análisis Warren</span>
        </button>
        {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={props.tab === item.id}
              className={"ficha-btn ficha-btn-" + item.tone + (props.tab === item.id ? " on" : "")}
              onClick={() => props.setTab(item.id)}
            >
              <span className="ficha-btn-ico" aria-hidden="true">{item.icono}</span>
              <span>{item.label}</span>
            </button>
        ))}
        <BotonDrive href={pdf} label="Análisis" sesion={props.sesion} onEmpty={() => setDriveEdit("analisis")} />
        <BotonDrive href={excel} label="Plantilla" sesion={props.sesion} onEmpty={() => setDriveEdit("plantilla")} />
      </div>
      {warrenAbierto ? (
        <AnalysisReader
          ticker={props.ticker}
          name={props.companyName}
          sentOn={props.company.report_sent_on}
          source={props.company.report_md ?? ""}
          reportJson={props.company.report_json}
          onClose={() => setWarrenAbierto(false)}
        />
      ) : null}
      {props.sesion ? (
        <p className="ficha-sesion">
          Solo con sesión iniciada · enlaces no públicos
          {" · "}
          <button type="button" className="ficha-edit-links" onClick={() => setDriveEdit("ambos")}>Editar enlaces</button>
        </p>
      ) : null}
      {driveEdit ? (
        <DriveModal
          mode={driveEdit}
          analisis={analisisUrl}
          plantilla={plantillaUrl}
          missing={props.missing}
          onClose={() => setDriveEdit(null)}
          onSave={async (nextAnalisis, nextPlantilla) => {
            const error = await saveCompanyDriveUrls(props.company.id, nextAnalisis, nextPlantilla);
            if (error) return error;
            setAnalisisUrl(nextAnalisis ?? "");
            setPlantillaUrl(nextPlantilla ?? "");
            setDriveEdit(null);
            props.onSaved();
            return null;
          }}
        />
      ) : null}

      {props.tab === "evo" ? (
        <div className="ficha-pane" key="evo">
          <h2>Evolución financiera</h2>
          <Fila label="Ventas" value={foto.ventas === null ? "—" : cifraGrande(foto.ventas) + (foto.ventas >= 1_000_000_000 ? " miles M " : " ") + fotoMoneda} detail={foto.ventasYoy === null ? foto.etiqueta : pct(foto.ventasYoy) + " interanual · " + foto.etiqueta} tono={tonoRentabilidad(foto.ventasYoy)} />
          <Fila label="EBITDA" value={foto.ebitda === null ? "—" : cifraGrande(foto.ebitda) + (foto.ebitda >= 1_000_000_000 ? " miles M " : " ") + fotoMoneda} detail={[foto.ebitdaYoy === null ? null : pct(foto.ebitdaYoy), foto.margenEbitda === null ? null : "margen " + pct(foto.margenEbitda).replace("+", "")].filter(Boolean).join(" · ") || "—"} />
          <Fila label="FCF" value={foto.fcf === null ? "—" : cifraGrande(foto.fcf) + (Math.abs(foto.fcf) >= 1_000_000_000 ? " miles M " : " ") + fotoMoneda} tono={tonoRentabilidad(foto.fcf)} />
          <Fila label="Deuda neta / EBITDA" value={foto.deudaEbitda === null ? "—" : fmt(foto.deudaEbitda, 1) + "x"} />
          {ventas.puntos.length ? (
            <div className="ficha-serie">
              <div className="ficha-serie-k">Ventas (miles M{ventas.currency ? " " + ventas.currency : ""}) · % interanual</div>
              <div className="ficha-serie-row">
                {ventas.puntos.map((punto) => (
                  <div key={punto.etiqueta} className="ficha-serie-col">
                    <b>{punto.ventas === null ? "—" : cifraGrande(punto.ventas)}</b>
                    <span>{punto.yoy === null ? "—" : pct(punto.yoy)}</span>
                    <i>{punto.etiqueta}</i>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="ficha-vacio">Ventas —</p>}
        </div>
      ) : null}

      {props.tab === "val" ? (
        <div className="ficha-pane" key="val">
          <h2>Valoración</h2>
          <div className="ficha-pers">
            <Cuadro titulo="PER actual" valor={per.negativeEps ? "—" : per.value === null ? "—" : fmt(per.value, 1) + "x"} detalle={[props.view.price === null ? null : "a " + dinero(props.view.price, props.view.priceCurrency), etiquetaPerActual(per)].filter(Boolean).join(" · ") || "—"} tono={per.negativeEps ? "malo" : undefined} />
            <Cuadro titulo="PER medio últimos 3 años" valor={pers.medio === null ? "—" : fmt(pers.medio, 1) + "x"} detalle={pers.anos.length === 3 ? [pers.anos.map((row) => fmt(row.per, 1) + "x").join(" · "), etiquetaBaseBpa(pers.base)].filter(Boolean).join(" · ") : "—"} />
          </div>
          <Fila label="PER 1a" value={per1.negativeEps ? "—" : per1.value === null ? "—" : fmt(per1.value, 1) + "x"} detail={per1.base === "normalizado" ? "BPA normalizado est." : etiquetaBaseBpa(per1.base)} />
          <Fila label="PER objetivo" value={forecast.per === null ? "—" : fmt(forecast.per, 1) + "x"} detail={forecast.year ? "en " + forecast.year : null} tono="warren" />
          <Fila
            label="BPA forecast"
            value={forecast.bpa === null ? "—" : dinero(forecast.bpa, props.currency)}
            detail={forecast.bpa !== null && forecast.per !== null && forecast.producto !== null ? fmt(forecast.bpa) + " × " + fmt(forecast.per, 1) + " = " + fmt(forecast.producto, 0) + " " + props.currency : forecast.year}
          />
          {entrada.note ? <Fila label="Precio de entrada" value={entrada.price === null ? "—" : "≤ " + dinero(entrada.price, props.currency)} detail="CAGR 15 % desde ahí" tono="warren" /> : null}
          <div className="ficha-escenarios">
            <div className="ficha-serie-k">Escenarios a 3 años</div>
            <div className="ficha-esc-row">
              {escenarios.map((row) => (
                <div key={row.clave} className={"ficha-esc ficha-esc-" + row.clave}>
                  <div>{row.nombre}</div>
                  <b>{row.precio === null ? "—" : fmt(row.precio, row.precio >= 100 ? 0 : 2) + " " + props.currency}</b>
                  <span>{row.rent === null ? "—" : pct(row.rent)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {props.tab === "rent" ? (
        <div className="ficha-pane" key="rent">
          <h2>Rentabilidad</h2>
          <Fila label={"Rentabilidad 1 año (objetivo " + (props.view.target1 === null ? "—" : dinero(props.view.target1, props.currency)) + ", " + mes1.toLowerCase() + ")"} value={props.view.rent1 === null ? "—" : pct(props.view.rent1)} tono={tonoRentabilidad(props.view.rent1)} />
          <Fila label={"Potencial hasta objetivo 3 años (" + (props.view.target3 === null ? "—" : dinero(props.view.target3, props.currency)) + ", " + mes3.toLowerCase() + ")"} value={props.view.rent3 === null ? "—" : pct(props.view.rent3)} tono={tonoRentabilidad(props.view.rent3)} />
          <Fila label={"CAGR 3 años base" + (cagr.conDividendo ? ", con dividendo" : "")} value={cagr.value === null ? "—" : pct(cagr.value) + " anual"} tono={tonoCagr(cagr.value)} />
          <Fila
            label={"Distancia al precio de entrada (" + (entrada.price === null ? "—" : "≤" + fmt(entrada.price, entrada.price >= 100 ? 0 : 2) + " " + props.currency) + ")"}
            value={dist === null ? "—" : pct(Math.abs(dist)).replace("+", "") + (dist > 0 ? " por encima" : dist < 0 ? " por debajo" : "")}
            tono={dist === null ? "neutro" : dist > 0 ? "malo" : "bueno"}
          />
          {props.owner ? <PrecioManual companyId={props.companyId} currency={props.currency} today={props.today} missing={props.missing} onSaved={props.onSaved} /> : null}
        </div>
      ) : null}

      <p className="ficha-fuentes">{fuentes.length ? "Fuentes: " + fuentes.join(" · ") : "Fuentes: —"}</p>
    </section>
  );
}

function PrecioManual(props: { companyId: string; currency: string; today: string; missing: boolean; onSaved: () => void }) {
  const [edit, setEdit] = useState(false);
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(props.today);
  const [msg, setMsg] = useState("");
  if (!edit) return <button type="button" className="ficha-edit" disabled={props.missing} onClick={() => setEdit(true)}>Modificar precio</button>;
  return (
    <div className="ficha-edit-box">
      <label>Precio manual<input value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label>Fecha de ese precio<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <button type="button" onClick={() => void (async () => {
        const value = Number(price.replace(",", "."));
        if (!Number.isFinite(value) || !date) { setMsg("Hacen falta precio y fecha."); return; }
        const error = await saveManualPrice(props.companyId, value, props.currency, date);
        if (error) { setMsg(error); return; }
        setEdit(false);
        props.onSaved();
      })()}>Guardar</button>
      {msg ? <p>{msg}</p> : null}
    </div>
  );
}

function DriveModal(props: {
  mode: "analisis" | "plantilla" | "ambos";
  analisis: string;
  plantilla: string;
  missing: boolean;
  onClose: () => void;
  onSave: (analisis: string | null, plantilla: string | null) => Promise<string | null>;
}) {
  const [analisis, setAnalisis] = useState(props.analisis);
  const [plantilla, setPlantilla] = useState(props.plantilla);
  const [msg, setMsg] = useState("");
  const showAnalisis = props.mode !== "plantilla";
  const showPlantilla = props.mode !== "analisis";
  async function guardar(borrar: "analisis" | "plantilla" | null) {
    const nextAnalisisRaw = borrar === "analisis" ? "" : analisis;
    const nextPlantillaRaw = borrar === "plantilla" ? "" : plantilla;
    const nextAnalisis = nextAnalisisRaw.trim() ? urlHttps(nextAnalisisRaw) : (props.mode === "plantilla" ? urlHttps(props.analisis) : null);
    const nextPlantilla = nextPlantillaRaw.trim() ? urlHttps(nextPlantillaRaw) : (props.mode === "analisis" ? urlHttps(props.plantilla) : null);
    if (showAnalisis && nextAnalisisRaw.trim() && !nextAnalisis) { setMsg("Pega una URL https:// válida para Análisis."); return; }
    if (showPlantilla && nextPlantillaRaw.trim() && !nextPlantilla) { setMsg("Pega una URL https:// válida para Plantilla."); return; }
    if (props.mode === "analisis" && !borrar && !nextAnalisisRaw.trim()) { setMsg("Pega la URL https:// del PDF."); return; }
    if (props.mode === "plantilla" && !borrar && !nextPlantillaRaw.trim()) { setMsg("Pega la URL https:// del Excel."); return; }
    const error = await props.onSave(nextAnalisis, nextPlantilla);
    if (error) setMsg(error);
  }
  return (
    <div className="ficha-modal" role="dialog" aria-modal="true" aria-label="Enlaces de Drive">
      <div className="ficha-modal-card">
        <h2>{props.mode === "ambos" ? "Editar enlaces" : props.mode === "analisis" ? "Enlace de Análisis" : "Enlace de Plantilla"}</h2>
        <p>Pega la URL https:// de Google Drive. El archivo debe estar restringido. No se sube ningún fichero desde aquí.</p>
        {showAnalisis ? <label>Análisis (PDF)<input value={analisis} onChange={(event) => setAnalisis(event.target.value)} placeholder="https://drive.google.com/file/d/…/view" /></label> : null}
        {showPlantilla ? <label>Plantilla (Excel)<input value={plantilla} onChange={(event) => setPlantilla(event.target.value)} placeholder="https://drive.google.com/file/d/…/view" /></label> : null}
        <div className="ficha-modal-actions">
          <button type="button" disabled={props.missing} onClick={() => void guardar(null)}>Guardar</button>
          {props.mode === "ambos" && props.analisis ? <button type="button" onClick={() => void guardar("analisis")}>Borrar Análisis</button> : null}
          {props.mode === "ambos" && props.plantilla ? <button type="button" onClick={() => void guardar("plantilla")}>Borrar Plantilla</button> : null}
          <button type="button" onClick={props.onClose}>Cancelar</button>
        </div>
        {msg ? <p>{msg}</p> : null}
      </div>
    </div>
  );
}