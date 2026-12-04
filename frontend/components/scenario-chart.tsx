"use client";
import {
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  ComposedChart,
} from "recharts";
import type { SimPoint } from "@/lib/types";
import { useLocale } from "@/lib/i18n";
export function ScenarioChart({
  points,
  compare = true,
}: {
  points: SimPoint[];
  compare?: boolean;
}) {
  const { tx, formatNumber } = useLocale();
  return (
    <div
      className="scenario-chart"
      role="img"
      aria-label={tx(
        "Cooperation chart: current {{current}} percent, baseline {{baseline}} percent. {{count}} observations.",
        {
          current: formatNumber(points.at(-1)?.cooperation ?? 0),
          baseline: formatNumber(points.at(-1)?.baseline ?? 0),
          count: points.length,
        },
      )}
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        minHeight={180}
      >
        <ComposedChart
          data={
            points.length === 1
              ? [...points, { ...points[0], round: 1 }]
              : points
          }
          margin={{ top: 12, right: 10, left: -24, bottom: 4 }}
        >
          <defs>
            <linearGradient id="chartArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4aa5a1" stopOpacity={0.13} />
              <stop offset="100%" stopColor="#4aa5a1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="#d9d7cd"
            strokeDasharray="2 4"
            vertical={false}
          />
          <XAxis
            dataKey="round"
            tickLine={false}
            axisLine={false}
            fontSize={9}
            tick={{ fill: "#89918b" }}
            minTickGap={30}
          />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            fontSize={9}
            tick={{ fill: "#89918b" }}
          />
          <Tooltip
            contentStyle={{
              background: "#fcfaf5",
              border: "1px solid #c5bca6",
              borderRadius: 2,
              fontSize: 11,
            }}
            labelFormatter={(v) => `${tx("Round")} ${v}`}
            formatter={(v) => `${formatNumber(Number(Number(v).toFixed(1)))}%`}
          />
          <Area
            name={tx("Current scenario")}
            type="monotone"
            dataKey="cooperation"
            stroke="#3b9392"
            strokeWidth={2}
            fill="url(#chartArea)"
            isAnimationActive={false}
          />
          {compare && (
            <Line
              name={tx("Illustrative baseline")}
              type="monotone"
              dataKey="baseline"
              stroke="#b09a6a"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
