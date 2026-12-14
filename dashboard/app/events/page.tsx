import Link from "next/link";
import Header from "@/components/Header";
import { Badge, Card, LatencyLegend, LatencyPill } from "@/components/ui";
import { PAGE_SIZE, RANGES, getEvents, getTypes, periodParams, resolvePeriod } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

const DECISIONS = ["allow", "block", "monitor"];
const select =
  "mt-1 block rounded-md border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700";
const downloadBtn =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";

type Search = {
  range?: string; from?: string; to?: string;
  type?: string; decision?: string; page?: string;
};

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  // Never trust the URL: every filter is checked against a known list
  const period = resolvePeriod(sp);
  const types = await getTypes();
  const type = types.some((t) => t.code === sp.type) ? sp.type : undefined;
  const decision = DECISIONS.includes(sp.decision ?? "") ? sp.decision : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const { total, rows } = await getEvents({ period, type, decision, page });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const filterParams = () => {
    const q = new URLSearchParams(periodParams(period));
    if (type) q.set("type", type);
    if (decision) q.set("decision", decision);
    return q;
  };
  const href = (pageNumber: number) => {
    const q = filterParams();
    q.set("page", String(pageNumber));
    return `/events?${q.toString()}`;
  };
  const exportHref = (format: "csv" | "json") => {
    const q = filterParams();
    q.set("format", format);
    return `/api/export?${q.toString()}`;
  };

  const fromVal = period.key === "custom" ? period.from.toISOString().slice(0, 10) : "";
  const toVal =
    period.key === "custom"
      ? new Date(period.to.getTime() - 86_400_000).toISOString().slice(0, 10)
      : "";

  const pagerBtn = "rounded-md border border-zinc-200 px-3 py-1 text-sm dark:border-zinc-800";
  const disabled = "pointer-events-none opacity-40";

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <Header username={session.username} active="events" />

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="space-y-2">
          <form method="GET" className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-zinc-500">
              Range
              <select
                name="range"
                defaultValue={period.key === "custom" ? "24h" : period.key}
                className={select}
              >
                {Object.entries(RANGES).map(([k, r]) => (
                  <option key={k} value={k}>{r.label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-500">
              From (UTC)
              <input type="date" name="from" defaultValue={fromVal} className={select} />
            </label>
            <label className="text-xs text-zinc-500">
              To (UTC)
              <input type="date" name="to" defaultValue={toVal} className={select} />
            </label>
            <label className="text-xs text-zinc-500">
              Type
              <select name="type" defaultValue={type ?? ""} className={select}>
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t.code} value={t.code}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-500">
              Decision
              <select name="decision" defaultValue={decision ?? ""} className={select}>
                <option value="">All decisions</option>
                {DECISIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>
            <button className="rounded-md bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white dark:bg-white dark:text-black">
              Apply
            </button>
            <Link href="/events" className="py-1.5 text-sm text-zinc-500 underline">
              Reset
            </Link>

            <span className="ml-auto flex gap-2">
              <a href={exportHref("csv")} className={downloadBtn}>Download CSV</a>
              <a href={exportHref("json")} className={downloadBtn}>Download JSON</a>
            </span>
          </form>
          <p className="text-xs text-zinc-500">
            Showing: {period.label}. The dates are used only when both are filled in; otherwise the
            range applies.
          </p>
        </div>

        <LatencyLegend />

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-zinc-500">
                <tr>
                  <th className="pb-2">Time</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2">Decision</th>
                  <th className="pb-2">Request</th>
                  <th className="pb-2 text-right">Detection</th>
                  <th className="pb-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap py-2">{r.occurred_at.toLocaleString()}</td>
                    <td><Badge kind={r.type_code}>{r.type_label}</Badge></td>
                    <td>{r.decision ? <Badge kind={r.decision}>{r.decision}</Badge> : "-"}</td>
                    <td className="font-mono text-xs">
                      {r.http_method ?? ""} {r.path ?? ""}
                    </td>
                    <td className="text-right"><LatencyPill ms={r.processing_ms} /></td>
                    <td className="text-right">{r.anomaly_score?.toFixed(2) ?? "-"}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-500">
                      No events match these filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
            <span>
              {from}-{to} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <Link
                href={href(page - 1)}
                className={`${pagerBtn} ${page <= 1 ? disabled : ""}`}
              >
                Previous
              </Link>
              <span>Page {page} of {pages}</span>
              <Link
                href={href(page + 1)}
                className={`${pagerBtn} ${page >= pages ? disabled : ""}`}
              >
                Next
              </Link>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}