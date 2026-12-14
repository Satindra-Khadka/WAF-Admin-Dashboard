import { pool } from "@/lib/db";
import { LATENCY } from "@/lib/latency";

// ---------- Periods ----------

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
export const MAX_SPAN_DAYS = 366;

export const RANGES = {
  "1h": { label: "Last hour", ms: HOUR_MS },
  "24h": { label: "Last 24 hours", ms: DAY_MS },
  "7d": { label: "Last 7 days", ms: 7 * DAY_MS },
  "30d": { label: "Last 30 days", ms: 30 * DAY_MS },
} as const;

export type RangeKey = keyof typeof RANGES;

export type Period = {
  key: RangeKey | "custom";
  label: string;
  from: Date; // inclusive
  to: Date; // exclusive
  bucket: string; // chart bucket size (Postgres interval)
};

function bucketFor(spanMs: number): string {
  if (spanMs <= 3 * HOUR_MS) return "1 minute";
  if (spanMs <= 36 * HOUR_MS) return "30 minutes";
  if (spanMs <= 10 * DAY_MS) return "6 hours";
  return "1 day";
}

function parseDay(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  // Rejects impossible dates such as 2026-02-31, which JS would silently roll over
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : d;
}

// Turns URL parameters into a validated period. Anything invalid falls back to 24h.
export function resolvePeriod(sp: { range?: string; from?: string; to?: string }): Period {
  const from = parseDay(sp.from);
  const last = parseDay(sp.to);
  if (from && last && from <= last) {
    const to = new Date(last.getTime() + DAY_MS); // the end date itself is included
    const span = to.getTime() - from.getTime();
    if (span <= MAX_SPAN_DAYS * DAY_MS) {
      return {
        key: "custom",
        label: `${sp.from} to ${sp.to} (UTC)`,
        from,
        to,
        bucket: bucketFor(span),
      };
    }
  }

  const key: RangeKey =
    sp.range && Object.hasOwn(RANGES, sp.range) ? (sp.range as RangeKey) : "24h";
  const now = Date.now();
  const span = RANGES[key].ms;
  return {
    key,
    label: RANGES[key].label,
    from: new Date(now - span),
    to: new Date(now),
    bucket: bucketFor(span),
  };
}

// URL parameters that reproduce a period (for links and export URLs)
export function periodParams(p: Period): string {
  if (p.key !== "custom") return `range=${p.key}`;
  const from = p.from.toISOString().slice(0, 10);
  const to = new Date(p.to.getTime() - DAY_MS).toISOString().slice(0, 10);
  return `from=${from}&to=${to}`;
}

// ---------- Overview ----------

export async function getKpis(p: Period) {
  const span = p.to.getTime() - p.from.getTime();
  const prevFrom = new Date(p.from.getTime() - span);
  const { rows } = await pool.query(
    `SELECT
       count(*) FILTER (WHERE occurred_at >= $2)::int AS total,
       count(*) FILTER (WHERE occurred_at >= $2 AND decision = 'block')::int AS blocked,
       count(*) FILTER (WHERE occurred_at >= $2 AND is_threat)::int AS threats,
       coalesce(avg(processing_ms) FILTER (WHERE occurred_at >= $2), 0)::float AS avg_ms,
       coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY processing_ms)
                FILTER (WHERE occurred_at >= $2), 0)::float AS p95_ms,
       count(*) FILTER (WHERE occurred_at < $2)::int AS prev_total
     FROM events_enriched
     WHERE occurred_at >= $1 AND occurred_at < $3`,
    [prevFrom, p.from, p.to]
  );
  return rows[0] as {
    total: number; blocked: number; threats: number;
    avg_ms: number; p95_ms: number; prev_total: number;
  };
}

export async function getTrafficSeries(p: Period) {
  const { rows } = await pool.query(
    `SELECT date_bin($3::interval, occurred_at, TIMESTAMPTZ '2000-01-01') AS bucket,
            count(*) FILTER (WHERE decision = 'block')::int AS blocked,
            count(*) FILTER (WHERE decision IS DISTINCT FROM 'block')::int AS allowed
     FROM request_events
     WHERE occurred_at >= $1 AND occurred_at < $2
     GROUP BY 1 ORDER BY 1`,
    [p.from, p.to, p.bucket]
  );
  return rows.map((r) => ({
    bucket: (r.bucket as Date).toISOString(),
    blocked: r.blocked as number,
    allowed: r.allowed as number,
  }));
}

