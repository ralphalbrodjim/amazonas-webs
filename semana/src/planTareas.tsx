import { useEffect, useState, type FormEvent } from "react";
import { IconoAsistente, IconoCalendario, IconoEnlace, IconoEstado, IconoInfo, IconoRed, IconoReloj } from "./planIconos";
import { crearFlexible, cargarPlan, guardarInstancia, vigilarPlan } from "./planTareasDb";
import {
  ESTADOS,
  cambiosInstancia,
  filasFlexibles,
  filasSemana,
  madridMonday,
  nuevaFlexible,
  type EstadoGuardado,
  type FilaTarea,
  type GrupoDia,
  type Instancia,
  type Plantilla,
} from "./planTareasModel";

type Editor = {
  instanceId: string;
  status: EstadoGuardado;
  comments: string;
  resultUrl: string;
  flexible: boolean;
};

const OPCIONES: EstadoGuardado[] = ["pendiente", "en_curso", "completada", "no_asignada"];

export function PlanTareas() {
  const [now, setNow] = useState(() => new Date());
  const [plantillas, setPlantillas] = useState<Plantilla[]>([]);
  const [instancias, setInstancias] = useState<Instancia[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [anadiendo, setAnadiendo] = useState(false);
  const [nuevaAsistente, setNuevaAsistente] = useState("");
  const [nuevaTexto, setNuevaTexto] = useState("");
  const [nuevaEstado, setNuevaEstado] = useState<"pendiente" | "en_curso">("pendiente");
  const lunes = madridMonday(now);
  const dias = filasSemana(plantillas, instancias, lunes, now);
  const flexibles = filasFlexibles(plantillas, instancias, now);
  const dueno = Boolean(userId && plantillas.some((item) => item.owner_id === userId));
  const plantillasFlex = plantillas.filter((item) => item.is_active && item.is_flexible).sort((a, b) => a.sort_order - b.sort_order);

  useEffect(() => {
    let activo = true;
    async function pull() {
      const resultado = await cargarPlan(lunes);
      if (!activo) return;
      if (!resultado.error) {
        setPlantillas(resultado.plantillas);
        setInstancias(resultado.instancias);
      }
      setUserId(resultado.userId);
      setError(resultado.error ?? "");
      setLoading(false);
    }
    void pull();
    const parar = vigilarPlan(() => { void pull(); });
    const reloj = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      activo = false;
      parar();
      window.clearInterval(reloj);
    };
  }, [lunes]);

  function abrir(fila: FilaTarea) {
    if (!dueno || !fila.instanceId || !fila.almacenado) return;
    setAnadiendo(false);
    setAviso("");
    setEditor((actual) => actual?.instanceId === fila.instanceId ? null : {
      instanceId: fila.instanceId!,
      status: fila.almacenado!,
      comments: fila.comments,
      resultUrl: fila.resultUrl,
      flexible: fila.flexible,
    });
  }

  async function recargar() {
    const resultado = await cargarPlan(lunes);
    if (!resultado.error) {
      setPlantillas(resultado.plantillas);
      setInstancias(resultado.instancias);
    }
    setUserId(resultado.userId);
    if (resultado.error) setError(resultado.error);
  }

  async function guardar(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const previa = instancias.find((item) => item.id === editor.instanceId)?.status ?? editor.status;
    const preparado = cambiosInstancia(previa, editor, new Date().toISOString());
    if (preparado.error) { setAviso(preparado.error); return; }
    setGuardando(true);
    const fallo = await guardarInstancia(editor.instanceId, preparado.cambios);
    setGuardando(false);
    setAviso(fallo ?? "");
    if (!fallo) {
      setEditor(null);
      await recargar();
    }
  }

  async function crear(event: FormEvent) {
    event.preventDefault();
    const plantillaId = nuevaAsistente || plantillasFlex[0]?.id || "";
    const preparado = nuevaFlexible(plantillaId, nuevaTexto, nuevaEstado, new Date().toISOString());
    if (preparado.error) { setAviso(preparado.error); return; }
    setGuardando(true);
    const fallo = await crearFlexible(preparado.fila);
    setGuardando(false);
    setAviso(fallo ?? "");
    if (!fallo) {
      setNuevaTexto("");
      setNuevaEstado("pendiente");
      setAnadiendo(false);
      await recargar();
    }
  }

  return (
    <section className="plan-tareas" aria-label="Plan semanal de tareas de los asistentes">
      <h2 className="plan-title">
        <span className="plan-title-icon"><IconoCalendario /></span>
        Plan Semanal de Tareas – Asistentes
      </h2>
      {error ? <p className="plan-aviso" role="alert">{error}</p> : null}
      {loading ? <p className="plan-espera">Cargando el plan de esta semana…</p> : (
        <>
          <div className="plan-head">
            <span>Día</span>
            <span>Asistente</span>
            <span aria-label="Hora límite">Hora</span>
            <span>Tarea</span>
            <span>Status</span>
            <span>Última actualización</span>
          </div>
          {dias.map((dia) => (
            <Dia
              key={dia.id}
              dia={dia}
              dueno={dueno}
              editor={editor}
              aviso={aviso}
              guardando={guardando}
              onAbrir={abrir}
              onGuardar={guardar}
              onCerrar={() => { setEditor(null); setAviso(""); }}
              onEditar={setEditor}
            />
          ))}
          <div className="plan-flex-tools">
            {dueno ? (
              <button type="button" className="plan-add" onClick={() => { setEditor(null); setAviso(""); setAnadiendo((valor) => !valor); }}>
                + Añadir tarea flexible
              </button>
            ) : null}
          </div>
          {anadiendo && dueno ? (
            <form className="plan-nueva" onSubmit={(event) => void crear(event)}>
              <label className="plan-field">
                <span>Asistente</span>
                <select aria-label="Asistente de la tarea flexible" value={nuevaAsistente || plantillasFlex[0]?.id || ""} onChange={(event) => setNuevaAsistente(event.target.value)}>
                  {plantillasFlex.map((item) => <option key={item.id} value={item.id}>{item.assistant_name}</option>)}
                </select>
              </label>
              <label className="plan-field">
                <span>Descripción</span>
                <input aria-label="Descripción de la tarea flexible" value={nuevaTexto} placeholder="Qué hay que preparar" onChange={(event) => setNuevaTexto(event.target.value)} />
              </label>
              <label className="plan-field">
                <span>Estado inicial</span>
                <select aria-label="Estado inicial" value={nuevaEstado} onChange={(event) => setNuevaEstado(event.target.value as "pendiente" | "en_curso")}>
                  <option value="pendiente">Pendiente</option>
                  <option value="en_curso">En curso</option>
                </select>
              </label>
              <div className="plan-form-acciones">
                <button type="submit" disabled={guardando || !nuevaTexto.trim()}>Añadir</button>
                <button type="button" onClick={() => { setAnadiendo(false); setAviso(""); }}>Cancelar</button>
              </div>
              {aviso ? <p className="plan-aviso" role="alert">{aviso}</p> : null}
            </form>
          ) : null}
          <Flexibles
            filas={flexibles}
            dueno={dueno}
            editor={editor}
            aviso={aviso}
            guardando={guardando}
            onAbrir={abrir}
            onGuardar={guardar}
            onCerrar={() => { setEditor(null); setAviso(""); }}
            onEditar={setEditor}
          />
          <p className="plan-nota">
            <span className="plan-nota-icon"><IconoInfo /></span>
            <span><b>Seguimiento:</b> Cada tarea tendrá su propio estado (Pendiente, En curso, Completada, Fuera de plazo) y su fecha y hora de actualización.</span>
          </p>
        </>
      )}
    </section>
  );
}

