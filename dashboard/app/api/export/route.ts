import { audit } from "@/lib/audit";
import {
  DECISIONS, EXPORT_LIMIT, getEventsForExport, getTypes, resolvePeriod,
} from "@/lib/queries";
import { getSession } from "@/lib/session";

// CSV cell escaping, plus protection against formula injection:
// a text cell starting with = + - @ (or tab/CR) can run as a formula in Excel.
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const COLUMNS = [
  "id", "occurred_at", "type_code", "type_label", "decision",
  "http_method", "path", "processing_ms", "anomaly_score",
] as const;

export async function GET(request: Request) {
  // The proxy already redirects anonymous users; this is the real check
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const sp = new URL(request.url).searchParams;

  // Never trust the URL: the period and every filter are validated
  const period = resolvePeriod({
    range: sp.get("range") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
  });
  const types = await getTypes();
  const type = types.find((t) => t.code === sp.get("type"))?.code;
  const decision = DECISIONS.find((d) => d === sp.get("decision"));
  const format = sp.get("format") === "json" ? "json" : "csv";

  const rows = await getEventsForExport({ period, type, decision });

  await audit(
    "export",
    session.username.toLowerCase(),
    `${format} ${period.label} type=${type ?? "all"} decision=${decision ?? "all"} rows=${rows.length}`
  );

  const first = period.from.toISOString().slice(0, 10);
  const last = new Date(period.to.getTime() - 1).toISOString().slice(0, 10);
  const stamp = new Date().toISOString().slice(0, 10);
  const base =
    period.key === "custom"
      ? `waf-telemetry-${first}_to_${last}`
      : `waf-telemetry-${period.key}-${stamp}`;

  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="${base}.${format}"`,
    "X-Truncated": rows.length >= EXPORT_LIMIT ? "true" : "false",
  };

  if (format === "json") {
    return new Response(JSON.stringify(rows, null, 2), {
      headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const lines = [COLUMNS.join(",")];
  for (const r of rows) lines.push(COLUMNS.map((c) => csvCell(r[c])).join(","));

  // BOM so Excel reads the file as UTF-8
  return new Response("\uFEFF" + lines.join("\r\n") + "\r\n", {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
  });
}