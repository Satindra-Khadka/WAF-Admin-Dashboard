import type { ReactNode } from "react";
import {
  LATENCY,
  LATENCY_STYLE,
  latencyLevel,
  type LatencyLevel,
} from "@/lib/latency";

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      {title && <h2 className="mb-4 text-sm font-medium text-zinc-500">{title}</h2>}
      {children}
    </div>
  );
}

export function KpiCard({
  label, value, hint, tone = "default", valueClass,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "danger";
  valueClass?: string;
}) {
  const color = valueClass ?? (tone === "danger" ? "text-red-600 dark:text-red-400" : "");
  return (
    <Card>
      <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${color}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </Card>
  );
}

const BADGE: Record<string, string> = {
  normal: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  allow: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  sqli: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  block: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  xss: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  anomaly: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  monitor: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

export function Badge({ kind, children }: { kind: string; children: ReactNode }) {
  const cls = BADGE[kind] ?? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

export function LatencyPill({ ms }: { ms: number }) {
  const s = LATENCY_STYLE[latencyLevel(ms)];
  return (
    <span
      title={s.label}
      className={`rounded-md px-2 py-0.5 font-mono text-xs font-medium ${s.cls}`}
    >
      {ms.toFixed(1)} ms
    </span>
  );
}

export function LatencyLegend() {
  const items: [LatencyLevel, string][] = [
    ["fast", `under ${LATENCY.fastMs} ms`],
    ["normal", `${LATENCY.fastMs}-${LATENCY.normalMs} ms`],
    ["slow", `${LATENCY.normalMs}-${LATENCY.slowMs} ms`],
    ["critical", `${LATENCY.slowMs} ms or more`],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
      <span>Detection time:</span>
      {items.map(([level, range]) => (
        <span key={level} className={`rounded-md px-2 py-0.5 ${LATENCY_STYLE[level].cls}`}>
          {LATENCY_STYLE[level].label} ({range})
        </span>
      ))}
    </div>
  );
}