import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const stats = await pool.query(`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE decision = 'block')::int AS blocked,
           round(avg(processing_ms)::numeric, 2)::float AS avg_ms
    FROM request_events
  `);
  const recent = await pool.query(`
    SELECT id, occurred_at, request_type, processing_ms, decision
    FROM request_events ORDER BY occurred_at DESC LIMIT 20
  `);
  const s = stats.rows[0];

  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="mb-6 text-2xl font-bold">WAF Admin Dashboard</h1>

      <div className="mb-8 grid grid-cols-3 gap-4">
        <Card label="Total requests" value={s.total} />
        <Card label="Blocked" value={s.blocked} />
        <Card label="Avg detection time" value={`${s.avg_ms ?? 0} ms`} />
      </div>

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b">
            <th className="py-2">Time</th>
            <th>Type</th>
            <th>Detection (ms)</th>
            <th>Decision</th>
          </tr>
        </thead>
        <tbody>
          {recent.rows.map((r) => (
            <tr key={r.id} className="border-b">
              <td className="py-2">{new Date(r.occurred_at).toLocaleString()}</td>
              <td>{r.request_type}</td>
              <td>{r.processing_ms}</td>
              <td>{r.decision ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

function Card({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}