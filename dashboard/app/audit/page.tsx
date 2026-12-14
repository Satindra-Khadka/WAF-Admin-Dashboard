import Header from "@/components/Header";
import { Badge, Card } from "@/components/ui";
import { getAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";

const KIND: Record<string, string> = {
  login_failed: "block",
  login_success: "allow",
  password_changed: "monitor",
};

export default async function AuditPage() {
  const session = await requireAdmin();
  const entries = await getAuditLog(100);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <Header username={session.username} active="audit" />
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <Card title="Audit log (latest 100 entries)">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-zinc-500">
                <tr>
                  <th className="pb-2">Time</th>
                  <th className="pb-2">User</th>
                  <th className="pb-2">Action</th>
                  <th className="pb-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap py-2">{e.created_at.toLocaleString()}</td>
                    <td className="font-mono text-xs">{e.username ?? "-"}</td>
                    <td>
                      <Badge kind={KIND[e.action] ?? e.action}>
                        {e.action.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="text-xs text-zinc-500">{e.detail ?? ""}</td>
                  </tr>
                ))}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-zinc-500">
                      No entries yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}