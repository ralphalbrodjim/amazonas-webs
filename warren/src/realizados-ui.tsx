import { useEffect, useState } from "react";
import { loadAnnualReturns, loadCapitalAportado, loadIsOwner, loadRealizados, saveAnnualReturn } from "./db";
import {
  aniosVisibles, cagrDe, centimos, euroCentimos, pctPuntos, pesoTexto, porAnio, porEmpresaDeAnio, rentabilidadTotal, textoPct, tituloCagr, parsePctInput,
  type AnioRealizado, type ClaveRentabilidad, type Realizado, type RentabilidadAnual,
} from "./realizados";

const TRIMESTRES = ["1T", "2T", "3T", "4T"];
const COLOR: Record<string, string> = { "1T": "#00D9DF", "2T": "#43A5FF", "3T": "#C47AFF", "4T": "#FFD740" };
const CLAVES: { clave: ClaveRentabilidad; kind: "ibkr" | "sp" | "nq"; label: string }[] = [
  { clave: "ibkrPct", kind: "ibkr", label: "Mi rentab." },
  { clave: "sp500Pct", kind: "sp", label: "S&P 500" },
  { clave: "nasdaqPct", kind: "nq", label: "Nasdaq" },
];

export function RealizadosPantalla(props: { onClose: () => void; capital?: number }) {
  const [rows, setRows] = useState<Realizado[]>([]);
  const [returns, setReturns] = useState<RentabilidadAnual[]>([]);
  const [capital, setCapital] = useState<number | null>(props.capital ?? null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [returnsListos, setReturnsListos] = useState(false);
  const [owner, setOwner] = useState(false);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (props.capital !== undefined) setCapital(props.capital);
  }, [props.capital]);
  useEffect(() => {
    let stop = false;
    void loadRealizados().then((loaded) => {
      if (stop) return;
      setRows(loaded.rows);
      setAviso(loaded.missing ? "Falta la tabla de realizados." : loaded.error);
      setListo(true);
    });
    void loadAnnualReturns().then((loaded) => {
      if (stop) return;
      setReturns(loaded.rows);
      setReturnsListos(!loaded.missing && !loaded.error);
      if (loaded.missing) setAviso((current) => current ?? "Falta la tabla de rentabilidades anuales.");
      else if (loaded.error) setAviso((current) => current ?? loaded.error);
    });
    void loadIsOwner().then((value) => { if (!stop) setOwner(value); });
    if (props.capital === undefined) void loadCapitalAportado().then((value) => { if (!stop) setCapital(value); });
    return () => { stop = true; };
  }, [props.capital]);
  return (
    <RealizadosCuerpo
      rows={rows}
      returns={returns}
      capital={capital}
      aviso={aviso}
      listo={listo}
      owner={owner && returnsListos}
      editing={editing}
      onClose={props.onClose}
      onToggleEdit={() => setEditing((value) => !value)}
      onSaved={(row) => setReturns((current) => current.filter((item) => item.year !== row.year).concat(row).sort((a, b) => a.year - b.year))}
    />
  );
}

