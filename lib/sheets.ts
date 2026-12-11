import "server-only";
import Papa from "papaparse";
import { cacheLife } from "next/cache";
import { type Action, toAction } from "./actions";
import { parseSheetDate, type SheetDate } from "./dates";

export type Lot = {
  snapshot: SheetDate | null;
  itemId: string;
  facilityId: string;
  facilityType: string;
  meatType: string;
  packaging: string;
  hoursInChain: number;
  lastReading: SheetDate | null;
  predictedClass: string;
  probFresh: number;
  probAcceptable: number;
  probSpoiled: number;
  action: Action;
  responsibleArea: string;
  priority: number;
};

export type ActionLogEntry = {
  sentAt: SheetDate | null;
  snapshot: SheetDate | null;
  itemId: string;
  facilityId: string;
  action: Action | null;
  responsibleArea: string;
  channel: string;
  status: string;
};

export type CopilotLogEntry = {
  date: SheetDate | null;
  role: string;
  question: string;
  answer: string;
  model: string;
  lotsConsulted: string;
};

export type SheetResult<T> = { rows: T[]; ok: boolean };

type Row = Record<string, string>;

const MAX_ATTEMPTS = 4;

// The published-CSV endpoint intermittently answers 400/401 with an HTML page,
// so retry a few times and validate that the body really is our CSV.
async function fetchCsv(url: string | undefined, expectedFirstColumn: string): Promise<Row[] | null> {
  if (!url) return null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith(expectedFirstColumn)) {
        const parsed = Papa.parse<Row>(text, { header: true, skipEmptyLines: true });
        return parsed.data;
      }
    } catch {
      // network error or timeout: retry
    }
    await new Promise((r) => setTimeout(r, 400 * attempt));
  }
  return null;
}

const num = (v: string | undefined) => {
  const n = Number((v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export async function getInventory(): Promise<SheetResult<Lot>> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const rows = await fetchCsv(process.env.SHEET_INVENTARIO_CSV_URL, "Snapshot_Time");
  if (!rows) return { rows: [], ok: false };

  const lots: Lot[] = [];
  for (const r of rows) {
    const action = toAction(r.Action ?? "");
    if (!action || !r.Item_ID) continue;
    lots.push({
      snapshot: parseSheetDate(r.Snapshot_Time),
      itemId: r.Item_ID.trim(),
      facilityId: (r.Facility_ID ?? "").trim(),
      facilityType: (r.Facility_Type ?? "").trim(),
      meatType: (r.Meat_Type ?? "").trim(),
      packaging: (r.Packaging ?? "").trim(),
      hoursInChain: num(r.Hours_In_Chain),
      lastReading: parseSheetDate(r.Last_Reading),
      predictedClass: (r.Predicted_Class ?? "").trim(),
      probFresh: num(r.Prob_Fresh),
      probAcceptable: num(r.Prob_Acceptable),
      probSpoiled: num(r.Prob_Spoiled),
      action,
      responsibleArea: (r.Responsible_Area ?? "").trim(),
      priority: num(r.Priority) || 99,
    });
  }
  return { rows: lots, ok: true };
}

export async function getActionLog(): Promise<SheetResult<ActionLogEntry>> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const rows = await fetchCsv(process.env.SHEET_LOG_ACCIONES_CSV_URL, "Fecha_Envio");
  if (!rows) return { rows: [], ok: false };

  return {
    ok: true,
    rows: rows.map((r) => ({
      sentAt: parseSheetDate(r.Fecha_Envio),
      snapshot: parseSheetDate(r.Snapshot_Time),
      itemId: (r.Item_ID ?? "").trim(),
      facilityId: (r.Facility_ID ?? "").trim(),
      action: toAction(r.Action ?? ""),
      responsibleArea: (r.Responsible_Area ?? "").trim(),
      channel: (r.Canal ?? "").trim(),
      status: (r.Estado ?? "").trim(),
    })),
  };
}

export async function getCopilotLog(): Promise<SheetResult<CopilotLogEntry>> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const rows = await fetchCsv(process.env.SHEET_LOG_COPILOTO_CSV_URL, "Fecha");
  if (!rows) return { rows: [], ok: false };

  return {
    ok: true,
    rows: rows.map((r) => ({
      date: parseSheetDate(r.Fecha),
      role: (r.Rol ?? "").trim(),
      question: (r.Pregunta ?? "").trim(),
      answer: (r.Respuesta ?? "").trim(),
      model: (r.Modelo_IA ?? "").trim(),
      lotsConsulted: (r.Lotes_Consultados ?? "").trim(),
    })),
  };
}

/** Latest snapshot time across the inventory. */
export function latestSnapshot(lots: Lot[]): SheetDate | null {
  let best: SheetDate | null = null;
  for (const l of lots) {
    if (l.snapshot && (!best || l.snapshot.time > best.time)) best = l.snapshot;
  }
  return best;
}

/** Sort newest first, keeping sheet order (later rows = newer) as tie-breaker. */
export function newestFirst<T>(rows: T[], getDate: (r: T) => SheetDate | null): T[] {
  return rows
    .map((r, i) => ({ r, i, t: getDate(r)?.time ?? 0 }))
    .sort((a, b) => b.t - a.t || b.i - a.i)
    .map((x) => x.r);
}
