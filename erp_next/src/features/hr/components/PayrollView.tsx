"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { PANEL_CLASS, PAYROLL_RULES, PAYROLL_STATUS_META, ROUTES } from "@/common/const";
import type { Column, PayrollRun, Payslip } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useHr } from "../HrProvider";
import { computePayslip, onPayroll, runPayout, workingDaysIn } from "../payroll";
import { fullName } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 py-1.5 text-sm", strong && "border-t border-line font-semibold")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

/** Human-readable tax slabs, e.g. "$0.00 to $1,000.00: 0%, ... above $4,000.00: 18%". */
function describeSlabs(): string {
  return PAYROLL_RULES.taxSlabs
    .map((slab, i, all) => {
      const from = i === 0 ? "" : `${formatMoney(all[i - 1].upTo)} to `;
      const to = Number.isFinite(slab.upTo) ? formatMoney(slab.upTo) : "above";
      return `${from}${to}: ${slab.rate * 100}%`;
    })
    .join(", ");
}

const periodLabel = (run: Pick<PayrollRun, "periodStart" | "periodEnd">) => `${formatDate(run.periodStart)} to ${formatDate(run.periodEnd)}`;

function RunForm({ onSaved, onCancel }: { onSaved: (message: string) => void; onCancel: () => void }) {
  const { addPayrollRun } = useHr();
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [errors, setErrors] = useState<{ start?: string; end?: string }>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!periodStart) found.start = "Choose the pay period start.";
    if (!periodEnd) found.end = "Choose the pay period end.";
    else if (periodStart && periodEnd < periodStart) found.end = "The end must be on or after the start.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const message = await addPayrollRun({ periodStart, periodEnd });
    if (message) return setErrors({ end: message });
    onSaved(`Payroll run created for ${periodLabel({ periodStart, periodEnd })}.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Create payroll run</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Pay period start" htmlFor="pr-start" error={errors.start}>
          <Input id="pr-start" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} invalid={Boolean(errors.start)} />
        </Field>
        <Field label="Pay period end" htmlFor="pr-end" error={errors.end}>
          <Input id="pr-end" type="date" min={periodStart || undefined} value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} invalid={Boolean(errors.end)} />
        </Field>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Create run</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function PayrollView() {
  const { employees, employeesById, leave, overtime, payrollRuns, setPayrollStatus } = useHr();
  const [runId, setRunId] = useState(payrollRuns[0]?.id ?? "");
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const run = payrollRuns.find((r) => r.id === runId) ?? payrollRuns[0];
  const slips = useMemo(
    () => (run ? onPayroll(employees, run).map((e) => computePayslip(e, leave, overtime, run)) : []),
    [employees, leave, overtime, run],
  );
  const sum = (pick: (p: Payslip) => number) => slips.reduce((total, p) => total + pick(p), 0);
  const pendingOvertime = run ? overtime.filter((o) => o.status === "pending" && o.date >= run.periodStart && o.date <= run.periodEnd).length : 0;

  const slip = slips.find((p) => p.employeeId === selected);
  const slipOwner = slip ? employeesById[slip.employeeId] : undefined;

  const runColumns: Column<PayrollRun>[] = [
    { key: "id", header: "Run", cell: (r) => r.id, sortValue: (r) => r.id },
    { key: "start", header: "Pay period start", cell: (r) => formatDate(r.periodStart), sortValue: (r) => r.periodStart },
    { key: "end", header: "Pay period end", cell: (r) => formatDate(r.periodEnd), sortValue: (r) => r.periodEnd },
    {
      key: "total",
      header: "Total payout",
      align: "right",
      cell: (r) => <strong>{formatMoney(runPayout(r, employees, leave, overtime))}</strong>,
      sortValue: (r) => runPayout(r, employees, leave, overtime),
    },
    { key: "status", header: "Status", cell: (r) => <StatusBadge meta={PAYROLL_STATUS_META[r.status]} />, sortValue: (r) => r.status },
    {
      key: "action",
      header: "Action",
      cell: (r) => (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => { setRunId(r.id); setSelected(null); }} aria-pressed={run?.id === r.id}>
            {run?.id === r.id ? "Showing below" : "Show details"}
          </Button>
          {r.status === "draft" && (
            <Button
              size="sm"
              onClick={async () => {
                const problem = await setPayrollStatus(r.id, "finalized", runPayout(r, employees, leave, overtime));
                setNotice(problem ?? `Payroll run ${r.id} finalized. Its total payout is now fixed.`);
              }}
            >
              Finalize
            </Button>
          )}
          {r.status === "finalized" && (
            <Button size="sm" onClick={async () => {
                const problem = await setPayrollStatus(r.id, "paid", null);
                setNotice(problem ?? `Payroll run ${r.id} marked as paid.`);
              }}>
              Mark paid
            </Button>
          )}
        </div>
      ),
    },
  ];

  const columns: Column<Payslip>[] = [
    { key: "empId", header: "Employee ID", cell: (p) => p.employeeId, sortValue: (p) => p.employeeId },
    { key: "emp", header: "Employee", cell: (p) => <EmployeeLink id={p.employeeId} />, sortValue: (p) => (employeesById[p.employeeId] ? fullName(employeesById[p.employeeId]) : p.employeeId) },
    { key: "basic", header: "Basic", align: "right", cell: (p) => formatMoney(p.basic), sortValue: (p) => p.basic },
    { key: "allow", header: "Allowance", align: "right", cell: (p) => formatMoney(p.allowance) },
    {
      key: "ot",
      header: "Overtime",
      align: "right",
      cell: (p) => (
        <div>
          <p>{formatMoney(p.overtimePay)}</p>
          {p.overtimeHours > 0 && <p className="text-xs text-ink-muted">{p.overtimeHours} h</p>}
        </div>
      ),
    },
    { key: "gross", header: "Gross", align: "right", cell: (p) => formatMoney(p.gross), sortValue: (p) => p.gross },
    { key: "pension", header: "Pension", align: "right", cell: (p) => formatMoney(p.pension) },
    { key: "tax", header: "Income tax", align: "right", cell: (p) => formatMoney(p.tax) },
    { key: "unpaid", header: "Unpaid leave", align: "right", cell: (p) => (p.unpaidLeave ? formatMoney(p.unpaidLeave) : "-") },
    { key: "net", header: "Net pay", align: "right", cell: (p) => <strong>{formatMoney(p.net)}</strong>, sortValue: (p) => p.net },
    {
      key: "slip",
      header: "Payslip",
      cell: (p) => (
        <Button size="sm" variant="secondary" aria-pressed={selected === p.employeeId} onClick={() => setSelected(selected === p.employeeId ? null : p.employeeId)}>
          {selected === p.employeeId ? "Hide" : "View"}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Payroll"
        code="HR08"
        description="Payroll runs by pay period. Overtime pay comes from approved overtime records and unpaid leave from approved leave."
        actions={
          <>
            <Link href={ROUTES.hr.payslips} className="inline-flex h-9 items-center rounded-md border border-line px-3 text-sm font-medium hover:bg-hover">
              Payslips
            </Link>
            {!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Create payroll run</Button>}
          </>
        }
      />

      <Notice>{notice}</Notice>
      {adding && (
        <RunForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
            setRunId(payrollRuns[0]?.id ?? "");
          }}
        />
      )}

      <DataTable caption="Payroll runs" columns={runColumns} rows={payrollRuns} rowKey={(r) => r.id} empty="No payroll runs yet. Create one to start." paginate />

      {run && (
        <section aria-labelledby="run-detail" className="mt-8">
          <h2 id="run-detail" className="mb-3 text-lg font-semibold">
            {run.id}: {periodLabel(run)}
          </h2>
          {pendingOvertime > 0 && (
            <p role="status" className="mb-3 text-sm text-ink-muted">
              {pendingOvertime} overtime record{pendingOvertime === 1 ? "" : "s"} in this period {pendingOvertime === 1 ? "is" : "are"} still pending and not included.
            </p>
          )}
          <StatGrid>
            <StatTile label="Employees paid" value={slips.length} />
            <StatTile label="Gross pay" value={formatMoney(sum((p) => p.gross))} />
            <StatTile label="Deductions and tax" value={formatMoney(sum((p) => p.totalDeductions))} hint={`of which tax ${formatMoney(sum((p) => p.tax))}`} />
            <StatTile label="Total payout" value={formatMoney(runPayout(run, employees, leave, overtime))} hint={run.status === "draft" ? "Draft calculation" : PAYROLL_STATUS_META[run.status].label} />
          </StatGrid>

          <DataTable caption="Payroll calculation by employee" columns={columns} rows={slips} rowKey={(p) => p.employeeId} paginate />
        </section>
      )}

      {slip && slipOwner && (
        <Panel className="mt-6" title={`Payslip: ${fullName(slipOwner)}, ${run ? periodLabel(run) : ""}`} titleId="payslip">
          <div className="mt-3 grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-ink-muted">Earnings</h3>
              <dl>
                <Line label="Basic salary" value={formatMoney(slip.basic)} />
                <Line label="Allowance" value={formatMoney(slip.allowance)} />
                <Line label={`Overtime (${slip.overtimeHours} h, approved)`} value={formatMoney(slip.overtimePay)} />
                <Line label="Gross pay" value={formatMoney(slip.gross)} strong />
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-muted">Deductions</h3>
              <dl>
                <Line label={`Unpaid leave (${slip.unpaidLeaveDays} days)`} value={formatMoney(slip.unpaidLeave)} />
                <Line label={`Pension fund (${PAYROLL_RULES.pensionRate * 100}% of basic)`} value={formatMoney(slip.pension)} />
                <Line label={`Income tax (on ${formatMoney(slip.taxable)})`} value={formatMoney(slip.tax)} />
                <Line label="Total deductions" value={formatMoney(slip.totalDeductions)} strong />
              </dl>
            </div>
          </div>
          <p className="mt-4 text-lg font-semibold">Net pay: {formatMoney(slip.net)}</p>
        </Panel>
      )}

      <details className="mt-6 rounded-md border border-line bg-panel p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Sample rules used in this calculation</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>Working days in the selected period: {run ? workingDaysIn(run) : "-"} (weekdays), {PAYROLL_RULES.hoursPerDay} hours a day.</li>
          <li>Overtime is paid from the approved overtime records (hours worked x the record's hourly rate).</li>
          <li>Fixed monthly allowance: {formatMoney(PAYROLL_RULES.allowance)}.</li>
          <li>Pension fund: {PAYROLL_RULES.pensionRate * 100}% of basic salary, deducted before tax.</li>
          <li>Income tax on monthly taxable income (gross minus unpaid leave and pension): {describeSlabs()}.</li>
        </ul>
        <p className="mt-3 text-ink-muted">These are sample values. Edit them in common/const/payroll.const.ts to match your country and company.</p>
      </details>
    </>
  );
}
