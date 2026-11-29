import { useEffect, useState } from "react";
import { pct } from "./format";
import { euroSigno, type CarteraChartModel } from "./cartera-chart";
import { fechaHorizonte } from "./detalle-model";

function useReveal(): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setT(p);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return t;
}

function grow(t: number, index: number): number {
  const p = Math.min(1, Math.max(0, (t - index * 0.08) / 0.72));
  return 1 - (1 - p) ** 3;
}

function roundedBar(x: number, y: number, w: number, h: number, r: number, up: boolean): string {
  const radius = Math.min(r, w / 2, h / 2);
  if (up) {
    return `M${x},${y + h} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + w - radius},${y} Q${x + w},${y} ${x + w},${y + radius} L${x + w},${y + h} Z`;
  }
  return `M${x},${y} L${x + w},${y} L${x + w},${y + h - radius} Q${x + w},${y + h} ${x + w - radius},${y + h} L${x + radius},${y + h} Q${x},${y + h} ${x},${y + h - radius} Z`;
}

function ink(value: number | null, up: string): string {
  if (value === null || value === 0) return "#FFFFFF";
  return value > 0 ? up : "#FF6B6B";
}

function parenPct(ratio: number | null): string {
  return ratio === null ? "" : "(" + pct(ratio) + ")";
}

/** Euro amount and percent on one line: +21.548 € (+16,8 %). */
export function gananciaLinea(euros: number | null, ratio: number | null): string {
  const money = euroSigno(euros, true);
  const extra = parenPct(ratio);
  return extra ? money + " " + extra : money;
}

function Groups(props: { model: CarteraChartModel; t: number; today: string }) {
  const width = 360;
  const height = 248;
  const plotTop = 40;
  const plotBottom = 156;
  const amounts = props.model.bars.flatMap((bar, index) => [bar.euros, props.model.pnl[index]?.euros ?? null]);
  const known = amounts.filter((value): value is number => value !== null);
  const min = Math.min(0, ...known, 0);
  const max = Math.max(0, ...known, 0);
  const span = max - min || 1;
  const zero = plotBottom - ((0 - min) / span) * (plotBottom - plotTop);
  const slot = 86;
  const barW = 15;
  const label = props.model.bars.map((bar, index) => {
    const acum = props.model.pnl[index];
    const value = props.model.value[index];
    return `${bar.label} ${euroSigno(bar.euros, true)} ${bar.ratio === null ? "" : pct(bar.ratio)} acumulado ${euroSigno(acum?.euros ?? null, true)} valor ${euroSigno(value?.euros ?? null)}`;
  }).join(". ");
  return (
    <svg className="cartera-bars" viewBox={`0 0 ${width} ${height}`} role="img" fontFamily="Inter, -apple-system, sans-serif" aria-label={label} style={{ fontVariantNumeric: "tabular-nums" }}>
      <defs>
        <linearGradient id="cartera-up" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1FA56A" />
          <stop offset="1" stopColor="#7EE8BE" />
        </linearGradient>
        <linearGradient id="cartera-acum" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1A8FB0" />
          <stop offset="1" stopColor="#8AE4F5" />
        </linearGradient>
        <linearGradient id="cartera-down" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E06A6A" />
          <stop offset="1" stopColor="#FFB0B0" />
        </linearGradient>
      </defs>
      <line x1="12" x2="348" y1={zero} y2={zero} stroke="rgba(201,214,240,0.35)" strokeWidth="1" />
      {props.model.bars.map((bar, index) => {
        const center = 16 + index * slot + slot / 2;
        const acum = props.model.pnl[index];
        const value = props.model.value[index];
        const pair = [
          { euros: bar.euros, fill: (bar.euros ?? 0) >= 0 ? "url(#cartera-up)" : "url(#cartera-down)" },
          { euros: acum?.euros ?? null, fill: (acum?.euros ?? 0) >= 0 ? "url(#cartera-acum)" : "url(#cartera-down)" },
        ];
        const grown = grow(props.t, index);
        return (
          <g key={bar.label}>
            {bar.hint ? <title>{bar.hint}</title> : null}
            <text className="cartera-linea" x={center} y="14" textAnchor="middle" fill={ink(bar.euros, "#3DDC97")} fontSize="8" fontWeight="800">{gananciaLinea(bar.euros, bar.ratio)}</text>
            <text className="cartera-linea" x={center} y="26" textAnchor="middle" fill={ink(acum?.euros ?? null, "#56D3EC")} fontSize="8" fontWeight="800">{gananciaLinea(acum?.euros ?? null, acum?.ratio ?? null)}</text>
            {pair.map((item, side) => {
              if (item.euros === null) return null;
              const h = Math.abs((item.euros / span) * (plotBottom - plotTop)) * grown;
              if (h <= 0) return null;
              const x = center - barW - 2 + side * (barW + 4);
              const up = item.euros >= 0;
              const y = up ? zero - h : zero;
              return <path key={side} d={roundedBar(x, y, barW, Math.max(h, 2), 5, up)} fill={item.fill} />;
            })}
            <text x={center} y="174" textAnchor="middle" fill="#C9D6F0" fontSize="11" fontWeight="700">{bar.label}</text>
            {index > 0 ? <text x={center} y="186" textAnchor="middle" fill="#8FA6CF" fontSize="8" fontWeight="600">{fechaHorizonte(null, index, props.today)}</text> : null}
            <text className="cartera-valor" x={center} y="208" textAnchor="middle" fill="#FFE14A" fontSize="15" fontWeight="700" fontFamily="Iowan Old Style, Palatino, Georgia, serif">{euroSigno(value?.euros ?? null)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function CarteraCharts(props: { model: CarteraChartModel; today: string }) {
  const t = useReveal();
  return (
    <section className="cartera-plot">
      <h2>Ganancia y acumulado</h2>
      <div className="cartera-legend">
        <span><i style={{ background: "#3DDC97" }} />Año</span>
        <span><i style={{ background: "#56D3EC" }} />Acumulado</span>
      </div>
      <Groups model={props.model} t={t} today={props.today} />
      <p className="cartera-note" title="Año 2 interpolado entre 1A y 3A">Año 2, entre 1A y 3A</p>
    </section>
  );
}

export function CarteraKpi(props: { value: number | null; pnl: number | null; ratio: number | null; pending: number }) {
  const klass = props.pnl === null || props.pnl === 0 ? "flat" : props.pnl > 0 ? "up" : "down";
  return (
    <div className="cartera-kpi">
      <div>
        <div className="cartera-kpi-k">Valor actual</div>
        <div className="cartera-kpi-v">{euroSigno(props.value)}</div>
      </div>
      <div>
        <div className="cartera-kpi-k" style={{ textAlign: "right" }}>Plusvalía</div>
        <div className={"cartera-kpi-p " + klass}>
          {gananciaLinea(props.pnl, props.ratio)}
        </div>
        {props.pending > 0 ? <div className="stamp" style={{ textAlign: "right" }}>{props.pending} pendiente</div> : null}
      </div>
    </div>
  );
}
