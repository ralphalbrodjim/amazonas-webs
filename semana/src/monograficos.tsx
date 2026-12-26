import { useEffect, useState } from "react";
import { colaFinanzas, colaMonograficos, entrarMonograficos, sesionMonograficos, type ColaOps } from "./monograficosDb";
import { etiquetaEstado, etiquetaFecha, moverCola, partirTemas, type AutorTema, type EstadoTema, type InformeTema, type Tema } from "./monograficosModel";
import { Highlightable } from "../../shared/Highlightable";
import { appDocumentUrl, readHighlightLink } from "../../shared/highlights/deeplink";
import { getHighlight } from "../../shared/highlights/api";

type ColaProps = {
  titulo: string;
  nota: string;
  migracion: string;
  autor: Exclude<AutorTema, "alberto">;
  autorEtiqueta: string;
  autorTitulo: string;
  cola: ColaOps;
};

export function ColaTemas(props: ColaProps & { onMissing?: () => void }) {
  const [rows, setRows] = useState<Tema[]>([]);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState("");
  const [titulo, setTitulo] = useState("");
  const [drag, setDrag] = useState<number | null>(null);
  const [abierto, setAbierto] = useState<Tema | null>(null);
  const [sesion, setSesion] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [pedirEntrada, setPedirEntrada] = useState(false);
  const partes = partirTemas(rows);
  const edita = !!sesion;

  async function pull() {
    const who = await sesionMonograficos();
    setSesion(who);
    const result = await props.cola.loadTemas();
    setMissing(result.missing);
    setMsg(result.error ?? "");
    setRows(result.rows);
    setListo(true);
  }

  useEffect(() => { void pull(); }, []);
  useEffect(() => {
    if (!listo) return;
    const link = readHighlightLink();
    const wanted = link.doc || "";
    const prefix = props.autor === "warren" ? "finanzas:" : "monografico:";
    const openId = wanted.startsWith(prefix) ? wanted.slice(prefix.length) : "";
    const found = openId ? rows.find((row) => row.id === openId) : null;
    if (found) setAbierto(found);
    else if (link.highlightId) {
      void getHighlight(link.highlightId).then((loaded) => {
        if (!loaded.row) return;
        if (!loaded.row.document_id.startsWith(prefix)) return;
        const id = loaded.row.document_id.slice(prefix.length);
        const row = rows.find((item) => item.id === id);
        if (row) setAbierto(row);
        else props.onMissing?.();
      });
    } else if (openId) props.onMissing?.();
  }, [listo, rows, props.autor]);

  async function crear() {
    const error = await props.cola.addTema(titulo);
    setMsg(error ?? "");
    if (!error) { setTitulo(""); await pull(); }
  }

  async function reordenar(from: number, to: number) {
    const next = moverCola(partes.cola, from, to);
    if (!next) return;
    const ordered = next.map((item, index) => ({ ...item, sort: index + 1 }));
    const informes = rows.filter((row) => row.estado === "informe_listo");
    setRows([...ordered, ...informes]);
    const error = await props.cola.saveTemaOrder(next);
    setMsg(error ?? "");
    if (error) await pull();
  }

  async function fecha(row: Tema, value: string) {
    const fecha_deseada = value || null;
    setRows((current) => current.map((item) => item.id === row.id ? { ...item, fecha_deseada } : item));
    const error = await props.cola.saveFechaDeseada(row.id, fecha_deseada);
    setMsg(error ?? "");
    if (error) await pull();
  }

  async function estado(row: Tema, value: EstadoTema) {
    setRows((current) => current.map((item) => item.id === row.id ? { ...item, estado: value } : item));
    const error = await props.cola.saveEstadoTema(row.id, value);
    setMsg(error ?? "");
    if (error) await pull();
  }

  if (abierto) return <Informe tema={abierto} autor={props.autor} onClose={() => setAbierto(null)} />;

  return (
    <section className="mono">
      <h2>{props.titulo}</h2>
      <p className="mono-nota">{props.nota}</p>
      {missing ? <p className="mono-aviso">La cola se guarda al aplicar {props.migracion}.</p> : null}
      {edita ? (
        <div className="mono-add">
          <input aria-label="Tema nuevo" value={titulo} placeholder="Nuevo tema" onChange={(event) => setTitulo(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void crear(); }} />
          <button type="button" onClick={() => void crear()}>Añadir</button>
        </div>
      ) : null}
      <ol className="mono-cola">
        {partes.cola.map((row, index) => (
          <li
            key={row.id}
            className={index < 2 ? "proxima" : ""}
            draggable={edita}
            onDragStart={() => { if (edita) setDrag(index); }}
            onDragOver={(event) => { if (edita) event.preventDefault(); }}
            onDrop={() => { if (edita && drag !== null) void reordenar(drag, index); setDrag(null); }}
          >
            <div className="mono-linea">
              <span className="mono-pos">{index + 1}</span>
              <button type="button" className="mono-titulo" onClick={() => setAbierto(row)}>{row.titulo}</button>
              <span className={"mono-who " + row.added_by} title={row.added_by === props.autor ? props.autorTitulo : "Añadido por Alberto"}>{row.added_by === props.autor ? props.autorEtiqueta : "👤 Alberto"}</span>
            </div>
            {index < 2 ? <em className="mono-prox">Próximos informes de la semana</em> : null}
            {edita ? (
              <>
                <label className="mono-fecha">
                  Fecha deseada
                  <input type="date" aria-label={"Fecha deseada de " + row.titulo} value={row.fecha_deseada ?? ""} onChange={(event) => void fecha(row, event.target.value)} />
                  <span>{etiquetaFecha(row.fecha_deseada)}</span>
                </label>
                <div className="mono-acciones">
                  <select aria-label={"Estado de " + row.titulo} value={row.estado} onChange={(event) => void estado(row, event.target.value as EstadoTema)}>
                    <option value="pendiente">Pendiente</option>
                    <option value="en_preparacion">En preparación</option>
                    <option value="informe_listo">Informe listo</option>
                  </select>
                  <button type="button" aria-label={"Subir " + row.titulo} disabled={index === 0} onClick={() => void reordenar(index, index - 1)}>↑</button>
                  <button type="button" aria-label={"Bajar " + row.titulo} disabled={index === partes.cola.length - 1} onClick={() => void reordenar(index, index + 1)}>↓</button>
                  <button type="button" className="mono-quitar" onClick={() => void props.cola.removeTema(row.id).then(() => pull())}>Quitar</button>
                </div>
              </>
            ) : (
              <p className="mono-fecha">{etiquetaEstado(row.estado)} <span>Fecha deseada {etiquetaFecha(row.fecha_deseada)}</span></p>
            )}
          </li>
        ))}
      </ol>
      {listo && partes.cola.length === 0 && !missing ? <p className="mono-nota">{edita ? "Todavía no hay temas. Añade el primero cuando quieras." : "Todavía no hay temas."}</p> : null}
      <h3>Informes</h3>
      {!listo ? null : partes.informes.length === 0 ? <p className="mono-nota">Todavía no hay informes.</p> : (
        <ul className="mono-informes">
          {partes.informes.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setAbierto(row)}>
                <b>{row.titulo}</b>
                <span>{etiquetaFecha(row.informe?.fecha || row.fecha_deseada)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {listo && !edita ? (pedirEntrada ? <Entrada onDone={pull} /> : <button type="button" className="mono-editar" onClick={() => setPedirEntrada(true)}>Entrar para editar</button>) : null}
      {msg ? <p className="mono-aviso">{msg}</p> : null}
    </section>
  );
}

function Entrada(props: { onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <form className="mono-entrada" onSubmit={(event) => {
      event.preventDefault();
      void entrarMonograficos(email, password).then(async (error) => {
        setMsg(error ?? "");
        if (!error) await props.onDone();
      });
    }}>
      <input type="email" aria-label="Correo" placeholder="Correo" value={email} onChange={(event) => setEmail(event.target.value)} />
      <input type="password" aria-label="Contraseña" placeholder="Contraseña" value={password} onChange={(event) => setPassword(event.target.value)} />
      <button type="submit">Entrar</button>
      {msg ? <p className="mono-aviso">{msg}</p> : <p className="mono-nota">Entra para guardar temas en tu cuenta.</p>}
    </form>
  );
}

function Informe(props: { tema: Tema; autor: ColaProps["autor"]; onClose: () => void }) {
  const informe = props.tema.informe;
  const finanzas = props.autor === "warren";
  const docId = (finanzas ? "finanzas:" : "monografico:") + props.tema.id;
  return (
    <section className="mono mono-informe">
      <button type="button" className="mono-volver" onClick={props.onClose}>← Volver</button>
      <p className="mono-kicker">{etiquetaEstado(props.tema.estado)} · Fecha deseada {etiquetaFecha(props.tema.fecha_deseada)}</p>
      <Highlightable
        appId={finanzas ? "warren" : "ateneo"}
        appName={finanzas ? "Warren" : "Ateneo"}
        documentId={docId}
        documentName={informe?.titulo || props.tema.titulo}
        documentUrl={appDocumentUrl("semana", { doc: docId }, finanzas ? "#finanzas" : "#monograficos")}
      >
        <h2>{informe?.titulo || props.tema.titulo}</h2>
        <p className="mono-cuando">{etiquetaFecha(informe?.fecha || null)}</p>
        {informe ? <Cuerpo informe={informe} /> : <p className="mono-nota">Todavía no hay informe de este tema.</p>}
      </Highlightable>
    </section>
  );
}

function Cuerpo(props: { informe: InformeTema }) {
  const informe = props.informe;
  return (
    <div className="mono-cuerpo">
      {informe.resumen ? <p className="mono-resumen">{informe.resumen}</p> : null}
      {informe.secciones.map((item) => (
        <article key={item.titulo + item.texto.slice(0, 24)}>
          {item.titulo ? <h3>{item.titulo}</h3> : null}
          {item.texto ? <p>{item.texto}</p> : null}
        </article>
      ))}
      {informe.fotos.length ? (
        <article>
          <h3>Fotos</h3>
          <div className="mono-fotos">
            {informe.fotos.map((foto) => (
              <figure key={foto.url}>
                <img src={foto.url} alt={foto.pie || "Foto del informe"} />
                {foto.pie ? <figcaption>{foto.pie}</figcaption> : null}
                {foto.fuente ? <small>{foto.fuente}</small> : null}
              </figure>
            ))}
          </div>
        </article>
      ) : null}
      {informe.enlaces.length ? <article><h3>Enlaces</h3><ul>{informe.enlaces.map((item) => <li key={item.url}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.titulo || item.url}</a></li>)}</ul></article> : null}
      {informe.libros.length ? <article><h3>Libros</h3><ul>{informe.libros.map((item) => <li key={item.titulo}>{obra(item.titulo, item.autor, item.anio, item.enlace)}</li>)}</ul></article> : null}
      {informe.peliculas.length ? <article><h3>Películas</h3><ul>{informe.peliculas.map((item) => <li key={item.titulo}>{obra(item.titulo, item.director, item.anio, item.enlace)}</li>)}</ul></article> : null}
      {informe.documentales.length ? <article><h3>Documentales</h3><ul>{informe.documentales.map((item) => <li key={item.titulo}>{obra(item.titulo, item.director, item.anio, item.enlace)}</li>)}</ul></article> : null}
      {informe.fuentes.length ? <article><h3>Fuentes</h3><ul>{informe.fuentes.map((item) => <li key={item}>{item}</li>)}</ul></article> : null}
    </div>
  );
}

function obra(titulo: string, quien: string, anio: number | null, enlace: string) {
  const texto = [titulo, quien, anio ? String(anio) : ""].filter(Boolean).join(" · ");
  return enlace ? <a href={enlace} target="_blank" rel="noopener noreferrer">{texto}</a> : texto;
}

export function Monograficos(props: { onMissing?: () => void }) {
  return (
    <ColaTemas
      onMissing={props.onMissing}
      titulo="Monográficos"
      nota="Don Ateneo escribe dos informes por semana, los de las posiciones 1 y 2. 👤 Alberto · 🎭 Don Ateneo."
      migracion="supabase/migrations/20261205200000_semana_monograficos.sql"
      autor="ateneo"
      autorEtiqueta="🎭 Don Ateneo"
      autorTitulo="Propuesto por Don Ateneo"
      cola={colaMonograficos}
    />
  );
}

export function Finanzas(props: { onMissing?: () => void }) {
  return (
    <ColaTemas
      onMissing={props.onMissing}
      titulo="Finanzas"
      nota="Warren escribe dos informes por semana, los de las posiciones 1 y 2. 👤 Alberto · 💼 Warren."
      migracion="supabase/migrations/20261205210000_semana_finanzas.sql"
      autor="warren"
      autorEtiqueta="💼 Warren"
      autorTitulo="Propuesto por Warren"
      cola={colaFinanzas}
    />
  );
}