export function RealizadosCuerpo(props: {
  rows: Realizado[];
  returns: RentabilidadAnual[];
  capital: number | null;
  aviso: string | null;
  listo: boolean;
  owner: boolean;
  editing: boolean;
  onClose: () => void;
  onToggleEdit: () => void;
  onSaved: (row: RentabilidadAnual) => void;
}) {
  const [anioSeleccionado, setAnioSeleccionado] = useState<number | null>(null);
  const years = porAnio(props.rows);
  const byYear = new Map(years.map((year) => [year.anio, year]));
  const byReturn = new Map(props.returns.map((row) => [row.year, row]));
  const visible = aniosVisibles(years.map((year) => year.anio), props.returns.map((row) => row.year));
  const companies = porEmpresaDeAnio(props.rows, anioSeleccionado);
  const maxYear = Math.max(1, ...years.map((year) => year.total));
  const maxCompany = Math.max(1, ...companies.map((company) => company.total));
  const total = centimos(props.rows) / 100;
  const totalEmpresas = anioSeleccionado === null ? total : (byYear.get(anioSeleccionado)?.total ?? 0);
  const rent = rentabilidadTotal(total, props.capital ?? Number.NaN);
  return (
    <div className="rea-screen" role="dialog" aria-modal="true" aria-label="Euros realizados">
      <div className="rea-sheet">
        <div className="rea-top">
          <button type="button" className="rea-cerrar" onClick={props.onClose} aria-label="Cerrar">×</button>
        </div>
        <header className="rea-headcard">
          <div>
            <h2>€ realizados</h2>
            <p>Ventas y dividendos cobrados (total acumulado).</p>
          </div>
          <div className="rea-totalbox">
            <span>Total cobrado</span>
            <b>{euroCentimos(total)}</b>
          </div>
        </header>
        <div className="rea-kpis">
          <article className="rea-kpi">
            <div className="rea-kpi-label"><IconoMonedas />Ventas + Dividendos</div>
            <b>{euroCentimos(total)}</b>
          </article>
          <article className="rea-kpi">
            <div className="rea-kpi-label"><IconoInversion />Inversión inicial</div>
            <b>{props.capital === null ? "\u2014" : euroCentimos(props.capital)}</b>
          </article>
          <article className="rea-kpi">
            <div className="rea-kpi-label"><IconoBarras />Rentabilidad total</div>
            <PastillaPct kind="kpi" value={rent} />
          </article>
        </div>
        {props.aviso ? <p className="rea-msg">{props.aviso}</p> : null}
        {props.listo && !props.owner && props.rows.length === 0 && visible.length === 0 && !props.aviso ? <p className="rea-empty">Todavía no hay realizados.</p> : null}
        {visible.length > 0 || (props.owner && props.listo) ? (
          <>
            <article className="rea-card">
              <h3>
                Por año
                {props.owner ? <button type="button" className="rea-edit" aria-expanded={props.editing} onClick={props.onToggleEdit}>{props.editing ? "Ocultar" : "Editar"}</button> : null}
              </h3>
              {visible.length === 0 ? <p className="rea-empty">Todavía no hay años para mostrar.</p> : null}
              {visible.length > 0 ? <div className="rea-anios-wrap">
                <div className="rea-anios" role="table" aria-label="Realizados por año">
                  <div className="rea-head" role="row">
                    <span role="columnheader">Año</span>
                    <span role="columnheader">Realizado<span>(Ventas + Div.)</span></span>
                    <span role="columnheader">Peso</span>
                    <span role="columnheader">Mi rentab.</span>
                    <span role="columnheader">S&P 500</span>
                    <span role="columnheader">Nasdaq</span>
                  </div>
                  {visible.map((year) => {
                    const hecho = byYear.get(year);
                    const rentab = byReturn.get(year);
                    const amount = hecho?.total ?? 0;
                    const seleccionado = anioSeleccionado === year;
                    return (
                      <button
                        type="button"
                        className={"rea-line" + (seleccionado ? " selected" : "")}
                        key={year}
                        aria-pressed={seleccionado}
                        aria-label={(seleccionado ? "Quitar filtro de " : "Ver empresas de ") + year}
                        onClick={() => setAnioSeleccionado(seleccionado ? null : year)}
                      >
                        <span className="rea-year"><b>{year}</b><BarraTrimestres year={hecho} max={maxYear} /></span>
                        <span><Pastilla kind="real">{euroCentimos(amount)}</Pastilla></span>
                        <span><Pastilla kind="peso">{pesoTexto(amount, total)}</Pastilla></span>
                        {CLAVES.map((column) => (
                          <span key={column.clave}><PastillaPct kind={column.kind} value={rentab?.[column.clave] ?? null} /></span>
                        ))}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className={"rea-total" + (anioSeleccionado === null ? " selected" : "")}
                    aria-pressed={anioSeleccionado === null}
                    aria-label="Ver empresas de todos los años"
                    onClick={() => setAnioSeleccionado(null)}
                  >
                    <span>Total</span>
                    <span><Pastilla kind="real">{euroCentimos(total)}</Pastilla></span>
                    <span><Pastilla kind="peso">{total > 0 ? "100,0 %" : "\u2014"}</Pastilla></span>
                    <span className="rea-dash">{"\u2014"}</span>
                    <span className="rea-dash">{"\u2014"}</span>
                    <span className="rea-dash">{"\u2014"}</span>
                  </button>
                  <div className="rea-cagr" role="row">
                    <span className="rea-cagr-title" role="cell"><IconoBarras />{tituloCagr(props.returns)}</span>
                    {CLAVES.map((column) => (
                      <span role="cell" key={column.clave}><PastillaPct kind={column.kind} value={cagrDe(props.returns, column.clave)} /></span>
                    ))}
                  </div>
                </div>
              </div> : null}
            </article>
            {visible.length > 0 ? <p className="rea-leyenda">{TRIMESTRES.map((quarter) => <span key={quarter}><i style={{ background: COLOR[quarter] }} />{quarter}</span>)}</p> : null}
            {props.editing ? <EditorRentabilidades years={visible} returns={props.returns} onSaved={props.onSaved} /> : null}
          </>
        ) : null}
        {companies.length > 0 || anioSeleccionado !== null ? (
          <article className="rea-card">
            <h3>
              <span>Por empresa{anioSeleccionado === null ? "" : " · " + anioSeleccionado}</span>
              {anioSeleccionado !== null ? <button type="button" className="rea-edit" onClick={() => setAnioSeleccionado(null)}>Ver todos</button> : null}
            </h3>
            {companies.length === 0 ? <p className="rea-empty">Sin empresas realizadas en {anioSeleccionado}.</p> : null}
            {companies.map((company) => (
              <div key={company.nombre} className="rea-company">
                <div className="rea-name">
                  <b>{company.nombre}</b>
                  <span className="rea-company-sum">{euroCentimos(company.total)} <span>· {pesoTexto(company.total, totalEmpresas)}</span></span>
                </div>
                <div className="rea-track">
                  {company.venta > 0 ? <i style={{ width: (company.venta / maxCompany) * 100 + "%", background: "#00D9DF" }} /> : null}
                  {company.dividendo > 0 ? <i style={{ width: (company.dividendo / maxCompany) * 100 + "%", background: "#FFD740" }} /> : null}
                </div>
                <p>{company.venta > 0 ? euroCentimos(company.venta) + " ventas" : ""}{company.venta > 0 && company.dividendo > 0 ? " · " : ""}{company.dividendo > 0 ? euroCentimos(company.dividendo) + " div." : ""}</p>
              </div>
            ))}
          </article>
        ) : null}
      </div>
    </div>
  );
}

function BarraTrimestres(props: { year: AnioRealizado | undefined; max: number }) {
  const quarters = props.year?.trimestres ?? [];
  return (
    <span className="rea-qtrack" aria-hidden="true">
      {quarters.map((quarter) => {
        const amount = quarter.venta + quarter.dividendo;
        if (!(amount > 0) || !(props.max > 0)) return null;
        return <i key={quarter.trimestre} style={{ width: (amount / props.max) * 100 + "%", background: COLOR[quarter.trimestre] ?? "#fff" }} />;
      })}
    </span>
  );
}

function Pastilla(props: { kind: string; children: string }) {
  return <span className={"rea-pill " + props.kind}>{props.children}</span>;
}

function PastillaPct(props: { kind: string; value: number | null }) {
  if (props.value === null || !Number.isFinite(props.value)) return <span className="rea-dash">{"\u2014"}</span>;
  return <span className={"rea-pill " + props.kind + (props.value < 0 ? " neg" : "")}>{pctPuntos(props.value)}</span>;
}

type Borrador = {
  key: string;
  year: string;
  ibkr: string;
  sp: string;
  nq: string;
  closed: boolean;
  nuevo: boolean;
  saving: boolean;
  error: string | null;
  ok: boolean;
};

function borradorDe(row: RentabilidadAnual | undefined, year: number, nuevo: boolean): Borrador {
  return {
    key: nuevo ? "nuevo-" + year + "-" + Math.random().toString(36).slice(2, 7) : "y" + year,
    year: String(year),
    ibkr: textoPct(row?.ibkrPct ?? null),
    sp: textoPct(row?.sp500Pct ?? null),
    nq: textoPct(row?.nasdaqPct ?? null),
    closed: row?.closed ?? false,
    nuevo,
    saving: false,
    error: null,
    ok: false,
  };
}

function EditorRentabilidades(props: { years: number[]; returns: RentabilidadAnual[]; onSaved: (row: RentabilidadAnual) => void }) {
  const byReturn = new Map(props.returns.map((row) => [row.year, row]));
  const [drafts, setDrafts] = useState<Borrador[]>(() => props.years.map((year) => borradorDe(byReturn.get(year), year, false)));
  function patch(key: string, change: Partial<Borrador>) {
    setDrafts((current) => current.map((draft) => draft.key === key ? { ...draft, ok: false, ...change } : draft));
  }
  async function guardar(draft: Borrador) {
    const year = Number(draft.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      patch(draft.key, { error: "El año tiene que estar entre 2000 y 2100." });
      return;
    }
    const ibkr = parsePctInput(draft.ibkr);
    const sp = parsePctInput(draft.sp);
    const nq = parsePctInput(draft.nq);
    if (!ibkr.ok || !sp.ok || !nq.ok) {
      patch(draft.key, { error: "Escribe un porcentaje o deja el campo vacío." });
      return;
    }
    patch(draft.key, { saving: true, error: null });
    const row: RentabilidadAnual = { year, ibkrPct: ibkr.value, sp500Pct: sp.value, nasdaqPct: nq.value, closed: draft.closed };
    const error = await saveAnnualReturn(row);
    if (error) patch(draft.key, { saving: false, error });
    else {
      patch(draft.key, { saving: false, ok: true, nuevo: false, error: null });
      props.onSaved(row);
    }
  }
  return (
    <section className="rea-editor" aria-label="Editar rentabilidades anuales">
      <h3>Rentabilidades anuales</h3>
      <p>IBKR, S&P 500 y Nasdaq, en porcentaje. Vacío es un dato que todavía no existe. El CAGR solo usa los años cerrados.</p>
      {drafts.map((draft) => (
        <div className="rea-draft" key={draft.key}>
          <label>Año
            <input inputMode="numeric" value={draft.year} readOnly={!draft.nuevo} aria-label={"Año " + draft.year} onChange={(event) => patch(draft.key, { year: event.target.value })} />
          </label>
          <label>Mi rentab.
            <input inputMode="decimal" value={draft.ibkr} placeholder="—" aria-label={"IBKR " + draft.year} onChange={(event) => patch(draft.key, { ibkr: event.target.value })} />
          </label>
          <label>S&P 500
            <input inputMode="decimal" value={draft.sp} placeholder="—" aria-label={"S&P 500 " + draft.year} onChange={(event) => patch(draft.key, { sp: event.target.value })} />
          </label>
          <label>Nasdaq
            <input inputMode="decimal" value={draft.nq} placeholder="—" aria-label={"Nasdaq " + draft.year} onChange={(event) => patch(draft.key, { nq: event.target.value })} />
          </label>
          <div className="rea-draft-actions">
            <label>Estado
              <select value={draft.closed ? "cerrado" : "abierto"} aria-label={"Estado " + draft.year} onChange={(event) => patch(draft.key, { closed: event.target.value === "cerrado" })}>
                <option value="abierto">Abierto</option>
                <option value="cerrado">Cerrado</option>
              </select>
            </label>
            <button type="button" className="rea-save" disabled={draft.saving} onClick={() => void guardar(draft)}>{draft.saving ? "Guardando" : "Guardar"}</button>
            {draft.ok ? <span className="rea-ok">Guardado</span> : null}
          </div>
          {draft.error ? <p className="rea-error">{draft.error}</p> : null}
        </div>
      ))}
      <button type="button" className="rea-add" onClick={() => {
        const next = Math.max(2000, ...drafts.map((draft) => Number(draft.year) || 0)) + 1;
        setDrafts((current) => current.concat(borradorDe(undefined, Math.min(next, 2100), true)));
      }}>Añadir año</button>
    </section>
  );
}

function IconoMonedas() {
  return (
    <svg className="rea-icon" viewBox="0 0 32 32" aria-hidden="true">
      <ellipse cx="16" cy="9" rx="9" ry="3.6" fill="#FFE57A" />
      <path d="M7 9.2v4.2c0 2 4 3.6 9 3.6s9-1.6 9-3.6V9.2c0 2-4 3.6-9 3.6s-9-1.6-9-3.6z" fill="#E2B000" />
      <ellipse cx="16" cy="15" rx="9" ry="3.6" fill="#FFD740" />
      <path d="M7 15.2v4.2c0 2 4 3.6 9 3.6s9-1.6 9-3.6v-4.2c0 2-4 3.6-9 3.6s-9-1.6-9-3.6z" fill="#C89600" />
      <ellipse cx="16" cy="21.4" rx="9" ry="3.6" fill="#FFE57A" />
    </svg>
  );
}

function IconoInversion() {
  return (
    <svg className="rea-icon" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="11" fill="none" stroke="#B6FF4A" strokeWidth="2" />
      <ellipse cx="16" cy="13" rx="6" ry="2.4" fill="#E8FF9A" />
      <path d="M10 13.2v3.2c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-3.2c0 1.4-2.7 2.5-6 2.5s-6-1.1-6-2.5z" fill="#7CDB2F" />
      <ellipse cx="16" cy="18" rx="6" ry="2.4" fill="#C6FF5A" />
      <circle cx="16" cy="16" r="2.1" fill="#F4FFD2" />
    </svg>
  );
}

function IconoBarras() {
  return (
    <svg className="rea-icon" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="5" y="18" width="5.5" height="8" rx="1.3" fill="#00D9DF" />
      <rect x="13.2" y="12" width="5.5" height="14" rx="1.3" fill="#00E5A0" />
      <rect x="21.4" y="6" width="5.5" height="20" rx="1.3" fill="#7CFFEA" />
    </svg>
  );
}
