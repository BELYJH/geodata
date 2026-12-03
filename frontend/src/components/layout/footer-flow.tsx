"use client";

import { useEffect, useState } from "react";
import { WORLD_MAP } from "@/components/layout/world-map-data";

type Point = readonly [number, number];

interface FlowArc {
  id: string;
  from: Point;
  to: Point;
  bend: number;
  color: string;
  duration: number;
  begin: number;
}

const { boliviaCenter: BOLIVIA, china: CHINA, usa: USA } = WORLD_MAP;

const ARCS: FlowArc[] = [
  { id: "flow-exp-cn", from: BOLIVIA, to: CHINA, bend: 0.16, color: "#148873", duration: 5.4, begin: 0 },
  { id: "flow-imp-cn", from: CHINA, to: BOLIVIA, bend: 0.16, color: "#c2731d", duration: 6.2, begin: 1.1 },
  { id: "flow-exp-us", from: BOLIVIA, to: USA, bend: 0.2, color: "#148873", duration: 5, begin: 0.5 },
  { id: "flow-imp-us", from: USA, to: BOLIVIA, bend: 0.2, color: "#c2731d", duration: 6.6, begin: 1.7 },
];

const controlPoint = (from: Point, to: Point, bend: number): Point => [
  (from[0] + to[0]) / 2 + (to[1] - from[1]) * bend,
  (from[1] + to[1]) / 2 - (to[0] - from[0]) * bend,
];

const arcPath = (from: Point, to: Point, bend: number): string => {
  const [cx, cy] = controlPoint(from, to, bend);
  return `M ${from[0]} ${from[1]} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to[0]} ${to[1]}`;
};

const midPoint = (from: Point, to: Point, bend: number): { x: number; y: number; angle: number } => {
  const [cx, cy] = controlPoint(from, to, bend);
  const x = 0.25 * from[0] + 0.5 * cx + 0.25 * to[0];
  const y = 0.25 * from[1] + 0.5 * cy + 0.25 * to[1];
  const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  return { x, y, angle };
};

const ARROW = "-3.4,-2.6 4.8,0 -3.4,2.6";

export function FooterFlow() {
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return (
    <div>
      <svg
        viewBox={`0 0 ${WORLD_MAP.width} ${WORLD_MAP.height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Mapa mundial con flechas de exportación que salen de Bolivia y de importación que ingresan al país"
      >
        <image
          href="/images/mapa-mundo.svg"
          x="0"
          y="0"
          width={WORLD_MAP.width}
          height={WORLD_MAP.height}
        />

        {ARCS.map((arc) => {
          const d = arcPath(arc.from, arc.to, arc.bend);
          const mid = midPoint(arc.from, arc.to, arc.bend);
          return (
            <g key={arc.id}>
              <path
                id={arc.id}
                d={d}
                fill="none"
                stroke={arc.color}
                strokeWidth={1.3}
                strokeOpacity={0.8}
                className="map-arc"
              />
              {motion ? (
                <g fill={arc.color}>
                  <polygon points={ARROW}>
                    <animateMotion
                      dur={`${arc.duration}s`}
                      begin={`${arc.begin}s`}
                      repeatCount="indefinite"
                      rotate="auto"
                    >
                      <mpath xlinkHref={`#${arc.id}`} />
                    </animateMotion>
                  </polygon>
                </g>
              ) : (
                <g
                  fill={arc.color}
                  transform={`translate(${mid.x.toFixed(1)},${mid.y.toFixed(1)}) rotate(${mid.angle.toFixed(1)})`}
                >
                  <polygon points={ARROW} />
                </g>
              )}
            </g>
          );
        })}

        {/* marcador de Bolivia */}
        <circle cx={BOLIVIA[0]} cy={BOLIVIA[1]} r={5.6} fill="#148873" fillOpacity={0.22} />
        <circle
          cx={BOLIVIA[0]}
          cy={BOLIVIA[1]}
          r={3}
          fill="#148873"
          stroke="#fffdf8"
          strokeWidth={1.1}
        />
        {motion && (
          <circle cx={BOLIVIA[0]} cy={BOLIVIA[1]} r={4} fill="none" stroke="#148873" strokeWidth={1.2}>
            <animate attributeName="r" values="4;12" dur="2.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0" dur="2.6s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>

      <div className="mt-3 flex items-center justify-center gap-5 text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
          Exportación
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Importación
        </span>
      </div>
    </div>
  );
}
