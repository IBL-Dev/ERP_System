import { CURRENCY, PAYROLL_RULES } from "@/common/const";
import type { Payslip } from "@/common/type";
import { formatDate } from "@/lib/date";
import { PdfDocument } from "@/lib/files/pdf";
import { formatMoney } from "@/lib/format";

export type PayslipDocumentInput = {
  slip: Payslip;
  employeeName: string;
  department: string;
  position: string;
  periodStart: string;
  periodEnd: string;
  generatedOn: string;
};

/** The built-in PDF fonts cannot draw every currency symbol, so fall back to the currency code. */
function pdfMoney(amount: number): string {
  const text = formatMoney(amount);
  // eslint-disable-next-line no-control-regex
  return /[^\x20-\xFF]/.test(text)
    ? `${CURRENCY} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : text;
}

/** One A4 page for one employee and one pay period. */
export function buildPayslipPdf(input: PayslipDocumentInput): Uint8Array {
  const { slip } = input;
  const doc = new PdfDocument();
  doc.addPage();

  const left = 50;
  const right = doc.width - 50;
  let y = 790;

  // Title
  doc.text(left, y, "LMS ERP", { size: 18, bold: true });
  doc.text(right, y, "PAYSLIP", { size: 18, bold: true, align: "right" });
  y -= 14;
  doc.line(left, y, right, y, 1, 0.2);
  y -= 24;
  doc.text(left, y, `Pay period: ${formatDate(input.periodStart)} to ${formatDate(input.periodEnd)}`, { size: 11, bold: true });

  // Employee details
  y -= 30;
  const details: [string, string][] = [
    ["Employee ID", slip.employeeId],
    ["Employee", input.employeeName],
    ["Department", input.department],
    ["Position", input.position],
    ["Pay period start", formatDate(input.periodStart)],
    ["Pay period end", formatDate(input.periodEnd)],
  ];
  for (const [label, value] of details) {
    doc.text(left, y, label, { size: 10, gray: 0.4 });
    doc.text(left + 130, y, value, { size: 10 });
    y -= 18;
  }

  // A two-column section: heading band, then label / amount rows.
  const section = (title: string, rows: [string, string][], totalLabel: string, totalValue: string) => {
    y -= 12;
    doc.rect(left, y - 5, right - left, 20, { fill: 0.92 });
    doc.text(left + 8, y + 1, title, { size: 10, bold: true });
    doc.text(right - 8, y + 1, "Amount", { size: 10, bold: true, align: "right" });
    y -= 24;
    for (const [label, value] of rows) {
      doc.text(left + 8, y, label, { size: 10 });
      doc.text(right - 8, y, value, { size: 10, align: "right" });
      y -= 18;
    }
    doc.line(left, y + 12, right, y + 12, 0.5, 0.6);
    y -= 4;
    doc.text(left + 8, y, totalLabel, { size: 10, bold: true });
    doc.text(right - 8, y, totalValue, { size: 10, bold: true, align: "right" });
    y -= 22;
  };

  section(
    "Earnings",
    [
      ["Basic salary", pdfMoney(slip.basic)],
      ["Allowances", pdfMoney(slip.allowance)],
      [`Overtime (${slip.overtimeHours} h, approved)`, pdfMoney(slip.overtimePay)],
    ],
    "Gross pay",
    pdfMoney(slip.gross),
  );

  section(
    "Deductions",
    [
      [`Unpaid leave (${slip.unpaidLeaveDays} days)`, pdfMoney(slip.unpaidLeave)],
      [`Pension fund (${Math.round(PAYROLL_RULES.pensionRate * 1000) / 10}% of basic)`, pdfMoney(slip.pension)],
      [`Income tax (on ${pdfMoney(slip.taxable)})`, pdfMoney(slip.tax)],
    ],
    "Total deductions",
    pdfMoney(slip.totalDeductions),
  );

  // Net salary
  y -= 8;
  doc.rect(left, y - 12, right - left, 38, { fill: 0.95, stroke: 0.3 });
  doc.text(left + 12, y + 2, "Net salary", { size: 14, bold: true });
  doc.text(right - 12, y + 2, pdfMoney(slip.net), { size: 14, bold: true, align: "right" });

  doc.text(left, 60, `Generated on ${formatDate(input.generatedOn)}. This is a computer-generated payslip.`, { size: 8, gray: 0.5 });
  return doc.build();
}

/** A file name that is safe on every system: EMP-1007_Tomas_Alvarez.pdf */
export function payslipFileName(employeeId: string, employeeName: string, extension = "pdf"): string {
  const safe = employeeName.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_");
  return `${employeeId}_${safe || "employee"}.${extension}`;
}
