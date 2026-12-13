export const LATENCY = {
  fastMs: 5,    // below: fast (blue)
  normalMs: 20, // below: normal (green)
  slowMs: 50,   // below: slow (yellow), at or above: critical (red)
} as const;

export type LatencyLevel = "fast" | "normal" | "slow" | "critical";

export function latencyLevel(ms: number): LatencyLevel {
  if (ms < LATENCY.fastMs) return "fast";
  if (ms < LATENCY.normalMs) return "normal";
  if (ms < LATENCY.slowMs) return "slow";
  return "critical";
}

export const LATENCY_STYLE: Record<
  LatencyLevel,
  { label: string; cls: string; text: string }
> = {
  fast: {
    label: "Fast",
    cls: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
    text: "text-blue-600 dark:text-blue-400",
  },
  normal: {
    label: "Normal",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  slow: {
    label: "Slow",
    cls: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
    text: "text-yellow-600 dark:text-yellow-400",
  },
  critical: {
    label: "Critical",
    cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
    text: "text-red-600 dark:text-red-400",
  },
};