import { pool } from "@/lib/db";

export const RANGES = {
  "1h": { label: "Last hour", window: "1 hour", bucket: "1 minute" },
  "24h": { label: "Last 24 hours", window: "24 hours", bucket: "30 minutes" },
  "7d": { label: "Last 7 days", window: "7 days", bucket: "6 hours" },
} as const;

export type RangeKey = keyof typeof RANGES;

export function parseRange(value?: string): RangeKey {
  return value && Object.hasOwn(RANGES, value) ? (value as RangeKey) : "24h";
}

export async function getKpis(range: RangeKey) {
  const { rows } = await pool.query(
    `WITH w AS (SELECT $1::interval AS span)
     SELECT
       count(*) FILTER (WHERE occurred_at >= now() - span)::int AS total,
       count(*) FILTER (WHERE occurred_at >= now() - span AND decision = 'block')::int AS blocked,
       count(*) FILTER (WHERE occurred_at >= now() - span AND is_threat)::int AS threats,
       coalesce(avg(processing_ms) FILTER (WHERE occurred_at >= now() - span), 0)::float AS avg_ms,
       coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY processing_ms)
                FILTER (WHERE occurred_at >= now() - span), 0)::float AS p95_ms,
       count(*) FILTER (WHERE occurred_at < now() - span)::int AS prev_total
     FROM events_enriched, w
     WHERE occurred_at >= now() - 2 * span`,
    [RANGES[range].window]
  );
  return rows[0] as {
    total: number; blocked: number; threats: number;
    avg_ms: number; p95_ms: number; prev_total: number;
  };
}

export async function getTrafficSeries(range: RangeKey) {
  const { window, bucket } = RANGES[range];
  const { rows } = await pool.query(
    `SELECT date_bin($2::interval, occurred_at, TIMESTAMPTZ '2000-01-01') AS bucket,
            count(*) FILTER (WHERE decision = 'block')::int AS blocked,
            count(*) FILTER (WHERE decision IS DISTINCT FROM 'block')::int AS allowed
     FROM request_events
     WHERE occurred_at >= now() - $1::interval
     GROUP BY 1 ORDER BY 1`,
    [window, bucket]
  );
  return rows.map((r) => ({
    bucket: (r.bucket as Date).toISOString(),
    blocked: r.blocked as number,
    allowed: r.allowed as number,
  }));
}

export async function getLatencySeries(range: RangeKey) {
  const { window, bucket } = RANGES[range];
  const { rows } = await pool.query(
    `SELECT date_bin($2::interval, occurred_at, TIMESTAMPTZ '2000-01-01') AS bucket,
            round(avg(processing_ms)::numeric, 2)::float AS avg_ms,
            round((percentile_cont(0.95) WITHIN GROUP (ORDER BY processing_ms))::numeric, 2)::float AS p95_ms
     FROM request_events
     WHERE occurred_at >= now() - $1::interval
     GROUP BY 1 ORDER BY 1`,
    [window, bucket]
  );
  return rows.map((r) => ({
    bucket: (r.bucket as Date).toISOString(),
    avg_ms: r.avg_ms as number,
    p95_ms: r.p95_ms as number,
  }));
}

export async function getTypeBreakdown(range: RangeKey) {
  const { rows } = await pool.query(
    `SELECT type_code, type_label, count(*)::int AS n
     FROM events_enriched
     WHERE occurred_at >= now() - $1::interval
     GROUP BY type_code, type_label ORDER BY n DESC`,
    [RANGES[range].window]
  );
  return rows as { type_code: string; type_label: string; n: number }[];
}

export async function getRecentThreats(range: RangeKey) {
  const { rows } = await pool.query(
    `SELECT id, occurred_at, type_code, type_label, decision,
            http_method, path, processing_ms, anomaly_score
     FROM events_enriched
     WHERE is_threat AND occurred_at >= now() - $1::interval
     ORDER BY occurred_at DESC LIMIT 10`,
    [RANGES[range].window]
  );
  return rows as {
    id: number; occurred_at: Date; type_code: string; type_label: string;
    decision: string | null; http_method: string | null; path: string | null;
    processing_ms: number; anomaly_score: number | null;
  }[];
}