type BloqueProps = {
  dueno: boolean;
  editor: Editor | null;
  aviso: string;
  guardando: boolean;
  onAbrir: (fila: FilaTarea) => void;
  onGuardar: (event: FormEvent) => void;
  onCerrar: () => void;
  onEditar: (editor: Editor) => void;
};

function Dia(props: BloqueProps & { dia: GrupoDia }) {
  const extra = props.editor && props.dia.filas.some((fila) => fila.instanceId === props.editor?.instanceId) ? 1 : 0;
  return (
    <div className="plan-day" data-day={props.dia.tone}>
      <div className="plan-badge" style={{ gridRow: `1 / span ${props.dia.filas.length + extra}` }}>
        <IconoCalendario />
        <span>{props.dia.label}</span>
      </div>
      <div className="plan-rows">
        {props.dia.filas.map((fila) => (
          <Linea key={fila.key} fila={fila} conHora {...props} />
        ))}
      </div>
    </div>
  );
}

function Flexibles(props: BloqueProps & { filas: FilaTarea[] }) {
  const extra = props.editor && props.filas.some((fila) => fila.instanceId === props.editor?.instanceId) ? 1 : 0;
  return (
    <div className="plan-flex">
      <div className="plan-flex-label" style={{ gridRow: `1 / span ${props.filas.length + 1 + extra}` }}>
        <IconoRed />
        <b>Tareas Flexibles</b>
        <small>(bajo demanda)</small>
      </div>
      <div className="plan-flex-head plan-flex-head-first">Asistente</div>
      <div className="plan-flex-head">Tarea</div>
      <div className="plan-flex-head">Status</div>
      <div className="plan-flex-head plan-flex-head-last">Última actualización</div>
      <div className="plan-flex-body">
        {props.filas.map((fila) => <Linea key={fila.key} fila={fila} conHora={false} {...props} />)}
      </div>
    </div>
  );
}

