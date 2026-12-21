/**
 * The HR screens show IDs like EMP-1003 or DEP-001. The backend uses plain numbers.
 * These helpers turn one into the other, so no screen has to know about the difference.
 */
const pad3 = (n: number) => String(n).padStart(3, "0");

export const empId = (n: number) => `EMP-${n}`;
export const depId = (n: number) => `DEP-${pad3(n)}`;
export const posId = (n: number) => `POS-${pad3(n)}`;
export const shiftId = (n: number) => `SH-${pad3(n)}`;
export const attId = (n: number) => `AT-${n}`;
export const otId = (n: number) => `OT-${pad3(n)}`;
export const leaveId = (n: number) => `LR-${n}`;
export const goalId = (n: number) => `G-${pad3(n)}`;
export const reviewId = (n: number) => `R-${pad3(n)}`;
export const trainingId = (n: number) => `T-${pad3(n)}`;
export const runId = (n: number) => `PR-${pad3(n)}`;

/** "EMP-1003" -> 1003, "DEP-002" -> 2. NaN when the text has no number. */
export const numId = (id: string): number => Number(id.slice(id.indexOf("-") + 1));

/** A number the backend will accept, or throws: a screen must never send NaN. */
export function requireNum(id: string): number {
  const n = numId(id);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Not a valid ID: ${id}`);
  return n;
}
