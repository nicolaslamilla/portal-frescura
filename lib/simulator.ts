import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ACTIONS, type Action } from "./actions";
import { npArgsort } from "./npArgsort";

// Replays the historical sensor readings (data/readings.csv) to rebuild the
// inventory "as of" any moment. Timestamps are naive wall-clock strings in the
// fixed "YYYY-MM-DD HH:MM" format, so lexical comparison equals time order and
// no timezone conversion ever happens.

export const READINGS_PATH = path.join(process.cwd(), "data", "readings.csv");

const MOMENT_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

type Reading = {
  index: number;
  /** Timestamp as minutes since epoch (wall clock), used as the sort key. */
  minutes: number;
  itemId: number;
  timestamp: string;
  facilityId: string;
  meatType: string;
  packaging: string;
  elapsedHours: number;
  predictedClass: string;
  probFresh: number;
  probAcceptable: number;
  probSpoiled: number;
  action: Action;
};

type Span = { first: string; last: string };
type Data = { readings: Reading[]; spans: Map<number, Span> };

/** One inventory row; keys and order mirror the Python pipeline's columns. */
export type InventoryRow = {
  Snapshot_Time: string;
  Item_ID: number;
  Facility_ID: string;
  Facility_Type: string;
  Meat_Type: string;
  Packaging: string;
  Hours_In_Chain: number;
  Last_Reading: string;
  Predicted_Class: string;
  Prob_Fresh: number;
  Prob_Acceptable: number;
  Prob_Spoiled: number;
  Action: Action;
  Responsible_Area: string;
  Priority: number;
};

export const INVENTORY_COLUMNS = [
  "Snapshot_Time",
  "Item_ID",
  "Facility_ID",
  "Facility_Type",
  "Meat_Type",
  "Packaging",
  "Hours_In_Chain",
  "Last_Reading",
  "Predicted_Class",
  "Prob_Fresh",
  "Prob_Acceptable",
  "Prob_Spoiled",
  "Action",
  "Responsible_Area",
  "Priority",
] as const satisfies readonly (keyof InventoryRow)[];

const RESPONSIBLE_AREA: Record<Action, string> = {
  Normal: "Ninguna",
  Vigilancia: "Operaciones",
  Descuento: "Comercial",
  Inspeccion: "Operaciones",
  Cuarentena: "Operaciones",
};

const PRIORITY: Record<Action, number> = {
  Cuarentena: 1,
  Inspeccion: 2,
  Descuento: 3,
  Vigilancia: 4,
  Normal: 5,
};

export type ActionCounts = Record<Action, number>;

export type DaySummary = { date: string; total: number; counts: ActionCounts };

let data: Data | null = null;
let range: { first: string; last: string } | null = null;
let days: DaySummary[] | null = null;

function isAction(v: string): v is Action {
  return (ACTIONS as readonly string[]).includes(v);
}

function toMinutes(ts: string): number {
  const [d, t] = ts.split(" ");
  const [y, mo, day] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  return Date.UTC(y, mo - 1, day, h, mi) / 60_000;
}

function load(): Data {
  if (data) return data;

  const lines = readFileSync(READINGS_PATH, "utf8").split(/\r?\n/);
  const header = lines[0].split(",");
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`readings.csv is missing column ${name}`);
    return i;
  };
  const c = {
    item: col("Item_ID"),
    ts: col("Timestamp"),
    facility: col("Facility_ID"),
    meat: col("Meat_Type"),
    pack: col("Packaging"),
    hours: col("Elapsed_Time_Hours"),
    cls: col("Predicted_Class"),
    pf: col("Prob_Fresh"),
    pa: col("Prob_Acceptable"),
    ps: col("Prob_Spoiled"),
    action: col("Action"),
  };

  const readings: Reading[] = [];
  const spans = new Map<number, Span>();
  let first = "";
  let last = "";
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const f = line.split(",");
    const action = f[c.action];
    if (!isAction(action)) throw new Error(`Unknown action "${action}" on line ${i + 1}`);
    const reading: Reading = {
      index: i,
      minutes: toMinutes(f[c.ts]),
      itemId: Number(f[c.item]),
      timestamp: f[c.ts],
      facilityId: f[c.facility],
      meatType: f[c.meat],
      packaging: f[c.pack],
      elapsedHours: Number(f[c.hours]),
      predictedClass: f[c.cls],
      probFresh: Number(f[c.pf]),
      probAcceptable: Number(f[c.pa]),
      probSpoiled: Number(f[c.ps]),
      action,
    };
    if (!first || reading.timestamp < first) first = reading.timestamp;
    if (!last || reading.timestamp > last) last = reading.timestamp;
    readings.push(reading);
    const span = spans.get(reading.itemId);
    if (!span) spans.set(reading.itemId, { first: reading.timestamp, last: reading.timestamp });
    else {
      if (reading.timestamp < span.first) span.first = reading.timestamp;
      if (reading.timestamp > span.last) span.last = reading.timestamp;
    }
  }

  range = { first, last };
  data = { readings, spans };
  return data;
}

