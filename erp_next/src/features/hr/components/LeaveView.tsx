"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ENTITLEMENT,
  HOLIDAYS,
  LEAVE_FILTERS,
  LEAVE_LABEL,
  LEAVE_STATUS_META,
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
  PANEL_CLASS,
} from "@/common/const";
import type { Column, Holiday, LeaveFilter, LeaveRequest, LeaveStatus, LeaveType } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/date";
import { useHr } from "../HrProvider";
import { approverOf, countWorkingDays, departmentName, fullName, leaveDays } from "../utils";
import { EmployeeIdLookup } from "./EmployeeIdLookup";
import { EmployeeLink } from "./EmployeeLink";

const holidayColumns: Column<Holiday>[] = [
  { key: "date", header: "Date", cell: (h) => formatDate(h.date) },
  { key: "name", header: "Holiday", cell: (h) => h.name },
];

function DecisionCell({ request }: { request: LeaveRequest }) {
  const { employeesById, meId, decideLeave } = useHr();
  const requester = employeesById[request.employeeId];
  const approverId = requester ? approverOf(requester) : null;

  if (request.status !== "pending") {
    const by = request.decidedBy && employeesById[request.decidedBy] ? fullName(employeesById[request.decidedBy]) : null;
    return <span className="text-sm text-ink-muted">{by ? `Decided by ${by}` : "-"}</span>;
  }

  // Approval control: only the Head of HR sees the buttons (the managing director for the Head of HR's own request).
  if (approverId === meId && request.employeeId !== meId) {
    return (
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decideLeave(request.id, "approved")}>Approve</Button>
        <Button size="sm" variant="secondary" onClick={() => decideLeave(request.id, "rejected")}>Reject</Button>
      </div>
    );
  }
  return <span className="text-sm text-ink-muted">Awaiting {approverId && employeesById[approverId] ? fullName(employeesById[approverId]) : "approver"}</span>;
}

