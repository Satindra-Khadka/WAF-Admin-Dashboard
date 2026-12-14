"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

type TrafficPoint = { bucket: string; allowed: number; blocked: number };
type LatencyPoint = { bucket: string; avg_ms: number; p95_ms: number };

const fmt = (v: unknown) =>
  new Date(String(v)).toLocaleString([], {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });

const axis = { fontSize: 11, fill: "#71717a" };
const grid = "#71717a33";

export function TrafficChart({ data }: { data: TrafficPoint[] }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
          <XAxis dataKey="bucket" tickFormatter={fmt} minTickGap={50} tick={axis} />
          <YAxis allowDecimals={false} tick={axis} width={36} />
          <Tooltip labelFormatter={fmt} />
          <Legend />
          <Bar dataKey="allowed" name="Allowed" stackId="t" fill="#10b981" />
          <Bar dataKey="blocked" name="Blocked" stackId="t" fill="#ef4444" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LatencyChart({ data }: { data: LatencyPoint[] }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
          <XAxis dataKey="bucket" tickFormatter={fmt} minTickGap={50} tick={axis} />
          <YAxis tick={axis} width={36} />
          <Tooltip labelFormatter={fmt} />
          <Legend />
          <Line dataKey="avg_ms" name="Average" stroke="#3b82f6" dot={false} strokeWidth={2} />
          <Line dataKey="p95_ms" name="95th percentile" stroke="#f59e0b" dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const TYPE_COLORS: Record<string, string> = {
  normal: "#10b981",
  sqli: "#ef4444",
  xss: "#f97316",
  anomaly: "#f59e0b",
};
const FALLBACKS = ["#6366f1", "#14b8a6", "#ec4899", "#8b5cf6"];

export function TypeSeriesChart({
  data, types,
}: {
  data: Record<string, number | string>[];
  types: { code: string; label: string }[];
}) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
          <XAxis dataKey="bucket" tickFormatter={fmt} minTickGap={50} tick={axis} />
          <YAxis allowDecimals={false} tick={axis} width={36} />
          <Tooltip labelFormatter={fmt} />
          <Legend />
          {types.map((t, i) => (
            <Bar
              key={t.code}
              dataKey={t.code}
              name={t.label}
              stackId="t"
              fill={TYPE_COLORS[t.code] ?? FALLBACKS[i % FALLBACKS.length]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const LEVEL_HEX: Record<string, string> = {
  fast: "#3b82f6",
  normal: "#10b981",
  slow: "#eab308",
  critical: "#ef4444",
};

export function LatencyDistributionChart({
  data,
}: {
  data: { level: string; label: string; count: number }[];
}) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={axis} />
          <YAxis allowDecimals={false} tick={axis} width={36} />
          <Tooltip />
          <Bar dataKey="count" name="Requests">
            {data.map((d) => (
              <Cell key={d.level} fill={LEVEL_HEX[d.level]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const DECISION_HEX: Record<string, string> = {
  allow: "#10b981",
  block: "#ef4444",
  monitor: "#f59e0b",
  unknown: "#a1a1aa",
};

export function DecisionDonut({ data }: { data: { decision: string; n: number }[] }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="n" nameKey="decision" innerRadius={60} outerRadius={95} paddingAngle={2}>
            {data.map((d) => (
              <Cell key={d.decision} fill={DECISION_HEX[d.decision] ?? "#a1a1aa"} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}