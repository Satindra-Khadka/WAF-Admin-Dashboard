import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import Header from "@/components/Header";
import {
  DecisionDonut, LatencyDistributionChart, TypeSeriesChart,
} from "@/components/Charts";
import { Card } from "@/components/ui";
import {
  RANGES, getDecisionSplit, getLatencyDistribution, getTopTargets,
  getTypeSeries, getTypes, parseRange,
} from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

const btn =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const session = await requireAdmin();
  const range = parseRange((await searchParams).range);

  const [typeSeries, types, latency, decisions, targets] = await Promise.all([
    getTypeSeries(range),
    getTypes(),
    getLatencyDistribution(range),
    getDecisionSplit(range),
    getTopTargets(range),
  ]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <AutoRefresh seconds={15} />
      <Header username={session.username} active="analytics" />

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex w-fit gap-1 rounded-lg border border-zinc-200 p-1 text-sm dark:border-zinc-800">
            {Object.entries(RANGES).map(([key, r]) => (
              <Link
                key={key}
                href={`/analytics?range=${key}`}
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

          <div className="flex gap-2">
            <a href={`/api/export?format=csv&range=${range}`} className={btn}>
              Download CSV
            </a>
            <a href={`/api/export?format=json&range=${range}`} className={btn}>
              Download JSON
            </a>
          </div>
        </div>

        <Card title="Requests by type over time">
          <TypeSeriesChart data={typeSeries} types={types} />
        </Card>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card title="Detection time distribution">
            <LatencyDistributionChart data={latency} />
          </Card>
          <Card title="Decisions">
            <DecisionDonut data={decisions} />
          </Card>
        </section>

        <Card title="Most targeted endpoints (threats only)">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-zinc-500">
              <tr>
                <th className="pb-2">Endpoint</th>
                <th className="pb-2 text-right">Threats</th>
                <th className="pb-2 text-right">Blocked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {targets.map((t) => (
                <tr key={t.path}>
                  <td className="py-2 font-mono text-xs">{t.path}</td>
                  <td className="text-right">{t.n.toLocaleString()}</td>
                  <td className="text-right">{t.blocked.toLocaleString()}</td>
                </tr>
              ))}
              {targets.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-zinc-500">
                    No threats in this period
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      </main>
    </div>
  );
}