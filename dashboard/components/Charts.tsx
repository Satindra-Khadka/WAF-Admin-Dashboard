"use client";

import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

type TrafficPoint = { bucket: string; allowed: number; blocked: number };
type LatencyPoint = { bucket: string; avg_ms: number; p95_ms: number };

const fmt = (v: unknown) =>
  new Date(String(v)).toLocaleString([], {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });

const axis = { fontSize: 11, fill: "#71717a" };

export function TrafficChart({ data }: { data: TrafficPoint[] }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#71717a33" vertical={false} />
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
          <CartesianGrid strokeDasharray="3 3" stroke="#71717a33" vertical={false} />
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