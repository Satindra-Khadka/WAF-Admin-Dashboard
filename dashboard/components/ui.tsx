import type { ReactNode } from "react";

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      {title && <h2 className="mb-4 text-sm font-medium text-zinc-500">{title}</h2>}
      {children}
    </div>
  );
}

export function KpiCard({
  label, value, hint, tone = "default",
}: { label: string; value: string; hint?: string; tone?: "default" | "danger" }) {
  return (
    <Card>
      <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${tone === "danger" ? "text-red-600 dark:text-red-400" : ""}`}>
        {value}
      </div>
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