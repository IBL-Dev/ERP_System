"use client";

import { useMemo, useState } from "react";
import { ATTENDANCE_META, ATTENDANCE_STATUS_FILTERS, DEMO_TODAY, EXECUTIVE_ID } from "@/common/const";
import type { AttendanceRecord, AttendanceStatus, Column } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatHours } from "@/lib/date";
import { downloadFile, XLSX_MIME } from "@/lib/files/download";
import { buildXlsx } from "@/lib/files/xlsx";
import { useHr } from "../HrProvider";
import { attendanceStatus, fullName, overtimeMinutes, shiftOf, workedMinutes } from "../utils";
import { AttendanceEditor } from "./AttendanceEditor";
import { EmployeeLink } from "./EmployeeLink";

export function AttendanceView() {
  const { attendance, employees, employeesById, shifts } = useHr();
  const [who, setWho] = useState("all");
  const [status, setStatus] = useState<AttendanceStatus | "all">("all");
  const [shift, setShift] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // "new" opens a blank editor; a record's key opens it for that record.
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const nameOf = (id: string) => (employeesById[id] ? fullName(employeesById[id]) : id);
  const shiftName = (id: string) => shiftOf(shifts, id)?.name ?? id;
  const dateError = from && to && to < from ? "The end date must be on or after the start date." : null;

  const rows = useMemo(
    () =>
      attendance
        .filter(
          (r) =>
            (who === "all" || r.employeeId === who) &&
            (status === "all" || attendanceStatus(r, shifts) === status) &&
            (shift === "all" || r.shift === shift) &&
            (!from || r.date >= from) &&
            (!to || r.date <= to),
        )
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            (employeesById[a.employeeId] ? fullName(employeesById[a.employeeId]) : "").localeCompare(
              employeesById[b.employeeId] ? fullName(employeesById[b.employeeId]) : "",
            ),
        ),
    [attendance, who, status, shift, from, to, shifts, employeesById],
  );

  const onShift = employees.filter((e) => e.id !== EXECUTIVE_ID);
  const whoOptions = [{ value: "all", label: "All employees" }, ...onShift.map((e) => ({ value: e.id, label: fullName(e) }))];
  const shiftOptions = [{ value: "all", label: "All shifts" }, ...shifts.map((x) => ({ value: x.id, label: x.name }))];
  const filtered = who !== "all" || status !== "all" || shift !== "all" || Boolean(from) || Boolean(to);

  const today = attendance.filter((r) => r.date === DEMO_TODAY);
  const overtimeTotal = attendance.reduce((total, r) => total + overtimeMinutes(r), 0);
  const absences = attendance.filter((r) => r.absent).length;

  const recordKey = (r: AttendanceRecord) => `${r.employeeId}|${r.date}`;
  const editing = editor && editor !== "new" ? attendance.find((r) => recordKey(r) === editor) : undefined;

  const clearFilters = () => {
    setWho("all");
    setStatus("all");
    setShift("all");
    setFrom("");
    setTo("");
  };

  /** Downloads every record that matches the current filters (not just the visible page). */
  const exportExcel = () => {
    const data = rows.map((r) => {
      const worked = workedMinutes(r);
      return [
        r.employeeId,
        nameOf(r.employeeId),
        r.date,
        shiftName(r.shift),
        r.clockIn ?? "",
        r.clockOut ?? "",
        worked === null ? null : Math.round((worked / 60) * 100) / 100,
        Math.round((overtimeMinutes(r) / 60) * 100) / 100,
        ATTENDANCE_META[attendanceStatus(r, shifts)].label,
        r.note ?? "",
      ];
    });
    const bytes = buildXlsx(
      "Attendance",
      ["Employee ID", "Employee", "Date", "Shift", "Time In", "Time Out", "Paid hours", "Overtime hours", "Status", "Note"],
      data,
    );
    downloadFile(`attendance-${DEMO_TODAY}.xlsx`, bytes, XLSX_MIME);
    setNotice(`Exported ${data.length} attendance record${data.length === 1 ? "" : "s"} to Excel.`);
  };

  const columns: Column<AttendanceRecord>[] = [
    { key: "empId", header: "Employee ID", cell: (r) => r.employeeId, sortValue: (r) => r.employeeId },
    { key: "emp", header: "Employee", cell: (r) => <EmployeeLink id={r.employeeId} />, sortValue: (r) => nameOf(r.employeeId) },
    { key: "date", header: "Date", cell: (r) => formatDate(r.date), sortValue: (r) => r.date },
    {
      key: "shift",
      header: "Shift",
      sortValue: (r) => shiftName(r.shift),
      cell: (r) => {
        const s = shiftOf(shifts, r.shift);
        return (
          <div>
            <p>{s?.name ?? r.shift}</p>
            {s && (
              <p className="text-xs text-ink-muted">
                {s.start}-{s.end}
              </p>
            )}
          </div>
        );
      },
    },
    { key: "in", header: "Time in", cell: (r) => r.clockIn ?? "-", sortValue: (r) => r.clockIn ?? "" },
    { key: "out", header: "Time out", cell: (r) => r.clockOut ?? "-", sortValue: (r) => r.clockOut ?? "" },
    {
      key: "hours",
      header: "Paid hours",
      align: "right",
      sortValue: (r) => workedMinutes(r) ?? -1,
      cell: (r) => {
        const m = workedMinutes(r);
        return m === null ? "-" : formatHours(m);
      },
    },
    {
      key: "ot",
      header: "Overtime",
      align: "right",
      sortValue: (r) => overtimeMinutes(r),
      cell: (r) => {
        const m = overtimeMinutes(r);
        if (!m) return "-";
        return (
          <div>
            <p>{formatHours(m)}</p>
            {r.overtimeMinutes !== undefined && <p className="text-xs text-ink-muted">Entered by hand</p>}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => ATTENDANCE_META[attendanceStatus(r, shifts)].label,
      cell: (r) => (
        <div>
          <StatusBadge meta={ATTENDANCE_META[attendanceStatus(r, shifts)]} />
          {r.note && <p className="text-xs text-ink-muted">{r.note}</p>}
        </div>
      ),
    },
    {
      key: "edit",
      header: "Action",
      cell: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setNotice(null);
            setEditor(recordKey(r));
          }}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Time and attendance"
        code="HR03"
        description="Work hours, shifts, overtime and attendance logs. Paid hours exclude a 60 minute break; anything over 8 paid hours is overtime."
        actions={
          <>
            <Button variant="secondary" onClick={exportExcel} disabled={rows.length === 0}>
              Export to Excel
            </Button>
            {editor === null && (
              <Button
                onClick={() => {
                  setNotice(null);
                  setEditor("new");
                }}
              >
                Add record
              </Button>
            )}
          </>
        }
      />

      <StatGrid>
        <StatTile label="Present today" value={today.filter((r) => r.clockIn).length} hint={`of ${onShift.length} on shift`} />
        <StatTile label="Late today" value={today.filter((r) => attendanceStatus(r, shifts) === "late").length} tone="warning" hint="After the shift's grace period" />
        <StatTile label="Overtime logged" value={formatHours(overtimeTotal)} hint="In the logs below" />
        <StatTile label="Absences" value={absences} hint="In the logs below" />
      </StatGrid>

      <Notice>{notice}</Notice>

      {editor === "new" && (
        <AttendanceEditor
          onCancel={() => setEditor(null)}
          onSaved={(message) => {
            setNotice(message);
            setEditor(null);
          }}
        />
      )}
      {editing && (
        <AttendanceEditor
          key={editor}
          record={editing}
          onCancel={() => setEditor(null)}
          onSaved={(message) => {
            setNotice(message);
            setEditor(null);
          }}
        />
      )}

      <FilterBar>
        <Select variant="filter" id="att-who" label="Employee" value={who} onChange={setWho} options={whoOptions} />
        <Select variant="filter" id="att-status" label="Status" value={status} onChange={setStatus} options={ATTENDANCE_STATUS_FILTERS} />
        <Select variant="filter" id="att-shift" label="Shift" value={shift} onChange={setShift} options={shiftOptions} />
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="att-from" className="text-ink-muted">From</label>
          <Input id="att-from" type="date" controlSize="sm" fullWidth={false} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          <label htmlFor="att-to" className="text-ink-muted">To</label>
          <Input id="att-to" type="date" controlSize="sm" fullWidth={false} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} invalid={Boolean(dateError)} />
        </div>
        {filtered && (
          <Button size="sm" variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </FilterBar>
      {dateError && <p role="alert" className="-mt-2 mb-3 text-xs text-danger">{dateError}</p>}

      <DataTable caption="Attendance logs" columns={columns} rows={dateError ? [] : rows} rowKey={(r) => r.id} empty="No attendance logs for this selection." paginate />
      <p className="mt-3 text-xs text-ink-muted">
        Use Edit to correct one employee at a time: times, shift, overtime and notes. Select a column heading to sort. Export to Excel includes every record that matches the filters above.
      </p>
    </>
  );
}
