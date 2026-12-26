import type { QuoteLine } from "@/common/type";

// Prices are worked out by the backend. These only add up the lines it returned.
const round2 = (n: number) => Math.round(n * 100) / 100;

export const lineSubtotal = (l: QuoteLine) => round2(l.qty * l.unitPrice);
export const lineTotal = (l: QuoteLine) => l.total ?? round2(l.qty * l.unitPrice * (1 - l.discountPct / 100));

export const linesSubtotal = (lines: QuoteLine[]) => round2(lines.reduce((t, l) => t + lineSubtotal(l), 0));
export const linesTotal = (lines: QuoteLine[]) => round2(lines.reduce((t, l) => t + lineTotal(l), 0));
