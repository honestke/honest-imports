import { ORDER_STAGES, type Order } from "@/lib/types";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function Tracker({ order }: { order: Order }) {
  const reached = new Map(order.events.map((e) => [e.stage, e]));
  const current = Math.max(...order.events.map((e) => e.stage));
  const pct = (current / (ORDER_STAGES.length - 1)) * 100;
  return (
    <div>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={current + 1} aria-valuemin={1} aria-valuemax={ORDER_STAGES.length} aria-label="Order progress">
        <div className="h-full rounded-full bg-gold-500 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="relative space-y-0">
        {ORDER_STAGES.map((s, i) => {
          const e = reached.get(i);
          const done = i <= current;
          return (
            <li key={s} className="relative flex gap-4 pb-5 last:pb-0">
              {i < ORDER_STAGES.length - 1 && (
                <span className={`absolute top-6 left-[11px] h-full w-0.5 ${i < current ? "bg-navy-900" : "bg-slate-200"}`} aria-hidden="true" />
              )}
              <span
                className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  i === current ? "bg-gold-500 text-navy-950 ring-4 ring-gold-100" : done ? "bg-navy-900 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {done ? "✓" : i + 1}
              </span>
              <div className="-mt-0.5">
                <div className={`text-sm font-semibold ${done ? "text-navy-900" : "text-slate-400"}`}>{s}</div>
                {e && (
                  <div className="text-xs text-slate-500">
                    {fmt(e.at)}
                    {e.reference && <> · Ref <span className="font-mono">{e.reference}</span></>}
                    {e.note && <> · {e.note}</>}
                  </div>
                )}
                {!e && done && <div className="text-xs text-slate-400">Completed</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
