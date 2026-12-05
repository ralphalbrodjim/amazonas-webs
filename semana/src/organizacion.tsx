import { useRef } from "react";
import { CabeceraFija } from "./cabeceraFija";
import { madridToday, mondayIndex } from "./dates";
import { getOrganizacionSemana } from "./liveContent";
import { DIAS, JEFES, tareasFijas, textoCelda } from "./organizacionModel";

export function Organizacion() {
  const celdas = getOrganizacionSemana();
  const hoyDia = DIAS[mondayIndex(madridToday())]?.id;
  const scrollRef = useRef<HTMLDivElement>(null);
  const cabecera = (
    <tr>
      <th className="org-jefe">Jefe</th>
      {DIAS.map((dia) => <th key={dia.id} className={dia.id === hoyDia ? "org-hoy" : ""}>{dia.label}{dia.id === hoyDia ? <em className="hoy-badge">HOY</em> : null}</th>)}
    </tr>
  );
  return (
    <section>
      <div className="kicker">Organización</div>
      <h2>Organización semana</h2>
      <CabeceraFija scrollRef={scrollRef}>
        <table className="org-table">
          <thead>{cabecera}</thead>
        </table>
      </CabeceraFija>
      <div className="org-scroll" ref={scrollRef}>
        <table className="org-table">
          <thead>{cabecera}</thead>
          <tbody>
            {JEFES.map((jefe) => (
              <tr key={jefe.id}>
                <th className="org-jefe" scope="row" aria-label={jefe.nombre + ", " + jefe.area}>
                  <span className="org-chip" title={jefe.nombre + " · " + jefe.area}>
                    <span aria-hidden="true">{jefe.icono}</span>
                    <span className="org-nombre">
                      <b className="org-largo">{jefe.nombre}</b>
                      <b className="org-corto">{jefe.corto}</b>
                      <small>{jefe.area}</small>
                    </span>
                  </span>
                </th>
                {DIAS.map((dia) => {
                  const texto = textoCelda(celdas, jefe.id, dia.id);
                  const fijas = tareasFijas(jefe.id, dia.id);
                  return (
                    <td key={dia.id} className={dia.id === hoyDia ? "org-hoy" : ""}>
                      {fijas.length ? (
                        <span className="org-fijas">
                          {fijas.map((fija) => (
                            <span key={fija.hora + fija.tarea} className="org-fija"><b>{fija.hora}</b><small>{fija.tarea}</small></span>
                          ))}
                        </span>
                      ) : null}
                      {texto ? texto : fijas.length ? null : <span className="org-empty">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
