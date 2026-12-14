import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import Header from "@/components/Header";
import {
  DecisionDonut, LatencyDistributionChart, TypeSeriesChart,
} from "@/components/Charts";
import Heatmap from "@/components/Heatmap";
import PeriodPicker from "@/components/PeriodPicker";
import { Card } from "@/components/ui";
import {
  getDecisionSplit, getHeatmap, getLatencyDistribution, getTopTargets,
  getTypeSeries, getTypes, periodParams, resolvePeriod,
} from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

const btn =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";
const pill = (active: boolean) =>
  `rounded-md px-3 py-1 text-sm ${
    active
      ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
      : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
  }`;

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string; metric?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const period = resolvePeriod(sp);
  const threatsOnly = sp.metric === "threats";
  const q = periodParams(period);

  const [typeSeries, types, latency, decisions, targets, heat] = await Promise.all([
    getTypeSeries(period),
    getTypes(),
    getLatencyDistribution(period),
    getDecisionSplit(period),
    getTopTargets(period),
    getHeatmap(period, threatsOnly),
  ]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <AutoRefresh seconds={15} />
      <Header username={session.username} active="analytics" />

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PeriodPicker period={period} basePath="/analytics" />
          <div className="flex gap-2">
            <a href={`/api/export?format=csv&${q}`} className={btn}>Download CSV</a>
            <a href={`/api/export?format=json&${q}`} className={btn}>Download JSON</a>
          </div>
        </div>
        <p className="-mt-3 text-xs text-zinc-500">Showing: {period.label}</p>

        <Card title="Requests by type over time">
          <TypeSeriesChart data={typeSeries} types={types} />
        </Card>

        <Card title="Activity by weekday and hour (UTC)">
          <div className="mb-4 flex gap-2">
            <Link href={`/analytics?${q}`} className={pill(!threatsOnly)}>All traffic</Link>
            <Link href={`/analytics?${q}&metric=threats`} className={pill(threatsOnly)}>
              Threats only
            </Link>
          </div>
          <Heatmap grid={heat} color={threatsOnly ? "239, 68, 68" : "59, 130, 246"} />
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