import { useEffect, useState } from "react";
import { pct } from "./format";
import { euroSigno, type CarteraBar, type CarteraChartModel, type CarteraPoint } from "./cartera-chart";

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

function tone(value: number | null): string {
  if (value === null || value === 0) return "#FFFFFF";
  return value > 0 ? "#3DDC97" : "#FF6B6B";
}

function smooth(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function place(value: number, min: number, max: number, top: number, bottom: number): number {
  if (max === min) return (top + bottom) / 2;
  return bottom - ((value - min) / (max - min)) * (bottom - top);
}

function Bars(props: { bars: CarteraBar[]; t: number }) {
  const width = 360;
  const height = 188;
  const plotTop = 46;
  const plotBottom = 150;
  const known = props.bars.map((bar) => bar.euros).filter((value): value is number => value !== null);
  const min = Math.min(0, ...known, 0);
  const max = Math.max(0, ...known, 0);
  const span = max - min || 1;
  const zero = plotBottom - ((0 - min) / span) * (plotBottom - plotTop);
  const gap = 12;
  const barW = (328 - gap * (props.bars.length - 1)) / props.bars.length;
  return (
    <svg className="cartera-bars" viewBox={`0 0 ${width} ${height}`} role="img" fontFamily="Inter, -apple-system, sans-serif" aria-label={props.bars.map((bar) => `${bar.label} ${euroSigno(bar.euros, true)} ${bar.ratio === null ? "" : pct(bar.ratio)}`).join(", ")}>
      <defs>
        <linearGradient id="cartera-up" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1FA56A" />
          <stop offset="1" stopColor="#7EE8BE" />
        </linearGradient>
        <linearGradient id="cartera-down" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E06A6A" />
          <stop offset="1" stopColor="#FFB0B0" />
        </linearGradient>
      </defs>
      <line x1="16" x2="344" y1={zero} y2={zero} stroke="rgba(201,214,240,0.35)" strokeWidth="1" />
      {props.bars.map((bar, index) => {
        const x = 16 + index * (barW + gap);
        const grown = bar.euros === null ? 0 : Math.abs(((bar.euros - 0) / span) * (plotBottom - plotTop)) * grow(props.t, index);
        const y = bar.euros !== null && bar.euros < 0 ? zero : zero - grown;
        const up = (bar.euros ?? 0) >= 0;
        return (
          <g key={bar.label}>
            {bar.hint ? <title>{bar.hint}</title> : null}
            {bar.euros === null || grown <= 0 ? null : (
              <path d={roundedBar(x, y, barW, Math.max(grown, 2), 8, up)} fill={up ? "url(#cartera-up)" : "url(#cartera-down)"} />
            )}
            <text x={x + barW / 2} y="16" textAnchor="middle" fill={tone(bar.euros)} fontSize="12" fontWeight="800">{euroSigno(bar.euros, true)}</text>
            <text x={x + barW / 2} y="32" textAnchor="middle" fill={tone(bar.ratio)} fontSize="11" fontWeight="700">{bar.ratio === null ? "" : pct(bar.ratio)}</text>
            <text x={x + barW / 2} y="172" textAnchor="middle" fill="#C9D6F0" fontSize="11" fontWeight="700">{bar.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Trend(props: { value: CarteraPoint[]; pnl: CarteraPoint[]; t: number }) {
  const xs = props.value.map((_, index) => 18 + index * (324 / Math.max(props.value.length - 1, 1)));
  const valueKnown = props.value.map((point) => point.euros).filter((value): value is number => value !== null);
  const pnlKnown = props.pnl.map((point) => point.euros).filter((value): value is number => value !== null);
  const valueMin = valueKnown.length ? Math.min(...valueKnown) : 0;
  const valueMax = valueKnown.length ? Math.max(...valueKnown) : 1;
  const valuePad = (valueMax - valueMin || Math.abs(valueMax) || 1) * 0.18;
  const pnlMin = Math.min(0, ...pnlKnown, 0);
  const pnlMax = Math.max(0, ...pnlKnown, 0);
  const valuePts = props.value.flatMap((point, index) => point.euros === null ? [] : [{ x: xs[index], y: place(point.euros, valueMin - valuePad, valueMax + valuePad, 36, 104), label: point.label, euros: point.euros }]);
  const pnlPts = props.pnl.flatMap((point, index) => point.euros === null ? [] : [{ x: xs[index], y: place(point.euros, pnlMin, pnlMax || 1, 132, 186), label: point.label, euros: point.euros }]);
  const valueLine = smooth(valuePts);
  const pnlLine = smooth(pnlPts);
  const floor = 104;
  const area = valuePts.length ? `${valueLine} L${valuePts[valuePts.length - 1].x.toFixed(1)},${floor} L${valuePts[0].x.toFixed(1)},${floor} Z` : "";
  const reveal = grow(props.t, 0);
  return (
    <svg className="cartera-trend" viewBox="0 0 360 214" role="img" fontFamily="Inter, -apple-system, sans-serif" aria-label={"Valor " + props.value.map((point) => `${point.label} ${euroSigno(point.euros)}`).join(", ") + ". Plusvalía acumulada " + props.pnl.map((point) => `${point.label} ${euroSigno(point.euros, true)}`).join(", ")}>
      <defs>
        <linearGradient id="cartera-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#56D3EC" stopOpacity="0.55" />
              <stop offset="1" stopColor="#56D3EC" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#cartera-area)" opacity={reveal} />
      <path d={valueLine} fill="none" stroke="#56D3EC" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - reveal} />
      <path d={pnlLine} fill="none" stroke="#3DDC97" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - reveal} />
      {valuePts.map((point, index) => (
        <g key={"v" + point.label}>
          <circle cx={point.x} cy={point.y} r="3.5" fill="#0D1933" stroke="#56D3EC" strokeWidth="2" />
          <text x={point.x} y={point.y - 10} textAnchor={index === 0 ? "start" : index === valuePts.length - 1 ? "end" : "middle"} fill="#56D3EC" fontSize="11" fontWeight="800" stroke="#2C446C" strokeWidth="3" paintOrder="stroke">{euroSigno(point.euros)}</text>
        </g>
      ))}
      {pnlPts.map((point, index) => (
        <g key={"p" + point.label}>
          <circle cx={point.x} cy={point.y} r="3.5" fill="#0D1933" stroke="#3DDC97" strokeWidth="2" />
          <text x={point.x} y={point.y - 9} textAnchor={index === 0 ? "start" : index === pnlPts.length - 1 ? "end" : "middle"} fill={tone(point.euros)} fontSize="11" fontWeight="800" stroke="#2C446C" strokeWidth="3" paintOrder="stroke">{euroSigno(point.euros, true)}</text>
        </g>
      ))}
      {props.value.map((point, index) => (
        <text key={point.label} x={xs[index]} y="206" textAnchor={index === 0 ? "start" : index === props.value.length - 1 ? "end" : "middle"} fill="#C9D6F0" fontSize="11" fontWeight="700">{point.label}</text>
      ))}
    </svg>
  );
}

export function CarteraCharts(props: { model: CarteraChartModel }) {
  const t = useReveal();
  const pnlOn = props.model.pnl.some((point) => point.euros !== null);
  return (
    <>
      <section className="cartera-plot">
        <h2>Ganancia por año</h2>
        <Bars bars={props.model.bars} t={t} />
        <p className="cartera-note" title="Año 2 interpolado entre 1A y 3A">Año 2, entre 1A y 3A</p>
      </section>
      <section className="cartera-plot">
        <h2>Valor y plusvalía</h2>
        <div className="cartera-legend">
          <span><i style={{ background: "#56D3EC" }} />Valor</span>
          {pnlOn ? <span><i style={{ background: "#3DDC97" }} />Plusvalía acum.</span> : null}
        </div>
        <Trend value={props.model.value} pnl={props.model.pnl} t={t} />
      </section>
    </>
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
          {euroSigno(props.pnl, true)}
          {props.ratio === null ? null : <span>{pct(props.ratio)}</span>}
        </div>
        {props.pending > 0 ? <div className="stamp" style={{ textAlign: "right" }}>{props.pending} pendiente</div> : null}
      </div>
    </div>
  );
}