export async function getLatencySeries(p: Period) {
  const { rows } = await pool.query(
    `SELECT date_bin($3::interval, occurred_at, TIMESTAMPTZ '2000-01-01') AS bucket,
            round(avg(processing_ms)::numeric, 2)::float AS avg_ms,
            round((percentile_cont(0.95) WITHIN GROUP (ORDER BY processing_ms))::numeric, 2)::float AS p95_ms
     FROM request_events
     WHERE occurred_at >= $1 AND occurred_at < $2
     GROUP BY 1 ORDER BY 1`,
    [p.from, p.to, p.bucket]
  );
  return rows.map((r) => ({
    bucket: (r.bucket as Date).toISOString(),
    avg_ms: r.avg_ms as number,
    p95_ms: r.p95_ms as number,
  }));
}

export async function getTypeBreakdown(p: Period) {
  const { rows } = await pool.query(
    `SELECT type_code, type_label, count(*)::int AS n
     FROM events_enriched
     WHERE occurred_at >= $1 AND occurred_at < $2
     GROUP BY type_code, type_label ORDER BY n DESC`,
    [p.from, p.to]
  );
  return rows as { type_code: string; type_label: string; n: number }[];
}

export async function getRecentThreats(p: Period) {
  const { rows } = await pool.query(
    `SELECT id, occurred_at, type_code, type_label, decision,
            http_method, path, processing_ms, anomaly_score
     FROM events_enriched
     WHERE is_threat AND occurred_at >= $1 AND occurred_at < $2
     ORDER BY occurred_at DESC LIMIT 10`,
    [p.from, p.to]
  );
  return rows as {
    id: number; occurred_at: Date; type_code: string; type_label: string;
    decision: string | null; http_method: string | null; path: string | null;
    processing_ms: number; anomaly_score: number | null;
  }[];
}

// ---------- Events page and export ----------

export const PAGE_SIZE = 25;
export const DECISIONS = ["allow", "block", "monitor"];
export const EXPORT_LIMIT = 100000;

export type EventRow = {
  id: number; occurred_at: Date; type_code: string; type_label: string;
  decision: string | null; http_method: string | null; path: string | null;
  processing_ms: number; anomaly_score: number | null;
};

export async function getTypes() {
  const { rows } = await pool.query(
    "SELECT code, label FROM request_types ORDER BY severity DESC, code"
  );
  return rows as { code: string; label: string }[];
}

export async function getEvents(f: {
  period: Period;
  type?: string;
  decision?: string;
  page: number;
}) {
  const params: unknown[] = [f.period.from, f.period.to];
  const where = ["occurred_at >= $1", "occurred_at < $2"];

  if (f.type) {
    params.push(f.type);
    where.push(`type_code = $${params.length}`);
  }
  if (f.decision) {
    params.push(f.decision);
    where.push(`decision = $${params.length}::request_decision`);
  }
  const whereSql = where.join(" AND ");

  const count = await pool.query(
    `SELECT count(*)::int AS n FROM events_enriched WHERE ${whereSql}`,
    params
  );
  const total: number = count.rows[0].n;

  const limitIdx = params.length + 1;
  const { rows } = await pool.query(
    `SELECT id, occurred_at, type_code, type_label, decision,
            http_method, path, processing_ms, anomaly_score
     FROM events_enriched
     WHERE ${whereSql}
     ORDER BY occurred_at DESC, id DESC
     LIMIT $${limitIdx} OFFSET $${limitIdx + 1}`,
    [...params, PAGE_SIZE, (f.page - 1) * PAGE_SIZE]
  );

  return { total, rows: rows as EventRow[] };
}

export async function getEventsForExport(f: {
  period: Period;
  type?: string;
  decision?: string;
}) {
  const params: unknown[] = [f.period.from, f.period.to];
  const where = ["occurred_at >= $1", "occurred_at < $2"];

  if (f.type) {
    params.push(f.type);
    where.push(`type_code = $${params.length}`);
  }
  if (f.decision) {
    params.push(f.decision);
    where.push(`decision = $${params.length}::request_decision`);
  }
  params.push(EXPORT_LIMIT);

  const { rows } = await pool.query(
    `SELECT id, occurred_at, type_code, type_label, decision,
            http_method, path, processing_ms, anomaly_score
     FROM events_enriched
     WHERE ${where.join(" AND ")}
     ORDER BY occurred_at DESC, id DESC
     LIMIT $${params.length}`,
    params
  );
  return rows as EventRow[];
}

