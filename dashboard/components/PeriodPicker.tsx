import Link from "next/link";
import { RANGES, type Period } from "@/lib/queries";

const dateInput =
  "rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700";

export default function PeriodPicker({
  period,
  basePath,
}: {
  period: Period;
  basePath: string;
}) {
  const fromVal = period.key === "custom" ? period.from.toISOString().slice(0, 10) : "";
  const toVal =
    period.key === "custom"
      ? new Date(period.to.getTime() - 86_400_000).toISOString().slice(0, 10)
      : "";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <nav className="flex w-fit gap-1 rounded-lg border border-zinc-200 p-1 text-sm dark:border-zinc-800">
        {Object.entries(RANGES).map(([key, r]) => (
          <Link
            key={key}
            href={`${basePath}?range=${key}`}
            title={r.label}
            className={`rounded-md px-3 py-1 ${
              key === period.key
                ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            {key}
          </Link>
        ))}
      </nav>

      <form method="GET" action={basePath} className="flex flex-wrap items-center gap-2 text-sm">
        <input type="date" name="from" defaultValue={fromVal} required aria-label="From date (UTC)" className={dateInput} />
        <span className="text-zinc-500">to</span>
        <input type="date" name="to" defaultValue={toVal} required aria-label="To date (UTC)" className={dateInput} />
        <button
          className={`rounded-md px-3 py-1 ${
            period.key === "custom"
              ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
              : "border border-zinc-300 dark:border-zinc-700"
          }`}
        >
          Apply
        </button>
        <span className="text-xs text-zinc-500">UTC</span>
      </form>
    </div>
  );
}