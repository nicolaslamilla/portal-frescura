// Google Sheets returns dates either as serial day numbers (days since
// 1899-12-30, fraction = time of day) or as text like "2025-12-30 6:00".
// Values are wall-clock times, so we keep them in UTC and never shift zones.

const SHEETS_EPOCH_OFFSET_DAYS = 25569; // 1899-12-30 -> 1970-01-01
const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;

export type SheetDate = {
  /** Milliseconds (wall-clock encoded as UTC); useful for sorting. */
  time: number;
  /** Formatted as dd/mm/yyyy hh:mm. */
  label: string;
};

export function parseSheetDate(raw: string | undefined | null): SheetDate | null {
  const value = (raw ?? "").trim();
  if (!value) return null;

  let time: number | null = null;

  if (/^\d+(\.\d+)?$/.test(value)) {
    const serial = Number(value);
    const ms = (serial - SHEETS_EPOCH_OFFSET_DAYS) * MS_PER_DAY;
    time = Math.round(ms / MS_PER_MINUTE) * MS_PER_MINUTE;
  } else {
    const match = value.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
    );
    if (match) {
      const [, y, mo, d, h = "0", mi = "0", s = "0"] = match;
      time = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
    } else {
      const match2 = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
      if (match2) {
        const [, d, mo, y, h = "0", mi = "0"] = match2;
        time = Date.UTC(+y, +mo - 1, +d, +h, +mi);
      }
    }
  }

  if (time === null || Number.isNaN(time)) return null;
  return { time, label: formatSheetDate(time) };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatSheetDate(time: number): string {
  const d = new Date(time);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())}`;
}
