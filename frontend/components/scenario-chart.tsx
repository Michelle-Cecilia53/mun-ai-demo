"use client";
import {
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  Legend,
  ComposedChart,
} from "recharts";
import { initialWorld } from "@/lib/simulation";
import type { SimPoint } from "@/lib/types";
import { useLocale } from "@/lib/i18n";
export function ScenarioChart({
  points,
  compare = true,
  detail = false,
  world = false,
}: {
  points: SimPoint[];
  compare?: boolean;
  detail?: boolean;
  world?: boolean;
}) {
  const { tx, formatNumber, locale } = useLocale();
  const zh = locale === "zh-CN";
  const series = [
    {
      key: "cooperation",
      color: "#174568",
      label: zh ? "国际合作度" : "International cooperation",
    },
    {
      key: "trust",
      color: "#256e6c",
      label: zh ? "外交信任" : "Diplomatic trust",
    },
    {
      key: "fiscalSpace",
      color: "#a45b28",
      label: zh ? "财政承压能力" : "Fiscal capacity",
    },
    {
      key: "coverage",
      color: "#535ba4",
      label: zh ? "公共服务覆盖" : "Public-service coverage",
    },
  ] as const;
  const chartPoints = world
    ? points.map((point) => ({
        ...point,
        ...(point.world ?? (point.round === 0 ? initialWorld : {})),
      }))
    : points;

  const values = points.flatMap(({ cooperation, baseline }) =>
    compare ? [cooperation, baseline] : [cooperation],
  );
  const domain: [number, number] =
    detail && values.length
      ? [
          Math.max(0, 5 * Math.floor((Math.min(...values) - 5) / 5)),
          Math.min(100, 5 * Math.ceil((Math.max(...values) + 5) / 5)),
        ]
      : [0, 100];
  return (
    <div
      className="scenario-chart"
      role="img"
      aria-label={
        world
          ? zh
            ? "政治、经济与社会趋势"
            : "Political, economic and social trends"
          : tx(
              "Cooperation chart: current {{current}} percent, baseline {{baseline}} percent. {{count}} observations.",
              {
                current: formatNumber(points.at(-1)?.cooperation ?? 0),
                baseline: formatNumber(points.at(-1)?.baseline ?? 0),
                count: points.length,
              },
            )
      }
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        minHeight={180}
      >
        <ComposedChart
          data={
            chartPoints.length === 1
              ? [
                  ...chartPoints,
                  { ...chartPoints[0], round: chartPoints[0].round + 1 },
                ]
              : chartPoints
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
            fontSize={detail ? 13 : 9}
            tick={{ fill: "#89918b" }}
            minTickGap={30}
          />
          <YAxis
            domain={world ? [0, 100] : domain}
            tickLine={false}
            axisLine={false}
            fontSize={detail ? 13 : 9}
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
            formatter={(v) =>
              `${formatNumber(Number(Number(v).toFixed(1)))}${world ? " / 100" : "%"}`
            }
          />
          {world && <Legend />}
          {world &&
            series.map(({ key, color, label }) => (
              <Line
                key={key}
                name={label}
                dataKey={key}
                stroke={color}
                strokeWidth={3}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          {!world && (
            <Area
              name={tx("Current scenario")}
              type="monotone"
              dataKey="cooperation"
              stroke="#3b9392"
              strokeWidth={detail ? 3 : 2}
              dot={detail ? { r: 2 } : false}
              fill="url(#chartArea)"
              isAnimationActive={false}
            />
          )}
          {compare && (
            <Line
              name={
                world
                  ? zh
                    ? "合作度基线"
                    : "Cooperation baseline"
                  : tx("Illustrative baseline")
              }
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