/** Returns the canonical "YYYY-MM-DD HH:MM" string, or null if invalid. */
export function parseMoment(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().replace("T", " ");
  const m = value.match(MOMENT_RE);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const valid =
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d &&
    date.getUTCHours() === h &&
    date.getUTCMinutes() === mi;
  return valid ? value : null;
}

/**
 * Latest reading at or before `moment` for every lot whose life span covers it.
 * Mirrors the pandas steps one by one, including NumPy's unstable quicksort on
 * Timestamp, so lots with equal (Priority, Prob_Spoiled) keep the same order.
 */
export function snapshotAt(moment: string): InventoryRow[] {
  const { readings, spans } = load();

  // readings[isin(active) & (Timestamp <= now)], in file order.
  const filtered: Reading[] = [];
  for (const r of readings) {
    if (r.timestamp > moment) continue;
    const span = spans.get(r.itemId)!;
    if (span.first <= moment && span.last >= moment) filtered.push(r);
  }

  // .sort_values("Timestamp").groupby("Item_ID").tail(1)
  const order = npArgsort(filtered.map((r) => r.minutes));
  const lastPos = new Map<number, number>();
  order.forEach((idx, pos) => lastPos.set(filtered[idx].itemId, pos));
  const keep = [...lastPos.values()].sort((a, b) => a - b);
  const current = keep.map((pos) => filtered[order[pos]]);

  // .sort_values(["Priority", "Prob_Spoiled"], ascending=[True, False]) is stable.
  current.sort(
    (a, b) => PRIORITY[a.action] - PRIORITY[b.action] || b.probSpoiled - a.probSpoiled,
  );

  return current.map((r) => ({
    Snapshot_Time: moment,
    Item_ID: r.itemId,
    Facility_ID: r.facilityId,
    Facility_Type: r.facilityId.split("_")[0],
    Meat_Type: r.meatType,
    Packaging: r.packaging,
    Hours_In_Chain: r.elapsedHours,
    Last_Reading: r.timestamp,
    Predicted_Class: r.predictedClass,
    Prob_Fresh: r.probFresh,
    Prob_Acceptable: r.probAcceptable,
    Prob_Spoiled: r.probSpoiled,
    Action: r.action,
    Responsible_Area: RESPONSIBLE_AREA[r.action],
    Priority: PRIORITY[r.action],
  }));
}

export function countActions(rows: InventoryRow[]): ActionCounts {
  const counts = Object.fromEntries(ACTIONS.map((a) => [a, 0])) as ActionCounts;
  for (const r of rows) counts[r.Action]++;
  return counts;
}

function addDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Snapshot at 06:00 of every calendar day in the data range that has active lots. */
export function getDays(): DaySummary[] {
  if (days) return days;
  load();
  const { first, last } = range!;
  const result: DaySummary[] = [];
  const end = last.slice(0, 10);
  for (let date = first.slice(0, 10); date <= end; date = addDay(date)) {
    const rows = snapshotAt(`${date} 06:00`);
    if (rows.length > 0) result.push({ date, total: rows.length, counts: countActions(rows) });
  }
  days = result;
  return days;
}

export function getDataRange(): { first: string; last: string } {
  load();
  return range!;
}
