"use client";

import { useMemo, useState, type FormEvent } from "react";
import { DEMO_TODAY, OVERTIME_STATUS_META, OVERTIME_STATUS_OPTIONS, PANEL_CLASS, PAYROLL_RULES } from "@/common/const";
import type { Column, OvertimeRecord, OvertimeStatus, SelectOption } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useHr } from "../HrProvider";
import { approverOf, fullName, salaryAt } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

type Props = { onSaved: (message: string) => void; onCancel: () => void };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Hourly pay at the usual overtime multiplier: the suggested rate when an employee is chosen. */
const suggestedRate = (basic: number) =>
  round2((basic / (PAYROLL_RULES.workingDays * PAYROLL_RULES.hoursPerDay)) * PAYROLL_RULES.overtimeMultiplier);

function OvertimeForm({ onSaved, onCancel }: Props) {
  const { employees, employeesById, saveOvertime } = useHr();
  const firstId = employees[0]?.id ?? "";
  const [employeeId, setEmployeeId] = useState(firstId);
  const [date, setDate] = useState(DEMO_TODAY);
  const [hours, setHours] = useState("");
  const [rate, setRate] = useState(employees[0] ? String(suggestedRate(salaryAt(employees[0]))) : "");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<OvertimeStatus>("pending");
  const [errors, setErrors] = useState<{ date?: string; hours?: string; rate?: string; reason?: string; approvedBy?: string }>({});

  const employee = employeesById[employeeId];
  const approverId = employee ? approverOf(employee) : null;
  const approverOptions: SelectOption[] = approverId && employeesById[approverId] ? [{ value: approverId, label: fullName(employeesById[approverId]) }] : [];
  const [approvedBy, setApprovedBy] = useState("");

  const total = round2((Number(hours) || 0) * (Number(rate) || 0));
  const employeeOptions = employees.map((e) => ({ value: e.id, label: fullName(e) }));

  const pickEmployee = (id: string) => {
    setEmployeeId(id);
    setApprovedBy("");
    // Offer the usual rate for this person; it can still be changed.
    const picked = employeesById[id];
    if (picked) setRate(String(suggestedRate(salaryAt(picked))));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    const h = Number(hours);
    const r = Number(rate);
    if (!date) found.date = "Choose the overtime date.";
    else if (date > DEMO_TODAY) found.date = "The date cannot be in the future.";
    if (!hours || !Number.isFinite(h) || h <= 0 || h > 12) found.hours = "Enter hours above 0 and at most 12.";
    if (!rate || !Number.isFinite(r) || r <= 0) found.rate = "Enter a rate above 0.";
    if (!reason.trim()) found.reason = "Enter the reason for the overtime.";
    if (status !== "pending" && !approvedBy) found.approvedBy = "Choose who approved this overtime.";
    setErrors(found);
    if (Object.keys(found).length) return;

    const message = saveOvertime({ employeeId, date, hours: h, rate: r, reason, status, approvedBy: status === "pending" ? null : approvedBy });
    if (message) return setErrors({ date: message });
    onSaved(`Overtime recorded for ${employee ? fullName(employee) : employeeId}.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Record overtime</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Employee" htmlFor="ot-emp">
          <Select id="ot-emp" value={employeeId} options={employeeOptions} onChange={pickEmployee} />
        </Field>
        <Field label="Employee ID" htmlFor="ot-emp-id">
          <Input id="ot-emp-id" value={employeeId} readOnly className="bg-hover" />
        </Field>
        <Field label="Date" htmlFor="ot-date" error={errors.date}>
          <Input id="ot-date" type="date" max={DEMO_TODAY} value={date} onChange={(e) => setDate(e.target.value)} invalid={Boolean(errors.date)} />
        </Field>
        <Field label="Hours worked" htmlFor="ot-hours" error={errors.hours} hint="Overtime hours only.">
          <Input id="ot-hours" type="number" min={0} max={12} step={0.25} value={hours} onChange={(e) => setHours(e.target.value)} invalid={Boolean(errors.hours)} className="tabular-nums" />
        </Field>
        <Field label="Overtime rate (per hour)" htmlFor="ot-rate" error={errors.rate} hint={`Starts at ${PAYROLL_RULES.overtimeMultiplier}x the hourly pay. You can change it.`}>
          <Input id="ot-rate" type="number" min={0} step={0.01} value={rate} onChange={(e) => setRate(e.target.value)} invalid={Boolean(errors.rate)} className="tabular-nums" />
        </Field>
        <Field label="Total amount" htmlFor="ot-total" hint="Hours worked x rate.">
          <Input id="ot-total" value={formatMoney(total)} readOnly className="bg-hover tabular-nums" />
        </Field>
        <Field label="Status" htmlFor="ot-status">
          <Select
            id="ot-status"
            value={status}
            options={OVERTIME_STATUS_OPTIONS}
            onChange={(next) => {
              setStatus(next);
              if (next === "pending") setApprovedBy("");
            }}
          />
        </Field>
        <Field label="Approved by" htmlFor="ot-approver" error={errors.approvedBy} hint={status === "pending" ? "Set when the overtime is approved or rejected." : undefined}>
          <Select
            id="ot-approver"
            value={approvedBy}
            disabled={status === "pending"}
            options={[{ value: "", label: status === "pending" ? "Not yet approved" : "Choose approver" }, ...approverOptions]}
            onChange={setApprovedBy}
          />
        </Field>
        <div className="sm:col-span-2 xl:col-span-4">
          <Field label="Reason" htmlFor="ot-reason" error={errors.reason}>
            <Input id="ot-reason" value={reason} onChange={(e) => setReason(e.target.value)} invalid={Boolean(errors.reason)} />
          </Field>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Save overtime</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function DecisionCell({ record }: { record: OvertimeRecord }) {
  const { employeesById, meId, decideOvertime } = useHr();
  const owner = employeesById[record.employeeId];
  const approverId = owner ? approverOf(owner) : null;
  if (record.status !== "pending") {
    const by = record.approvedBy && employeesById[record.approvedBy] ? fullName(employeesById[record.approvedBy]) : null;
    return <span className="text-sm text-ink-muted">{by ? `Decided by ${by}` : "-"}</span>;
  }
  if (approverId === meId && record.employeeId !== meId) {
    return (
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decideOvertime(record.id, "approved")}>Approve</Button>
        <Button size="sm" variant="secondary" onClick={() => decideOvertime(record.id, "rejected")}>Reject</Button>
      </div>
    );
  }
  return <span className="text-sm text-ink-muted">Awaiting {approverId && employeesById[approverId] ? fullName(employeesById[approverId]) : "approver"}</span>;
}

export function OvertimeView() {
  const { overtime, employees, employeesById } = useHr();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [who, setWho] = useState("all");
  const [status, setStatus] = useState<OvertimeStatus | "all">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const dateError = from && to && to < from ? "The end date must be on or after the start date." : null;
  const nameOf = (id: string) => (employeesById[id] ? fullName(employeesById[id]) : id);

  const rows = useMemo(
    () =>
      overtime
        .filter((o) => (who === "all" || o.employeeId === who) && (status === "all" || o.status === status) && (!from || o.date >= from) && (!to || o.date <= to))
        .sort((a, b) => b.date.localeCompare(a.date) || a.employeeId.localeCompare(b.employeeId)),
    [overtime, who, status, from, to],
  );

  const sum = (pick: (o: OvertimeRecord) => number, only?: OvertimeStatus) =>
    overtime.filter((o) => !only || o.status === only).reduce((total, o) => total + pick(o), 0);

  const whoOptions = [{ value: "all", label: "All employees" }, ...employees.map((e) => ({ value: e.id, label: fullName(e) }))];
  const statusOptions: SelectOption<OvertimeStatus | "all">[] = [{ value: "all", label: "All statuses" }, ...OVERTIME_STATUS_OPTIONS];

  const columns: Column<OvertimeRecord>[] = [
    { key: "empId", header: "Employee ID", cell: (o) => o.employeeId, sortValue: (o) => o.employeeId },
    { key: "emp", header: "Employee", cell: (o) => <EmployeeLink id={o.employeeId} />, sortValue: (o) => nameOf(o.employeeId) },
    { key: "date", header: "Date", cell: (o) => formatDate(o.date), sortValue: (o) => o.date },
    { key: "hours", header: "Hours worked", align: "right", cell: (o) => o.hours, sortValue: (o) => o.hours },
    { key: "rate", header: "Overtime rate", align: "right", cell: (o) => formatMoney(o.rate), sortValue: (o) => o.rate },
    { key: "total", header: "Total amount", align: "right", cell: (o) => <strong>{formatMoney(o.totalAmount)}</strong>, sortValue: (o) => o.totalAmount },
    { key: "reason", header: "Reason", cell: (o) => o.reason },
    { key: "status", header: "Status", cell: (o) => <StatusBadge meta={OVERTIME_STATUS_META[o.status]} />, sortValue: (o) => o.status },
    { key: "by", header: "Approved by", cell: (o) => (o.approvedBy ? <EmployeeLink id={o.approvedBy} /> : "-"), sortValue: (o) => (o.approvedBy ? nameOf(o.approvedBy) : "") },
    { key: "decision", header: "Decision", cell: (o) => <DecisionCell record={o} /> },
  ];

  return (
    <>
      <PageHeader
        title="Overtime"
        code="HR12"
        description="Overtime hours and pay. Only approved overtime is paid in payroll."
        actions={!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Record overtime</Button>}
      />

      <StatGrid columns={3}>
        <StatTile label="Waiting for approval" value={overtime.filter((o) => o.status === "pending").length} tone={overtime.some((o) => o.status === "pending") ? "warning" : undefined} />
        <StatTile label="Approved hours" value={round2(sum((o) => o.hours, "approved"))} />
        <StatTile label="Approved amount" value={formatMoney(sum((o) => o.totalAmount, "approved"))} />
      </StatGrid>

      <Notice>{notice}</Notice>
      {adding && (
        <OvertimeForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
          }}
        />
      )}

      <FilterBar>
        <Select variant="filter" id="ot-filter-who" label="Employee" value={who} onChange={setWho} options={whoOptions} />
        <Select variant="filter" id="ot-filter-status" label="Status" value={status} onChange={setStatus} options={statusOptions} />
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="ot-from" className="text-ink-muted">From</label>
          <Input id="ot-from" type="date" controlSize="sm" fullWidth={false} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          <label htmlFor="ot-to" className="text-ink-muted">To</label>
          <Input id="ot-to" type="date" controlSize="sm" fullWidth={false} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} invalid={Boolean(dateError)} />
        </div>
      </FilterBar>
      {dateError && <p role="alert" className="-mt-2 mb-3 text-xs text-danger">{dateError}</p>}

      <DataTable caption="Overtime records" columns={columns} rows={dateError ? [] : rows} rowKey={(o) => o.id} empty="No overtime records for this selection." paginate />
    </>
  );
}
