import { Fragment } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// color is an "r, g, b" string, for example "59, 130, 246"
export default function Heatmap({ grid, color }: { grid: number[][]; color: string }) {
  const max = Math.max(1, ...grid.flat());
  const alpha = (n: number) => 0.12 + 0.88 * (n / max);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: "2.5rem repeat(24, minmax(0, 1fr))" }}
        >
          <div />
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="text-center text-[10px] text-zinc-500">
              {h % 3 === 0 ? h : ""}
            </div>
          ))}

          {grid.map((row, d) => (
            <Fragment key={d}>
              <div className="pr-2 text-right text-xs leading-6 text-zinc-500">{DAYS[d]}</div>
              {row.map((n, h) => (
                <div
                  key={h}
                  title={`${DAYS[d]} ${String(h).padStart(2, "0")}:00 UTC - ${n.toLocaleString()} requests`}
                  className="h-6 rounded-sm bg-zinc-100 dark:bg-zinc-900"
                  style={n > 0 ? { backgroundColor: `rgba(${color}, ${alpha(n)})` } : undefined}
                />
              ))}
            </Fragment>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-zinc-500">
          <span>Less</span>
          {[0.12, 0.4, 0.65, 1].map((a) => (
            <span
              key={a}
              className="h-3 w-5 rounded-sm"
              style={{ backgroundColor: `rgba(${color}, ${a})` }}
            />
          ))}
          <span>More</span>
          <span className="ml-3">hours are UTC, 0-23</span>
        </div>
      </div>
    </div>
  );
}