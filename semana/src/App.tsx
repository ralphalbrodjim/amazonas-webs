import { useEffect, useState } from "react";
import { watchContent } from "../../shared/content";
import { applySemanaContent } from "./liveContent";
import { madridToday } from "./dates";
import { CloudSync } from "./cloud";
import { Cultura } from "./cultura";
import { Organizacion } from "./organizacion";
import { Dashboard } from "./dashboard";
import { Portada } from "./portada";
import { Planner } from "./planner";
import { Finanzas, Monograficos } from "./monograficos";

type Tab = "portada" | "dashboard" | "agenda" | "cultura" | "organizacion" | "monograficos" | "finanzas";

function tabFromHash(): Tab {
  return location.hash === "#agenda" ? "agenda" : location.hash === "#progreso" ? "dashboard" : "portada";
}

function TabIcon(props: { id: Tab }) {
  const pen = { width: 28, height: 28, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  if (props.id === "portada") return <svg {...pen}><path d="M5 4h11l3 3v13H5z" /><path d="M8 9h7M8 13h7M8 17h4" /></svg>;
  if (props.id === "dashboard") return <svg {...pen}><path d="M4 19V10M10 19V5M16 19v-7M22 19H2" /></svg>;
  if (props.id === "agenda") return <svg {...pen}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3.5V6.5M16 3.5V6.5" /></svg>;
  if (props.id === "cultura") return <svg {...pen}><path d="M4 14c2.2-4 4.2-6 8-6s5.8 2 8 6" /><path d="M8 14c1-2 2.2-3 4-3s3 1 4 3" /><path d="M9 18.5c.8-1.4 1.8-2 3-2s2.2.6 3 2" /></svg>;
  if (props.id === "organizacion") return <svg {...pen}><circle cx="8" cy="8" r="2.2" /><circle cx="16" cy="9" r="2" /><path d="M3.5 18.5c.4-2.2 2-3.4 4.5-3.4s4 1.2 4.5 3.4M12.5 18.2c.4-1.8 1.6-2.8 3.5-2.8 1.8 0 3 .9 3.5 2.6" /></svg>;
  if (props.id === "finanzas") return <svg {...pen}><path d="M4 16l5-5 3 3 7-7" /><path d="M14 7h5v5" /></svg>;
  return <svg {...pen}><path d="M4.5 5.5h8.2A2.2 2.2 0 0 1 15 7.7V19H7.2A2.7 2.7 0 0 1 4.5 16.3z" /><path d="M4.5 5.5A2.6 2.6 0 0 1 7.1 8H15" /><circle cx="16.2" cy="15.2" r="2.1" /><path d="M17.8 16.8 20 19" /></svg>;
}

export default function App() {
  const hoy = madridToday();
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [contentRev, setContentRev] = useState(0);
  useEffect(() => watchContent("semana", (rows) => { applySemanaContent(rows); setContentRev((n) => n + 1); }), []);
  function openTab(id: Tab) {
    setTab(id);
    const base = location.pathname + location.search;
    if (id === "agenda") location.hash = "agenda";
    else if (id === "dashboard") location.hash = "progreso";
    else if (location.hash) history.replaceState(null, "", base);
  }

  return (
    <CloudSync>
    <div className="app" data-content={contentRev}>
      <header className="header">
        <div className="header-inner">
          <div>
            <h1>Mi semana</h1>
            <p>Agenda y cultura</p>
          </div>
          <a className="gym-top" href="../gym/" aria-label="Mi Gym" title="Mi Gym">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" /></svg>
          </a>
        </div>
      </header>
      <main className="wrap">
        <div className="tabs icon-tabs" role="tablist" aria-label="Secciones">
          {([
            ["portada", "Portada"],
            ["dashboard", "Resumen de progreso"],
            ["agenda", "Agenda"],
            ["cultura", "Cultura"],
            ["organizacion", "Organización semana"],
            ["monograficos", "Monográficos"],
            ["finanzas", "Finanzas"],
          ] as const).map(([id, label]) => (
            <button key={id} className="tab" role="tab" data-tab={id} aria-label={label} title={label} aria-selected={tab === id} onClick={() => openTab(id)}>
              <TabIcon id={id} />
            </button>
          ))}
        </div>
        {tab === "portada" ? <Portada hoy={hoy} onOpen={openTab} /> : null}
        {tab === "dashboard" ? <Dashboard hoy={hoy} /> : null}
        {tab === "agenda" ? <Planner hoy={hoy} /> : null}
        {tab === "cultura" ? <Cultura /> : null}
        {tab === "organizacion" ? <Organizacion /> : null}
        {tab === "monograficos" ? <Monograficos /> : null}
        {tab === "finanzas" ? <Finanzas /> : null}
      </main>
    </div>
    </CloudSync>
  );
}
