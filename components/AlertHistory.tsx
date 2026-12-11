import type { ActionLogEntry } from "@/lib/sheets";
import { ActionTag } from "./ActionTag";

export function AlertHistory({ entries }: { entries: ActionLogEntry[] }) {
  if (entries.length === 0) {
    return <p className="panel px-4 py-3 text-sm">Todavía no hay alertas registradas.</p>;
  }
  return (
    <div className="panel table-scroll">
      <table className="table">
        <caption className="sr-only">Últimas alertas enviadas por el Escenario A</caption>
        <thead>
          <tr>
            <th scope="col">Enviada</th>
            <th scope="col">Lote</th>
            <th scope="col">Sede</th>
            <th scope="col">Acción</th>
            <th scope="col">Área</th>
            <th scope="col">Canal</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <tr key={`${e.itemId}-${e.sentAt?.time ?? i}-${i}`}>
              <td className="num whitespace-nowrap">{e.sentAt?.label ?? "Sin fecha"}</td>
              <td className="font-semibold">{e.itemId}</td>
              <td>{e.facilityId.replace("_", " ")}</td>
              <td>{e.action ? <ActionTag action={e.action} /> : null}</td>
              <td>{e.responsibleArea}</td>
              <td>{e.channel === "Email" ? "Correo" : e.channel}</td>
              <td>{e.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
