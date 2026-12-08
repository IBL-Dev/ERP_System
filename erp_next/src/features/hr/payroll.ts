import { PAYROLL_RULES } from "@/common/const";
import type { Employee, LeaveRequest, OvertimeRecord, PayrollRun, Payslip } from "@/common/type";
import { countWorkingDays } from "@/lib/date";
import { salaryAt } from "./utils";

const round = (n: number) => Math.round(n * 100) / 100;

export function incomeTax(taxable: number): number {
  let tax = 0;
  let lower = 0;
  for (const slab of PAYROLL_RULES.taxSlabs) {
    if (taxable > lower) tax += (Math.min(taxable, slab.upTo) - lower) * slab.rate;
    lower = slab.upTo;
  }
  return round(tax);
}

export type PayPeriod = { periodStart: string; periodEnd: string };

/** Weekdays in the period (at least 1), used for the hourly rate and unpaid-leave deduction. */
export const workingDaysIn = ({ periodStart, periodEnd }: PayPeriod) => Math.max(1, countWorkingDays(periodStart, periodEnd));

/**
 * One employee's payslip for a pay period. Overtime pay is the total of the overtime records the
 * Head of HR approved in that period; unpaid leave comes from approved unpaid leave.
 */
export function computePayslip(employee: Employee, leave: LeaveRequest[], overtime: OvertimeRecord[], period: PayPeriod): Payslip {
  const { periodStart, periodEnd } = period;
  const { allowance, pensionRate } = PAYROLL_RULES;
  const workingDays = workingDaysIn(period);
  const basic = salaryAt(employee, periodEnd);

  const approved = overtime.filter(
    (o) => o.employeeId === employee.id && o.status === "approved" && o.date >= periodStart && o.date <= periodEnd,
  );
  const overtimeHours = round(approved.reduce((total, o) => total + o.hours, 0));
  const overtimePay = round(approved.reduce((total, o) => total + o.totalAmount, 0));

  const unpaidLeaveDays = leave
    .filter((l) => l.employeeId === employee.id && l.type === "unpaid" && l.status === "approved" && l.from >= periodStart && l.from <= periodEnd)
    .reduce((total, l) => total + l.days, 0);
  const unpaidLeave = round(unpaidLeaveDays * (basic / workingDays));

  const gross = round(basic + allowance + overtimePay);
  const pension = round(basic * pensionRate);
  const taxable = Math.max(0, round(gross - unpaidLeave - pension));
  const tax = incomeTax(taxable);
  const totalDeductions = round(unpaidLeave + pension + tax);

  return {
    employeeId: employee.id,
    basic,
    allowance,
    overtimeHours,
    overtimePay,
    gross,
    unpaidLeaveDays,
    unpaidLeave,
    pension,
    taxable,
    tax,
    totalDeductions,
    net: round(gross - totalDeductions),
  };
}

/** Employees on the payroll for a period: hired on or before the last day and not terminated. */
export const onPayroll = (employees: Employee[], period: PayPeriod) =>
  employees.filter((e) => e.status !== "terminated" && e.hireDate <= period.periodEnd);

export const sumNet = (slips: Payslip[]) => round(slips.reduce((total, p) => total + p.net, 0));

/** Total payout of a run: fixed once finalized, worked out live while it is a draft. */
export function runPayout(run: PayrollRun, employees: Employee[], leave: LeaveRequest[], overtime: OvertimeRecord[]): number {
  if (run.totalPayout !== null) return run.totalPayout;
  return sumNet(onPayroll(employees, run).map((e) => computePayslip(e, leave, overtime, run)));
}