export function LeaveView() {
  const { leave, employeesById, departments, meId, requestLeave } = useHr();

  const [filter, setFilter] = useState<LeaveFilter>("all");
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState<LeaveType>("annual");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<LeaveStatus>("pending");
  const [approvedBy, setApprovedBy] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The employee whose ID was typed: the balance tiles and the approver follow this person.
  const subject = employeesById[employeeId.trim().toUpperCase()];
  const subjectId = subject?.id ?? "";
  const approverId = subject ? approverOf(subject) : null;
  const approverOptions = approverId && employeesById[approverId] ? [{ value: approverId, label: fullName(employeesById[approverId]) }] : [];

  const annualLeft = (ENTITLEMENT.annual ?? 0) - leaveDays(subjectId, "annual", leave, "approved");
  const pendingAnnual = leaveDays(subjectId, "annual", leave, "pending");
  const sickLeft = (ENTITLEMENT.sick ?? 0) - leaveDays(subjectId, "sick", leave, "approved");

  const needsMe = (l: LeaveRequest) => {
    const requester = employeesById[l.employeeId];
    return l.status === "pending" && requester !== undefined && approverOf(requester) === meId && l.employeeId !== meId;
  };
  const needsMeCount = leave.filter(needsMe).length;

  const rows = useMemo(
    () => leave.filter((l) => (filter === "all" ? true : filter === "mine" ? l.employeeId === meId : needsMe(l))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leave, filter, meId, employeesById],
  );

  // ---- request form ----
  const days = countWorkingDays(from, to);
  let rangeError: string | null = null;
  if (from && to && to < from) rangeError = "The end date must be on or after the start date.";
  else if (from && to && days === 0) rangeError = "That range has no working days.";
  else if (subject && type === "annual" && days > annualLeft) rangeError = `Only ${annualLeft} annual leave days are left.`;
  const canSubmit = Boolean(subject && from && to) && !rangeError;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!employeeId.trim()) return setFormError("Enter the employee ID.");
    if (!subject) return setFormError("Enter a valid employee ID.");
    if (!from || !to) return setFormError("Choose the first and last day of leave.");
    if (rangeError) return setFormError(rangeError);
    if (status !== "pending" && !approvedBy) return setFormError("Choose who approved this request.");
    const message = requestLeave({ employeeId: subject.id, type, from, to, reason, status, approvedBy: status === "pending" ? null : approvedBy });
    if (message) return setFormError(message);
    setFormError(null);
    setNotice(
      status === "pending"
        ? `Request saved for ${fullName(subject)}: ${days} working day${days === 1 ? "" : "s"}. It is waiting for approval.`
        : `Request saved for ${fullName(subject)} as ${LEAVE_STATUS_META[status].label.toLowerCase()}.`,
    );
    setEmployeeId("");
    setFrom("");
    setTo("");
    setReason("");
    setStatus("pending");
    setApprovedBy("");
  };

  const columns: Column<LeaveRequest>[] = [
    { key: "id", header: "Request", cell: (l) => l.id, sortValue: (l) => l.id },
    {
      key: "emp",
      header: "Employee",
      sortValue: (l) => (employeesById[l.employeeId] ? fullName(employeesById[l.employeeId]) : l.employeeId),
      cell: (l) => (
        <div>
          <EmployeeLink id={l.employeeId} />
          <p className="text-xs text-ink-muted">
            {l.employeeId}
            {employeesById[l.employeeId] ? ` · ${departmentName(departments, employeesById[l.employeeId].department)}` : ""}
          </p>
        </div>
      ),
    },
    { key: "type", header: "Type", cell: (l) => LEAVE_LABEL[l.type], sortValue: (l) => LEAVE_LABEL[l.type] },
    { key: "dates", header: "Dates", sortValue: (l) => l.from, cell: (l) => (l.from === l.to ? formatDate(l.from) : `${formatDate(l.from)} to ${formatDate(l.to)}`) },
    { key: "days", header: "Working days", align: "right", cell: (l) => l.days, sortValue: (l) => l.days },
    { key: "reason", header: "Reason", cell: (l) => l.reason },
    { key: "status", header: "Status", cell: (l) => <StatusBadge meta={LEAVE_STATUS_META[l.status]} />, sortValue: (l) => l.status },
    { key: "by", header: "Approved by", cell: (l) => (l.decidedBy ? <EmployeeLink id={l.decidedBy} /> : "-"), sortValue: (l) => (l.decidedBy && employeesById[l.decidedBy] ? fullName(employeesById[l.decidedBy]) : "") },
    { key: "decision", header: "Decision", cell: (l) => <DecisionCell request={l} /> },
  ];

  return (
    <>
      <PageHeader
        title="Leave and absence"
        code="HR04"
        description="Vacation and sick leave requests. Enter the employee ID to record a request. The Head of HR approves leave."
      />

      <StatGrid columns={3}>
        <StatTile label="Annual leave left" value={subject ? `${annualLeft} of ${ENTITLEMENT.annual}` : "-"} hint={subject ? (pendingAnnual ? `${pendingAnnual} more days pending` : `${fullName(subject)}, days this year`) : "Enter an employee ID in the form"} />
        <StatTile label="Sick leave left" value={subject ? `${sickLeft} of ${ENTITLEMENT.sick}` : "-"} hint={subject ? `${fullName(subject)}, days this year` : "Enter an employee ID in the form"} />
        <StatTile label="Waiting for your decision" value={needsMeCount} tone={needsMeCount ? "warning" : undefined} hint="Requests you can approve" />
      </StatGrid>

      <Notice>{notice}</Notice>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
        <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "space-y-4")}>
          <h2 className="font-semibold">Request leave</h2>
          <EmployeeIdLookup idPrefix="leave-emp" value={employeeId} onChange={(v) => { setEmployeeId(v); setApprovedBy(""); }} />
          <Field label="Leave type" htmlFor="leave-type">
            <Select id="leave-type" value={type} options={LEAVE_TYPE_OPTIONS} onChange={setType} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date" htmlFor="leave-from">
              <Input id="leave-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="End date" htmlFor="leave-to">
              <Input id="leave-to" type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
          <div aria-live="polite" className="text-sm">
            {rangeError ? (
              <p className="text-danger">{rangeError}</p>
            ) : from && to ? (
              <p>{days} working day{days === 1 ? "" : "s"}, weekends and company holidays excluded.</p>
            ) : (
              <p className="text-ink-muted">Choose the first and last day of leave.</p>
            )}
          </div>
          <Field label="Reason" htmlFor="leave-reason">
            <Input id="leave-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="Status" htmlFor="leave-status">
            <Select
              id="leave-status"
              value={status}
              options={LEAVE_STATUS_OPTIONS}
              onChange={(next) => {
                setStatus(next);
                if (next === "pending") setApprovedBy("");
              }}
            />
          </Field>
          <Field label="Approved by" htmlFor="leave-approver" hint={status === "pending" ? "Set when the request is approved or rejected." : undefined}>
            <Select
              id="leave-approver"
              value={approvedBy}
              disabled={status === "pending"}
              options={[{ value: "", label: status === "pending" ? "Not yet decided" : "Choose approver" }, ...approverOptions]}
              onChange={setApprovedBy}
            />
          </Field>
          {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
          <Button type="submit" disabled={!canSubmit}>Save request</Button>
        </form>

        <section aria-labelledby="requests">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="requests" className="font-semibold">Leave requests</h2>
            <Select variant="filter" id="leave-filter" label="Show" value={filter} onChange={setFilter} options={LEAVE_FILTERS} />
          </div>
          <DataTable caption="Leave requests" columns={columns} rows={rows} rowKey={(l) => l.id} empty="No leave requests for this selection." paginate />
        </section>
      </div>

      <section aria-labelledby="holidays" className="mt-8">
        <h2 id="holidays" className="mb-3 font-semibold">Company holidays</h2>
        <DataTable caption="Company holidays" columns={holidayColumns} rows={[...HOLIDAYS]} rowKey={(h) => h.date} />
      </section>
    </>
  );
}
