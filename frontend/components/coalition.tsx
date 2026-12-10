"use client";
import { useLocale } from "@/lib/i18n";
import { PreviewFlag } from "./preview-flag";
import type { Country } from "@/lib/types";
export function Coalition({
  agents,
  selected,
  onSelect,
  round = 0,
  focused = false,
}: {
  agents: Country[];
  selected: string;
  onSelect: (id: string) => void;
  round?: number;
  focused?: boolean;
}) {
  const { tx, locale } = useLocale();

  const positions = agents.map((a, i) => ({
    x: 310 + 174 * Math.cos(((i * 60 - 90) * Math.PI) / 180),
    y: 205 + 153 * Math.sin(((i * 60 - 90) * Math.PI) / 180),
  }));
  return (
    <svg
      viewBox={focused ? "105 8 410 394" : "0 0 620 410"}
      direction="ltr"
      className="coalition-map"
      role="group"
      aria-label={tx("Interactive simulated coalition network")}
    >
      <defs>
        <radialGradient id="mapGlow">
          <stop offset="0" stopColor="#244c57" stopOpacity=".4" />
          <stop offset="1" stopColor="#081923" stopOpacity="0" />
        </radialGradient>
        <pattern
          id="mapGrid"
          width="31"
          height="31"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 31 0 L 0 0 0 31"
            fill="none"
            stroke="#506771"
            strokeWidth=".35"
            opacity=".3"
          />
        </pattern>
      </defs>
      <rect width="620" height="410" fill="url(#mapGrid)" />
      <circle cx="310" cy="205" r="210" fill="url(#mapGlow)" />
      <ellipse
        cx="310"
        cy="205"
        rx="242"
        ry="144"
        fill="none"
        stroke="#7c8f8a"
        strokeWidth=".5"
        opacity=".2"
        transform="rotate(-24 310 205)"
      />
      <ellipse
        cx="310"
        cy="205"
        rx="242"
        ry="144"
        fill="none"
        stroke="#7c8f8a"
        strokeWidth=".5"
        opacity=".2"
        transform="rotate(24 310 205)"
      />
      <circle
        cx="310"
        cy="205"
        r="166"
        fill="none"
        stroke="#a89160"
        strokeDasharray="2 7"
        strokeWidth=".6"
        opacity=".45"
      />
      {agents.flatMap((a, i) =>
        agents.slice(i + 1).map((b, j) => {
          const k = i + j + 1,
            positive = (a.cooperation + b.cooperation) / 2 > 70;
          return (
            <line
              key={`${a.id}-${b.id}`}
              x1={positions[i].x}
              y1={positions[i].y}
              x2={positions[k].x}
              y2={positions[k].y}
              stroke={positive ? "#64c7c3" : "#b8a279"}
              strokeOpacity={
                a.id === selected || b.id === selected ? ".75" : ".17"
              }
              strokeWidth={positive ? "1.3" : ".7"}
              strokeDasharray={positive ? "" : "4 6"}
            />
          );
        }),
      )}
      <text
        x="310"
        y="198"
        textAnchor="middle"
        fill="#8aa09f"
        fontFamily="Arial"
        fontSize="14"
        letterSpacing="2"
      >
        {tx("SHARED INTERESTS")}
      </text>
      <text
        x="310"
        y="222"
        textAnchor="middle"
        fill="#d0c2a1"
        fontFamily="Georgia"
        fontSize="24"
      >
        {Math.round(
          agents.reduce((v, a) => v + a.cooperation, 0) / agents.length +
            round * 0.15,
        )}
        <tspan fontSize="14" fill="#829895">
          {" "}
          / 100
        </tspan>
      </text>
      {agents.map((a, i) => (
        <g
          key={a.id}
          role="button"
          tabIndex={0}
          aria-label={tx("Inspect {{country}} agent", { country: a.name })}
          onClick={() => onSelect(a.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(a.id);
            }
          }}
          style={{ cursor: "pointer" }}
        >
          <circle
            cx={positions[i].x}
            cy={positions[i].y}
            r="31"
            fill="#0c2530"
            stroke={a.id === selected ? "#7ed9d4" : "#b8a279"}
            strokeWidth={a.id === selected ? "2" : "1"}
          />
          {a.id === selected && (
            <circle
              cx={positions[i].x}
              cy={positions[i].y}
              r="37"
              fill="none"
              stroke="#64c7c3"
              strokeOpacity=".2"
            />
          )}
          <foreignObject
            x={positions[i].x - 23}
            y={positions[i].y - 15}
            width="46"
            height="30"
            pointerEvents="none"
          >
            <PreviewFlag country={a.id} />
          </foreignObject>
          <text
            x={positions[i].x}
            y={positions[i].y + 26}
            textAnchor="middle"
            fill={a.id === selected ? "#7ed9d4" : "#e8e1d1"}
            fontFamily="Georgia"
            fontSize="10"
          >
            {a.id}
          </text>
        </g>
      ))}
    </svg>
  );
}
