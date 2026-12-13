import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import { logout } from "@/app/login/actions";
import { requireAdmin } from "@/lib/session";
import { LatencyChart, TrafficChart } from "@/components/Charts";
import { Badge, Card, KpiCard } from "@/components/ui";
import {
  RANGES, getKpis, getLatencySeries, getRecentThreats,
  getTrafficSeries, getTypeBreakdown, parseRange,
} from "@/lib/queries";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const session = await requireAdmin();


  const range = parseRange((await searchParams).range);

  const [kpi, traffic, latency, types, threats] = await Promise.all([
    getKpis(range),
    getTrafficSeries(range),
    getLatencySeries(range),
    getTypeBreakdown(range),
    getRecentThreats(range),
  ]);

  const delta =
    kpi.prev_total > 0 ? ((kpi.total - kpi.prev_total) / kpi.prev_total) * 100 : null;
  const blockRate = kpi.total ? (kpi.blocked / kpi.total) * 100 : 0;
  const max = Math.max(...types.map((t) => t.n), 1);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <AutoRefresh seconds={5} />

      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold">Smart WAF Admin</h1>
            <p className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Live, refreshes every 5 s
            </p>
          </div>
          <div className="flex items-center gap-3">
            <nav className="flex gap-1 rounded-lg border border-zinc-200 p-1 text-sm dark:border-zinc-800">
              {Object.entries(RANGES).map(([key, r]) => (
                <Link
                  key={key}
                  href={`/?range=${key}`}
                  title={r.label}
                  className={`rounded-md px-3 py-1 ${
                    key === range
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                  }`}
                >
                  {key}
                </Link>
              ))}
            </nav>

            <form action={logout}>
              <button className="rounded-md border border-zinc-200 px-3 py-1 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900">
                Sign out ({session.username})
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label="Total requests"
            value={kpi.total.toLocaleString()}
            hint={
              delta === null
                ? "no previous period"
                : `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}% vs previous period`
            }
          />
          <KpiCard
            label="Blocked"
            value={kpi.blocked.toLocaleString()}
            hint={`${blockRate.toFixed(1)}% of traffic`}
            tone="danger"
          />
          <KpiCard
            label="Avg detection time"
            value={`${kpi.avg_ms.toFixed(1)} ms`}
            hint="detection engine only"
          />
          <KpiCard
            label="p95 detection time"
            value={`${kpi.p95_ms.toFixed(1)} ms`}
            hint="95% of requests are faster"
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card title="Traffic over time">
            <TrafficChart data={traffic} />
          </Card>
          <Card title="Detection latency (ms)">
            <LatencyChart data={latency} />
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card title="Requests by type">
            <div className="space-y-3">
              {types.map((t) => (
                <div key={t.type_code} className="text-sm">
                  <div className="mb-1 flex justify-between">
                    <span>{t.type_label}</span>
                    <span className="text-zinc-500">{t.n.toLocaleString()}</span>
                  </div>
                  <div className="h-2 rounded bg-zinc-100 dark:bg-zinc-900">
                    <div
                      className="h-2 rounded bg-blue-500"
                      style={{ width: `${(t.n / max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="lg:col-span-2">
            <Card title="Recent threats">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-zinc-500">
                    <tr>
                      <th className="pb-2">Time</th>
                      <th className="pb-2">Type</th>
                      <th className="pb-2">Decision</th>
                      <th className="pb-2">Request</th>
                      <th className="pb-2 text-right">Detection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                    {threats.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 whitespace-nowrap">{r.occurred_at.toLocaleString()}</td>
                        <td><Badge kind={r.type_code}>{r.type_label}</Badge></td>
                        <td>
                          {r.decision ? <Badge kind={r.decision}>{r.decision}</Badge> : "-"}
                        </td>
                        <td className="font-mono text-xs">
                          {r.http_method ?? ""} {r.path ?? ""}
                        </td>
                        <td className="text-right">{r.processing_ms.toFixed(1)} ms</td>
                      </tr>
                    ))}
                    {threats.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-zinc-500">
                          No threats in this period
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}