import { useState } from "react";
import { euroSigno } from "./cartera-chart";
import { fechaHorizonte } from "./detalle-model";
import { fecha, parseInput, pct } from "./format";
import { CAPITAL_BASE_EUR, capitalAportado, crecimientoFuente, objetivoCapital, pctDelObjetivo, rentabilidadSobreCapital, valorEnPrecio, type FuenteId, type PosicionObjetivo } from "./objetivo";
import type { Bundle, RadarItem } from "./types";
import { companyView } from "./view";

const EXTRA_KEY = "warren.capital.extra";
const FUENTES: { id: FuenteId; label: string; color: string }[] = [
  { id: "warren", label: "Warren", color: "#3DDC97" },
  { id: "tikr", label: "TIKR", color: "#56D3EC" },
  { id: "mixto", label: "Mixto", color: "#FFE14A" },
];

function readExtra(): number {
  const raw = localStorage.getItem(EXTRA_KEY);
  const value = raw === null ? 0 : Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function posiciones(bundle: Bundle, radar: RadarItem[], today: string): PosicionObjetivo[] {
  return bundle.companies.filter((company) => company.in_portfolio).map((company) => {
    const view = companyView(bundle, company.id, "warren", today);
    const item = radar.find((row) => row.company_id === company.id) ?? radar.find((row) => row.ticker.toUpperCase() === company.ticker.toUpperCase());
    const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
    const money = (price: number | null) => valorEnPrecio(view.shares, price, view.priceCurrency, units);
    return {
      ahora: view.valueEur,
      warren1: money(item?.target_1a_warren ?? item?.target_1a ?? null),
      tikr1: money(item?.target_1a_tikr ?? null),
      warren3: money(item?.target_3a_warren ?? item?.target_3a ?? null),
      tikr3: money(item?.target_3a_tikr ?? null),
    };
  });
}

export function ObjetivoPantalla(props: { bundle: Bundle; radar: RadarItem[]; today: string; valorHoy: number | null; onClose: () => void }) {
  const [extra, setExtra] = useState(readExtra);
  const [draft, setDraft] = useState(extra > 0 ? String(extra) : "");
  const capital = capitalAportado(extra);
  const rows = posiciones(props.bundle, props.radar, props.today);
  const valor = props.valorHoy;
  const logrado = rentabilidadSobreCapital(valor, capital);
  const columnas = [1, 2, 3] as const;
  function guardar() {
    const parsed = draft.trim() === "" ? 0 : parseInput(draft);
    if (parsed === null || parsed < 0) return;
    localStorage.setItem(EXTRA_KEY, String(parsed));
    setExtra(parsed);
  }
  return (
    <div className="obj-modal" role="dialog" aria-modal="true" aria-label="Objetivo">
      <div className="obj-top">
        <h2>Objetivo</h2>
        <button type="button" className="grafica-cerrar" onClick={props.onClose}>Cerrar</button>
      </div>
      <p className="obj-capital">Capital aportado <b>{euroSigno(capital)}</b></p>
      <p className="stamp">Base {euroSigno(CAPITAL_BASE_EUR)}. Lo que añadas se suma a la base y escala todos los objetivos. No cuenta como rentabilidad.</p>
      <label className="obj-extra">Aportación extra €
        <input inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={guardar} />
      </label>
      <p className="obj-hoy">A {fecha(props.today)}: {valor === null ? "sin valor" : euroSigno(valor)} {logrado === null ? "" : <b className={logrado >= 0 ? "up" : "down"}>{pct(logrado)}</b>} sobre el capital aportado.</p>
      <div className="obj-scroll">
        <table className="obj-tabla">
          <thead>
            <tr>
              <th>Tipo</th>
              {columnas.map((year) => <th key={year}>{year}a<span className="hzn">{fechaHorizonte(null, year, props.today)?.split(" · ")[1]}</span></th>)}
              <th>A hoy</th>
            </tr>
          </thead>
          <tbody>
            {FUENTES.map((fuente) => (
              <tr key={fuente.id}>
                <th style={{ color: fuente.color }}>{fuente.label}</th>
                {columnas.map((year) => {
                  const crecio = crecimientoFuente(rows, fuente.id, year);
                  const objetivo = objetivoCapital(crecio.ratio, capital);
                  const hecho = pctDelObjetivo(valor, objetivo);
                  return (
                    <td key={year}>
                      {objetivo === null ? null : <span className="serif">{euroSigno(objetivo)}</span>}
                      {hecho === null ? null : <span className="tasa">{pct(hecho)}</span>}
                      {hecho === null ? null : <span className="obj-bar"><i style={{ width: Math.min(100, Math.round(hecho * 100)) + "%", background: hecho >= 1 ? "#3DDC97" : fuente.color }} /></span>}
                      {crecio.pendientes > 0 && objetivo !== null ? <span className="stamp">{crecio.pendientes} sin objetivo</span> : null}
                    </td>
                  );
                })}
                <td>
                  {valor === null ? null : <span className="serif">{euroSigno(valor)}</span>}
                  {logrado === null ? null : <span className="tasa">{pct(logrado)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
