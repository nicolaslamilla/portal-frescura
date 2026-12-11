import { FACILITY_LABELS, MEAT_LABELS, PACKAGING_LABELS, pct } from "@/lib/actions";
import type { Lot } from "@/lib/sheets";
import { ActionTag } from "./ActionTag";

type ProbColumn = { label: string; get: (l: Lot) => number };

export function LotTable({
  lots,
  prob,
  caption,
  empty,
}: {
  lots: Lot[];
  prob: ProbColumn;
  caption: string;
  empty: string;
}) {
  if (lots.length === 0) {
    return <p className="panel px-4 py-3 text-sm">{empty}</p>;
  }
  return (
    <div className="panel table-scroll">
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Lote</th>
            <th scope="col">Sede</th>
            <th scope="col">Carne</th>
            <th scope="col">Empaque</th>
            <th scope="col" className="r">
              Horas en cadena
            </th>
            <th scope="col" className="r">
              {prob.label}
            </th>
            <th scope="col">Acción</th>
          </tr>
        </thead>
        <tbody>
          {lots.map((l) => (
            <tr key={`${l.itemId}-${l.facilityId}`}>
              <td className="font-semibold">{l.itemId}</td>
              <td>
                {l.facilityId.replace("_", " ")}
                <span className="muted text-xs block">{FACILITY_LABELS[l.facilityType] ?? l.facilityType}</span>
              </td>
              <td>{MEAT_LABELS[l.meatType] ?? l.meatType}</td>
              <td>{PACKAGING_LABELS[l.packaging] ?? l.packaging}</td>
              <td className="r">{l.hoursInChain}</td>
              <td className="r font-semibold">{pct(prob.get(l))}</td>
              <td>
                <ActionTag action={l.action} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
