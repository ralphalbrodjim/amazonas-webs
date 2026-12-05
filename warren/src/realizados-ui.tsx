import { useEffect, useState } from "react";
import { loadRealizados } from "./db";
import { centimos, euroCentimos, nombreEmpresa, ordenPorFecha, pesoTexto, porAnio, porEmpresa, sumaTipo, type Realizado } from "./realizados";

const TRIMESTRES = ["1T", "2T", "3T", "4T"];
const COLOR: Record<string, string> = { "1T": "#56D3EC", "2T": "#479AFF", "3T": "#C084FC", "4T": "#FFE14A" };

export function RealizadosPantalla(props: { onClose: () => void }) {
  const [rows, setRows] = useState<Realizado[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    void loadRealizados().then((loaded) => {
      if (stop) return;
      setRows(loaded.rows);
      setAviso(loaded.missing ? "Falta la tabla de realizados." : loaded.error);
    });
    return () => { stop = true; };
  }, []);
  const years = porAnio(rows);
  const companies = porEmpresa(rows);
  const maxYear = Math.max(1, ...years.map((year) => year.total));
  const maxCompany = Math.max(1, ...companies.map((company) => company.total));
  const ventas = sumaTipo(rows, "venta");
  const dividendos = sumaTipo(rows, "dividendo");
  const total = centimos(rows) / 100;
  const importe = (valor: number) => <span className="rea-importe">{euroCentimos(valor)} <span className="rea-peso">· {pesoTexto(valor, total)}</span></span>;
  return (
    <div className="obj-modal" role="dialog" aria-modal="true" aria-label="Euros realizados">
      <div className="obj-top">
        <button type="button" className="grafica-cerrar" onClick={props.onClose} aria-label="Cerrar">×</button>
      </div>
      <header className="obj-head">
        <div>
          <h2>€ realizados</h2>
          <p>Ventas y dividendos ya cobrados.</p>
        </div>
        <div className="obj-pill">
          <span>Total</span>
          <b>{euroCentimos(centimos(rows) / 100)}</b>
        </div>
      </header>
      <div className="obj-sum">
        <div><span>Ventas</span><b>{euroCentimos(ventas)}</b></div>
        <div><span>Dividendos</span><b>{euroCentimos(dividendos)}</b></div>
        {years.map((year) => <div key={year.anio}><span>{year.anio}</span><b>{euroCentimos(year.total)}</b></div>)}
      </div>
      {aviso ? <p className="obj-msg">{aviso}</p> : null}
      {rows.length === 0 && !aviso ? <p className="stamp">Todavía no hay realizados.</p> : null}
      {years.length > 0 ? (
        <article className="obj-block hist">
          <b>Por año</b>
          {years.map((year) => (
            <div key={year.anio} className="rea-row">
              <span>{year.anio}</span>
              <div className="rea-track" title={euroCentimos(year.total)}>
                {year.trimestres.map((quarter) => (
                  <i key={quarter.trimestre} style={{ width: ((quarter.venta + quarter.dividendo) / maxYear) * 100 + "%", background: COLOR[quarter.trimestre] ?? "#fff" }} />
                ))}
              </div>
              <b>{importe(year.total)}</b>
            </div>
          ))}
          <p className="rea-leyenda">{TRIMESTRES.map((quarter) => <span key={quarter}><i style={{ background: COLOR[quarter] }} />{quarter}</span>)}</p>
        </article>
      ) : null}
      {companies.length > 0 ? (
        <article className="obj-block hist">
          <b>Por empresa</b>
          {companies.map((company) => (
            <div key={company.nombre} className="rea-company">
              <div className="rea-name"><b>{company.nombre}</b>{importe(company.total)}</div>
              <div className="rea-track">
                {company.venta > 0 ? <i style={{ width: (company.venta / maxCompany) * 100 + "%", background: "#56D3EC" }} /> : null}
                {company.dividendo > 0 ? <i style={{ width: (company.dividendo / maxCompany) * 100 + "%", background: "#FFE14A" }} /> : null}
              </div>
              <p>{company.venta > 0 ? euroCentimos(company.venta) + " ventas" : ""}{company.venta > 0 && company.dividendo > 0 ? " · " : ""}{company.dividendo > 0 ? euroCentimos(company.dividendo) + " div." : ""}</p>
            </div>
          ))}
        </article>
      ) : null}
      {rows.length > 0 ? (
        <div className="rea-table">
          <table>
            <thead><tr><th>Fecha</th><th>Empresa</th><th>Tipo</th><th>Beneficio</th></tr></thead>
            <tbody>
              {ordenPorFecha(rows).map((row) => (
                <tr key={row.id}>
                  <td>{row.trimestre} {row.anio}</td>
                  <td>{nombreEmpresa(row.empresa)}</td>
                  <td>{row.tipo === "dividendo" ? "Dividendo" : "Venta"}</td>
                  <td>{euroCentimos(row.beneficioEur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
