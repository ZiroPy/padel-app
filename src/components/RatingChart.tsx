"use client";
import { useRef, useState } from "react";
import { formatDelta } from "@/lib/stats";

// Gráfica de evolución de puntos: SVG propio, sin librería.
// Una sola serie (sin leyenda), un punto por partido, espaciado por partido (no por fecha)
// para que las rachas de muchos partidos seguidos no se amontonen.
// Tocar o pasar el dedo muestra el valor de cada partido.

export type ChartPoint = { label: string; rating: number; delta: number | null };

const W = 320;
const H = 170;
const PAD = { left: 38, right: 12, top: 14, bottom: 24 };

function niceStep(range: number): number {
  for (const s of [10, 20, 25, 50, 100, 200]) if (range / s <= 4) return s;
  return 500;
}

const fmt = (n: number) => Math.round(n).toLocaleString("es-ES");

export function RatingChart({ points, start }: { points: ChartPoint[]; start: number }) {
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const values = points.map((p) => p.rating);
  const rawMin = Math.min(start, ...values);
  const rawMax = Math.max(start, ...values);
  const step = niceStep(Math.max(rawMax - rawMin, 20));
  const yMin = Math.floor((rawMin - 5) / step) * step;
  const yMax = Math.ceil((rawMax + 5) / step) * step;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax; v += step) ticks.push(v);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(" ");
  const last = points.length - 1;
  const shown = active ?? last;
  const sp = points[shown];

  function pick(clientX: number) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || points.length === 0) return;
    const vx = ((clientX - rect.left) / rect.width) * W;
    const i = points.length === 1 ? 0 : Math.round(((vx - PAD.left) / plotW) * (points.length - 1));
    setActive(Math.max(0, Math.min(last, i)));
  }

  return (
    <figure className="space-y-2">
      {/* Lectura del punto activo (por defecto, el último) */}
      <figcaption className="flex items-baseline justify-between text-sm" aria-live="polite">
        <span className="text-muted">{sp.label}</span>
        <span>
          <span className="font-semibold tabular-nums">{fmt(sp.rating)} pts</span>
          {sp.delta !== null && (
            <span className="ml-2 text-muted tabular-nums">{formatDelta(sp.delta)}</span>
          )}
        </span>
      </figcaption>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full touch-pan-y select-none"
        role="img"
        aria-label={`Evolución de puntos: de ${fmt(start)} a ${fmt(points[last].rating)} en ${last} partidos`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        {/* Rejilla y eje Y (discretos) */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--muted)">
              {fmt(t)}
            </text>
          </g>
        ))}

        {/* Referencia: puntos de partida */}
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={y(start)}
          y2={y(start)}
          stroke="var(--muted)"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Eje X: primera y última fecha */}
        <text x={PAD.left} y={H - 6} fontSize={10} fill="var(--muted)">
          {points[0].label}
        </text>
        {last > 0 && (
          <text x={W - PAD.right} y={H - 6} fontSize={10} fill="var(--muted)" textAnchor="end">
            {points[last].label}
          </text>
        )}

        {/* Cursor */}
        {active !== null && (
          <line x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--muted)" strokeWidth={1} />
        )}

        <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {/* Punto activo, con anillo del color de fondo para separarlo de la línea */}
        <circle cx={x(shown)} cy={y(sp.rating)} r={4.5} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
      </svg>
      <p className="text-xs text-muted">
        <svg width="18" height="6" className="mr-1 inline align-middle" aria-hidden>
          <line x1="0" x2="18" y1="3" y2="3" stroke="var(--muted)" strokeDasharray="3 3" />
        </svg>
        Puntos de partida ({fmt(start)}). Toca la gráfica para ver cada partido.
      </p>
    </figure>
  );
}
