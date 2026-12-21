import { MONTHS, MS_PER_DAY } from "@/common/const";

/** "2026-11-16" -> "16 Nov 2026" (no Intl, so server and browser always match). */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
}

/** Only for records created after hydration (e.g. a request you just submitted). */
export function formatDateTime(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

export function isWeekend(isoDate: string): boolean {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

/** Weekdays between two dates, inclusive, skipping the given holiday dates. */
export function countWorkingDays(from: string, to: string, holidays: readonly string[] = []): number {
  if (!from || !to || to < from) return 0;
  const skip = new Set(holidays);
  let days = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!isWeekend(d) && !skip.has(d)) days += 1;
  }
  return days;
}

/** "08:30" -> 510 */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** 485 -> "8h 05m" */
export function formatHours(minutes: number): string {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** "2026-11-16" -> "2026-11" */
export const monthOf = (isoDate: string) => isoDate.slice(0, 7);

/** Whole months from period `from` to period `to`, both "YYYY-MM". */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/** "2026-11" + 1 -> "2026-12" */
export function addMonths(period: string, months: number): string {
  const [y, m] = period.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** "2026-02" -> "2026-02-28" */
export function endOfMonth(period: string): string {
  return addDays(`${addMonths(period, 1)}-01`, -1);
}

/** Today's date as YYYY-MM-DD, in the browser's local time. The HR screens use the real date. */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
