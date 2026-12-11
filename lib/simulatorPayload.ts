import "server-only";
import type { Action } from "./actions";
import { INVENTORY_COLUMNS, type InventoryRow } from "./simulator";

// Builds the JSON body that Make's Scenario A expects. Field names, ordering
// and text formats mirror the Python pipeline exactly: Make maps on them.

const OPERATIONS_ACTIONS: Action[] = ["Cuarentena", "Inspeccion", "Vigilancia"];
const COMMERCIAL_ACTIONS: Action[] = ["Descuento"];

const ACTION_LABEL: Partial<Record<Action, string>> = {
  Cuarentena: "CUARENTENA - bloquear y retirar",
  Inspeccion: "INSPECCION - revisar antes de vender",
  Vigilancia: "VIGILANCIA - despachar primero",
  Descuento: "DESCUENTO - aplicar precio de rescate",
};

type AreaLot = {
  Item_ID: number;
  Facility_ID: string;
  Meat_Type: string;
  Packaging: string;
  Action: Action;
  Prob_Spoiled: number;
  Prob_Acceptable: number;
};

type AreaBlock = { count: number; lots: AreaLot[]; summary_text: string };

export type MakePayload = {
  snapshot_time: string;
  sent_at: string;
  summary: Record<string, number>;
  inventory_rows: { values: (string | number)[] }[];
  log_rows: { values: (string | number)[] }[];
  operaciones: AreaBlock;
  comercial: AreaBlock;
};

/** Python's f"{p:.0%}": multiply by 100, round half to even on the double. */
export function pyPercent(p: number): string {
  const v = p * 100;
  const floor = Math.floor(v);
  const diff = v - floor;
  let n: number;
  if (diff === 0.5) n = floor % 2 === 0 ? floor : floor + 1;
  else n = Math.round(v);
  return `${Object.is(n, -0) ? 0 : n}%`;
}

function lotLine(r: InventoryRow): string {
  return `- Lote ${r.Item_ID} | ${r.Facility_ID} | ${r.Meat_Type} (${r.Packaging}) | ${r.Hours_In_Chain} h | P(Spoiled) ${pyPercent(r.Prob_Spoiled)} | P(Acceptable) ${pyPercent(r.Prob_Acceptable)}`;
}

function areaSummary(inv: InventoryRow[], actions: Action[]): string {
  const blocks: string[] = [];
  for (const a of actions) {
    const rows = inv.filter((r) => r.Action === a);
    if (rows.length === 0) continue;
    blocks.push(`${ACTION_LABEL[a]} (${rows.length} lotes)\n` + rows.map(lotLine).join("\n"));
  }
  return blocks.join("\n\n");
}

function areaLots(inv: InventoryRow[], actions: Action[]): AreaLot[] {
  return inv
    .filter((r) => actions.includes(r.Action))
    .map((r) => ({
      Item_ID: r.Item_ID,
      Facility_ID: r.Facility_ID,
      Meat_Type: r.Meat_Type,
      Packaging: r.Packaging,
      Action: r.Action,
      Prob_Spoiled: r.Prob_Spoiled,
      Prob_Acceptable: r.Prob_Acceptable,
    }));
}

function areaBlock(inv: InventoryRow[], actions: Action[]): AreaBlock {
  const lots = areaLots(inv, actions);
  return { count: lots.length, lots, summary_text: areaSummary(inv, actions) };
}

/** Current wall-clock time in America/Bogota as "YYYY-MM-DD HH:MM". */
export function bogotaNow(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/** Requires a non-empty inventory (sorted as produced by snapshotAt). */
export function buildPayload(inv: InventoryRow[], sentAt: string): MakePayload {
  const counts = new Map<string, number>();
  for (const r of inv) counts.set(r.Action, (counts.get(r.Action) ?? 0) + 1);
  const summary: Record<string, number> = { total: inv.length };
  for (const [action, n] of [...counts].sort((a, b) => b[1] - a[1])) summary[action] = n;

  return {
    snapshot_time: inv[0].Snapshot_Time,
    sent_at: sentAt,
    summary,
    inventory_rows: inv.map((r) => ({ values: INVENTORY_COLUMNS.map((c) => r[c]) })),
    log_rows: inv
      .filter((r) => r.Action !== "Normal")
      .map((r) => ({
        values: [
          sentAt,
          r.Snapshot_Time,
          r.Item_ID,
          r.Facility_ID,
          r.Action,
          r.Responsible_Area,
          "Email",
          "Pendiente",
        ],
      })),
    operaciones: areaBlock(inv, OPERATIONS_ACTIONS),
    comercial: areaBlock(inv, COMMERCIAL_ACTIONS),
  };
}
