import type { CopilotLogEntry } from "@/lib/sheets";

export function RecentQueries({ entries }: { entries: CopilotLogEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="panel px-4 py-3 text-sm">
        Aún no hay consultas de este rol. Use el copiloto para hacer la primera.
      </p>
    );
  }
  return (
    <ul className="panel divide-y divide-rule">
      {entries.map((e, i) => (
        <li key={`${e.date?.time ?? 0}-${i}`}>
          <details className="query group">
            <summary className="flex gap-3 px-4 py-3 items-start">
              <svg className="chev mt-1 size-4 shrink-0 text-coolant" viewBox="0 0 16 16" aria-hidden>
                <path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span className="flex-1">
                <span className="font-semibold block">{e.question}</span>
                <span className="text-sm muted num">{e.date?.label ?? "Sin fecha"}</span>
              </span>
            </summary>
            <div className="px-4 pb-4 pl-11">
              <p className="whitespace-pre-wrap measure">{e.answer}</p>
              {e.model ? <p className="text-xs muted mt-2">Modelo: {e.model}</p> : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
