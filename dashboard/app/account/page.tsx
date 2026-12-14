import Header from "@/components/Header";
import { requireAdmin } from "@/lib/session";
import PasswordForm from "./PasswordForm";

export default async function AccountPage() {
  const session = await requireAdmin();

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <Header username={session.username} active="account" />
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div>
          <h2 className="text-lg font-semibold">Account</h2>
          <p className="text-sm text-zinc-500">Signed in as {session.username}</p>
        </div>
        <PasswordForm />
      </main>
    </div>
  );
}