// ---------- Analytics ----------

// Request types over time: one column per type code, ready for a stacked chart
export async function getTypeSeries(p: Period) {
  const { rows } = await pool.query(
    `SELECT date_bin($3::interval, occurred_at, TIMESTAMPTZ '2000-01-01') AS bucket,
            type_code, count(*)::int AS n
     FROM events_enriched
     WHERE occurred_at >= $1 AND occurred_at < $2
     GROUP BY 1, 2 ORDER BY 1`,
    [p.from, p.to, p.bucket]
  );
  const byBucket = new Map<string, Record<string, number | string>>();
  for (const r of rows) {
    const key = (r.bucket as Date).toISOString();
    const row = byBucket.get(key) ?? { bucket: key };
    row[r.type_code as string] = r.n as number;
    byBucket.set(key, row);
  }
  return [...byBucket.values()];
}

// How many requests fall into each detection-time level (thresholds from lib/latency.ts)
export async function getLatencyDistribution(p: Period) {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE processing_ms < $3)::int AS fast,
            count(*) FILTER (WHERE processing_ms >= $3 AND processing_ms < $4)::int AS normal,
            count(*) FILTER (WHERE processing_ms >= $4 AND processing_ms < $5)::int AS slow,
            count(*) FILTER (WHERE processing_ms >= $5)::int AS critical
     FROM request_events
     WHERE occurred_at >= $1 AND occurred_at < $2`,
    [p.from, p.to, LATENCY.fastMs, LATENCY.normalMs, LATENCY.slowMs]
  );
  const r = rows[0] as { fast: number; normal: number; slow: number; critical: number };
  return [
    { level: "fast", label: `Fast (<${LATENCY.fastMs} ms)`, count: r.fast },
    { level: "normal", label: `Normal (${LATENCY.fastMs}-${LATENCY.normalMs})`, count: r.normal },
    { level: "slow", label: `Slow (${LATENCY.normalMs}-${LATENCY.slowMs})`, count: r.slow },
    { level: "critical", label: `Critical (${LATENCY.slowMs}+)`, count: r.critical },
  ];
}

export async function getDecisionSplit(p: Period) {
  const { rows } = await pool.query(
    `SELECT coalesce(decision::text, 'unknown') AS decision, count(*)::int AS n
     FROM request_events
     WHERE occurred_at >= $1 AND occurred_at < $2
     GROUP BY 1 ORDER BY n DESC`,
    [p.from, p.to]
  );
  return rows as { decision: string; n: number }[];
}

export async function getTopTargets(p: Period) {
  const { rows } = await pool.query(
    `SELECT coalesce(path, '(unknown)') AS path,
            count(*)::int AS n,
            count(*) FILTER (WHERE decision = 'block')::int AS blocked
     FROM events_enriched
     WHERE is_threat AND occurred_at >= $1 AND occurred_at < $2
     GROUP BY 1 ORDER BY n DESC LIMIT 8`,
    [p.from, p.to]
  );
  return rows as { path: string; n: number; blocked: number }[];
}

// Weekday x hour grid in UTC: grid[0] is Monday, grid[6] is Sunday
export async function getHeatmap(p: Period, threatsOnly: boolean) {
  const { rows } = await pool.query(
    `SELECT extract(isodow FROM occurred_at AT TIME ZONE 'UTC')::int AS dow,
            extract(hour   FROM occurred_at AT TIME ZONE 'UTC')::int AS hour,
            count(*)::int AS n
     FROM events_enriched
     WHERE occurred_at >= $1 AND occurred_at < $2
       AND ($3::boolean = false OR is_threat)
     GROUP BY 1, 2`,
    [p.from, p.to, threatsOnly]
  );
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of rows) grid[(r.dow as number) - 1][r.hour as number] = r.n as number;
  return grid;
}

// ---------- Alerts (fixed recent windows, independent of the selected period) ----------

export type Alert = { level: "critical" | "warning"; title: string; detail: string };

// Slow/critical thresholds come from lib/latency.ts
export const ALERT_RULES = {
  windowMinutes: 15,
  spikeFactor: 3,
  spikeMinBlocked: 10,
  silentMinutes: 5,
  // latency degradation
  degradeWindowMinutes: 5,
  degradeMinRequests: 10,
  degradeWarnShare: 0.3, // 30% of requests slow or worse -> warning
  degradeFailShare: 0.5, // 50% of requests critical -> failure
  recentCount: 20, // "quick succession": the most recent N requests...
  recentCriticalCount: 10, // ...of which this many are critical -> failure
};

export async function getAlerts(): Promise<Alert[]> {
  const w = ALERT_RULES.windowMinutes;

  const [traffic, latency] = await Promise.all([
    pool.query(
      `WITH w AS (SELECT $1::interval AS span)
       SELECT
         count(*) FILTER (WHERE occurred_at >= now() - span AND decision = 'block')::int AS blocked_now,
         count(*) FILTER (WHERE occurred_at <  now() - span AND decision = 'block')::int AS blocked_prev,
         coalesce(extract(epoch FROM now() - max(occurred_at)), 1e9)::float AS seconds_since_last
       FROM request_events, w
       WHERE occurred_at >= now() - 2 * span`,
      [`${w} minutes`]
    ),
    pool.query(
      `WITH recent AS (
         SELECT processing_ms FROM request_events
         WHERE occurred_at >= now() - $4::interval
         ORDER BY occurred_at DESC LIMIT $1
       ),
       win AS (
         SELECT count(*)::int AS n,
                count(*) FILTER (WHERE processing_ms >= $2)::int AS slow,
                count(*) FILTER (WHERE processing_ms >= $3)::int AS critical
         FROM request_events
         WHERE occurred_at >= now() - $4::interval
       )
       SELECT (SELECT count(*) FROM recent)::int AS recent_n,
              (SELECT count(*) FROM recent WHERE processing_ms >= $3)::int AS recent_critical,
              win.n, win.slow, win.critical
       FROM win`,
      [
        ALERT_RULES.recentCount,
        LATENCY.normalMs,
        LATENCY.slowMs,
        `${ALERT_RULES.degradeWindowMinutes} minutes`,
      ]
    ),
  ]);

  const t = traffic.rows[0] as {
    blocked_now: number; blocked_prev: number; seconds_since_last: number;
  };
  const L = latency.rows[0] as {
    recent_n: number; recent_critical: number; n: number; slow: number; critical: number;
  };
  const alerts: Alert[] = [];

  // 1. Engine silent
  if (t.seconds_since_last > ALERT_RULES.silentMinutes * 60) {
    alerts.push({
      level: "critical",
      title: "Detection engine silent.",
      detail:
        t.seconds_since_last > 1e8
          ? `No events received in the last ${w * 2} minutes.`
          : `No events received for ${Math.floor(t.seconds_since_last / 60)} minutes.`,
    });
  }

  // 2. Blocked-request spike
  if (
    t.blocked_now >= ALERT_RULES.spikeMinBlocked &&
    t.blocked_now >= ALERT_RULES.spikeFactor * Math.max(t.blocked_prev, 1)
  ) {
    alerts.push({
      level: "critical",
      title: "Blocked-request spike.",
      detail: `${t.blocked_now} blocked in the last ${w} minutes (previous ${w} minutes: ${t.blocked_prev}).`,
    });
  }

  // 3. Latency degradation
  const share = (x: number) => (L.n ? x / L.n : 0);
  const enough = L.n >= ALERT_RULES.degradeMinRequests;
  const quick =
    L.recent_n >= ALERT_RULES.recentCount &&
    L.recent_critical >= ALERT_RULES.recentCriticalCount;
  const failing = enough && share(L.critical) >= ALERT_RULES.degradeFailShare;

  if (quick || failing) {
    alerts.push({
      level: "critical",
      title: "Possible detection-engine failure.",
      detail: quick
        ? `${L.recent_critical} of the last ${L.recent_n} requests took ${LATENCY.slowMs} ms or more.`
        : `${Math.round(share(L.critical) * 100)}% of requests in the last ${ALERT_RULES.degradeWindowMinutes} minutes took ${LATENCY.slowMs} ms or more.`,
    });
  } else if (enough && share(L.slow) >= ALERT_RULES.degradeWarnShare) {
    alerts.push({
      level: "warning",
      title: "Detection is slowing down.",
      detail: `${Math.round(share(L.slow) * 100)}% of requests in the last ${ALERT_RULES.degradeWindowMinutes} minutes took ${LATENCY.normalMs} ms or more.`,
    });
  }

  return alerts;
}