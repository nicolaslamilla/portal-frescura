import type { CSSProperties } from "react";
import { ACTIONS, ACTION_META } from "@/lib/actions";
import type { Lot } from "@/lib/sheets";

const ORDER = new Map(ACTIONS.map((a, i) => [a, i]));

/** Every lot in the chain as one cell, grouped by action, with a text legend. */
export function LotGrid({ lots }: { lots: Lot[] }) {
  const sorted = [...lots].sort(
    (a, b) => (ORDER.get(a.action) ?? 0) - (ORDER.get(b.action) ?? 0) || b.probSpoiled - a.probSpoiled,
  );
  const counts = ACTIONS.map((a) => ({ action: a, n: lots.filter((l) => l.action === a).length }));
  const summary = counts.map((c) => `${c.n} en ${ACTION_META[c.action].label}`).join(", ");

  return (
    <figure>
      <div className="lot-grid" role="img" aria-label={`${lots.length} lotes: ${summary}`}>
        {sorted.map((lot, i) => (
          <span
            key={`${lot.itemId}-${lot.facilityId}`}
            className="lot-cell"
            title={`Lote ${lot.itemId}: ${ACTION_META[lot.action].label}`}
            style={{ "--c": ACTION_META[lot.action].color, "--i": i } as CSSProperties}
          />
        ))}
      </div>
      <figcaption className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {counts.map((c) => (
          <span key={c.action} className="inline-flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block size-3 rounded-[2px]"
              style={{ background: ACTION_META[c.action].color }}
            />
            <span>
              <strong className="num">{c.n}</strong> {ACTION_META[c.action].label}
            </span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
