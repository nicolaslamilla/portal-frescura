import { ACTION_META, FACILITY_LABELS, type Action } from "@/lib/actions";
import type { Lot } from "@/lib/sheets";

const FACILITY_ORDER = ["Warehouse", "Transit", "Retail"];

/** Count of lots per facility type for the given actions. */
export function FacilityBreakdown({ lots, actions }: { lots: Lot[]; actions: Action[] }) {
  const types = [
    ...FACILITY_ORDER.filter((t) => lots.some((l) => l.facilityType === t)),
    ...[...new Set(lots.map((l) => l.facilityType))].filter((t) => !FACILITY_ORDER.includes(t)),
  ];
  const count = (t: string, a: Action) =>
    lots.filter((l) => l.facilityType === t && l.action === a).length;

  return (
    <div className="panel table-scroll">
      <table className="table">
        <caption className="sr-only">Acciones por tipo de sede</caption>
        <thead>
          <tr>
            <th scope="col">Tipo de sede</th>
            {actions.map((a) => (
              <th key={a} scope="col" className="r">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-full" style={{ background: ACTION_META[a].color }} />
                  {ACTION_META[a].label}
                </span>
              </th>
            ))}
            <th scope="col" className="r">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {types.map((t) => {
            const total = actions.reduce((s, a) => s + count(t, a), 0);
            return (
              <tr key={t}>
                <th scope="row" className="text-left font-semibold px-3 py-2 border-b border-rule">
                  {FACILITY_LABELS[t] ?? t}
                </th>
                {actions.map((a) => (
                  <td key={a} className="r">
                    {count(t, a) || <span className="muted">0</span>}
                  </td>
                ))}
                <td className="r font-semibold">{total}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
