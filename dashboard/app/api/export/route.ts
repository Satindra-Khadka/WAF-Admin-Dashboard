import {
  DECISIONS, getEventsForExport, getTypes, parseRange, EXPORT_LIMIT,
} from "@/lib/queries";
import { getSession } from "@/lib/session";

import { audit } from "@/lib/audit";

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

  // Never trust the URL: every filter is checked against a known list
  const range = parseRange(sp.get("range") ?? undefined);
  const types = await getTypes();
  const type = types.find((t) => t.code === sp.get("type"))?.code;
  const decision = DECISIONS.find((d) => d === sp.get("decision"));
  const format = sp.get("format") === "json" ? "json" : "csv";

  const rows = await getEventsForExport({ range, type, decision });

  await audit(
    "export",
    session.username.toLowerCase(),
    '${format} range=${range} type=${type ?? "all"} decision=${decision ?? "all"} rows=${rows.length}'
  );

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `waf-telemetry-${range}-${stamp}.${format}`;
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="${filename}"`,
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