function Linea(props: BloqueProps & { fila: FilaTarea; conHora: boolean }) {
  const fila = props.fila;
  const abierto = props.editor?.instanceId === fila.instanceId && fila.instanceId !== null;
  if (fila.vacia) {
    return (
      <div className="plan-line">
        <div className="plan-cell plan-vacia">Sin tareas</div>
      </div>
    );
  }
  return (
    <div className="plan-line" data-status={fila.visible}>
      <div className="plan-cell plan-asistente">
        <IconoAsistente id={fila.assistantId} />
        <span>{fila.assistantName}</span>
      </div>
      {props.conHora ? (
        <div className="plan-cell plan-hora">
          <IconoReloj />
          <span>{fila.hora || "—"}</span>
        </div>
      ) : null}
      <div className="plan-cell plan-tarea">
        <span className="plan-tarea-texto">{fila.titulo}</span>
        {fila.resultHref ? (
          <a className="plan-link" href={fila.resultHref} target="_blank" rel="noopener noreferrer" aria-label={`Abrir el resultado de ${fila.titulo}`}>
            <IconoEnlace />
          </a>
        ) : null}
      </div>
      <div className="plan-cell plan-estado">
        <Pastilla fila={fila} dueno={props.dueno} onAbrir={props.onAbrir} />
      </div>
      <div className="plan-cell plan-actualizacion">
        {fila.tieneActualizacion ? <IconoCalendario /> : null}
        <span>{fila.actualizacion}</span>
      </div>
      {abierto && props.editor ? (
        <EditorTarea
          fila={fila}
          editor={props.editor}
          aviso={props.aviso}
          guardando={props.guardando}
          onGuardar={props.onGuardar}
          onCerrar={props.onCerrar}
          onEditar={props.onEditar}
        />
      ) : null}
    </div>
  );
}

function EditorTarea(props: {
  fila: FilaTarea;
  editor: Editor;
  aviso: string;
  guardando: boolean;
  onGuardar: (event: FormEvent) => void;
  onCerrar: () => void;
  onEditar: (editor: Editor) => void;
}) {
  const editor = props.editor;
  const opciones = props.fila.flexible ? OPCIONES : OPCIONES.filter((item) => item !== "no_asignada");
  return (
    <form className="plan-edit" onSubmit={(event) => void props.onGuardar(event)}>
      <label className="plan-field">
        <span>Estado</span>
        <select aria-label={`Estado de ${props.fila.titulo}`} value={editor.status} onChange={(event) => props.onEditar({ ...editor, status: event.target.value as EstadoGuardado })}>
          {opciones.map((item) => <option key={item} value={item}>{ESTADOS[item].label}</option>)}
        </select>
      </label>
      <label className="plan-field">
        <span>Comentarios</span>
        <textarea aria-label={`Comentarios de ${props.fila.titulo}`} rows={2} value={editor.comments} onChange={(event) => props.onEditar({ ...editor, comments: event.target.value })} />
      </label>
      <label className="plan-field">
        <span>Enlace del resultado</span>
        <input aria-label={`Enlace del resultado de ${props.fila.titulo}`} type="url" inputMode="url" placeholder="https://" value={editor.resultUrl} onChange={(event) => props.onEditar({ ...editor, resultUrl: event.target.value })} />
      </label>
      {props.fila.visible === "fuera_de_plazo" ? <p className="plan-hint">La hora límite ya pasó: se muestra como Fuera de plazo mientras siga pendiente o en curso.</p> : null}
      {props.aviso ? <p className="plan-aviso" role="alert">{props.aviso}</p> : null}
      <div className="plan-form-acciones">
        <button type="submit" disabled={props.guardando}>{props.guardando ? "Guardando…" : "Guardar"}</button>
        <button type="button" onClick={props.onCerrar}>Cancelar</button>
      </div>
    </form>
  );
}

function Pastilla(props: { fila: FilaTarea; dueno: boolean; onAbrir: (fila: FilaTarea) => void }) {
  const meta = ESTADOS[props.fila.visible];
  const estilo = { background: meta.color };
  const cuerpo = (
    <>
      <IconoEstado estado={props.fila.visible} />
      {meta.label}
    </>
  );
  if (props.dueno && props.fila.instanceId) {
    return (
      <button type="button" className="plan-pill" style={estilo} onClick={() => props.onAbrir(props.fila)} aria-haspopup="dialog" aria-label={`Cambiar ${props.fila.titulo}, ahora ${meta.label}`}>
        {cuerpo}
      </button>
    );
  }
  return <span className="plan-pill" style={estilo}>{cuerpo}</span>;
}
