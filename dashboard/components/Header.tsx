import Link from "next/link";
import { logout } from "@/app/login/actions";

type Active = "overview" | "events" | "analytics" | "audit" | "account";

export default function Header({ username, active }: { username: string; active: Active }) {
  const tab = (href: string, label: string, key: Active) => (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm ${
        active === key
          ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-8">
          <div>
            <h1 className="text-lg font-semibold">Smart WAF Admin</h1>
            <p className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Connected to database
            </p>
          </div>
          <nav className="flex gap-1">
            {tab("/", "Overview", "overview")}
            {tab("/events", "Events", "events")}
            {tab("/analytics", "Analytics", "analytics")}
            {tab("/audit", "Audit", "audit")}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {tab("/account", username, "account")}
          <form action={logout}>
            <button className="rounded-md border border-zinc-200 px-3 py-1 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}