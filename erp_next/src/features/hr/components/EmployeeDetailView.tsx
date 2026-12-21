"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CONTRACT_LABEL, CONTRACT_TYPE_OPTIONS, EMPLOYEE_STATUS_META, EMPLOYEE_STATUS_OPTIONS, PANEL_CLASS, ROUTES } from "@/common/const";
import type { Column, Contract, Employee, EmployeeStatus, SalaryRecord } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate, todayIso } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useHr } from "../HrProvider";
import { departmentName, fullName, positionName, possibleManagers, salaryAt } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

const historyColumns: Column<SalaryRecord>[] = [
  { key: "effective", header: "Effective from", cell: (s) => formatDate(s.effective) },
  { key: "amount", header: "Basic salary / month", align: "right", cell: (s) => formatMoney(s.amount) },
  { key: "reason", header: "Reason", cell: (s) => s.reason },
];

/** "-" is how empty personal details are stored; show it as an empty field. */
const blankIfDash = (value: string) => (value === "-" ? "" : value);
const dashIfBlank = (value: string) => value.trim() || "-";

function PersonalForm({ employee, onDone }: { employee: Employee; onDone: (message: string) => void }) {
  const { updateEmployee } = useHr();
  const [v, setV] = useState({
    firstName: employee.firstName,
    lastName: employee.lastName,
    email: blankIfDash(employee.email),
    phone: blankIfDash(employee.phone),
    address: blankIfDash(employee.address),
    dateOfBirth: blankIfDash(employee.dateOfBirth),
    emergencyContact: blankIfDash(employee.emergencyContact),
  });
  const [error, setError] = useState<string | null>(null);
  const text = (key: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!v.firstName.trim()) return setError("Enter the first name.");
    if (!v.lastName.trim()) return setError("Enter the last name.");
    const message = await updateEmployee(employee.id, {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      email: dashIfBlank(v.email),
      phone: dashIfBlank(v.phone),
      address: dashIfBlank(v.address),
      dateOfBirth: dashIfBlank(v.dateOfBirth),
      emergencyContact: dashIfBlank(v.emergencyContact),
    });
    if (message) return setError(message);
    onDone("Personal details saved.");
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "space-y-3")}>
      <h2 className="font-semibold">Edit personal details</h2>
      <Field label="First name" htmlFor="pd-first" error={error}>
        <Input id="pd-first" value={v.firstName} onChange={text("firstName")} invalid={Boolean(error)} />
      </Field>
      <Field label="Last name" htmlFor="pd-last">
        <Input id="pd-last" value={v.lastName} onChange={text("lastName")} />
      </Field>
      <Field label="Email" htmlFor="pd-email">
        <Input id="pd-email" type="email" value={v.email} readOnly className="bg-hover" />
      </Field>
      <Field label="Phone" htmlFor="pd-phone">
        <Input id="pd-phone" value={v.phone} onChange={text("phone")} />
      </Field>
      <Field label="Address" htmlFor="pd-address">
        <Input id="pd-address" value={v.address} onChange={text("address")} />
      </Field>
      <Field label="Date of birth" htmlFor="pd-dob">
        <Input id="pd-dob" type="date" value={v.dateOfBirth} onChange={text("dateOfBirth")} />
      </Field>
      <Field label="Emergency contact" htmlFor="pd-emergency">
        <Input id="pd-emergency" value={v.emergencyContact} onChange={text("emergencyContact")} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button variant="secondary" onClick={() => onDone("")}>Cancel</Button>
      </div>
    </form>
  );
}

function JobForm({ employee, onDone }: { employee: Employee; onDone: (message: string) => void }) {
  const { employees, departments, positions, updateEmployee } = useHr();
  const [v, setV] = useState({
    positionId: employee.positionId,
    department: employee.department,
    status: employee.status as EmployeeStatus,
    managerId: employee.managerId ?? "",
    contractType: employee.contract.type as Contract["type"],
    contractStart: employee.contract.start,
    contractEnd: employee.contract.end ?? "",
  });
  const [error, setError] = useState<string | null>(null);

  // Nobody can report to themselves or to someone below them.
  const managerOptions = [
    ...(employee.managerId === null ? [{ value: "", label: "No one (top of the organization)" }] : []),
    ...possibleManagers(employees, employee.id).map((m) => ({ value: m.id, label: `${fullName(m)} – ${positionName(positions, m.positionId)}` })),
  ];
  const departmentOptions = departments.map((d) => ({ value: d.id, label: d.name }));
  const positionOptions = positions.filter((p) => p.departmentId === v.department).map((p) => ({ value: p.id, label: p.name }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!v.positionId || !positionOptions.some((p) => p.value === v.positionId)) return setError("Choose a position for this department.");
    if (!v.contractStart) return setError("Choose the contract start date.");
    const message = await updateEmployee(employee.id, {
      positionId: v.positionId,
      department: v.department,
      status: v.status,
      managerId: v.managerId || null,
      contract: { type: v.contractType, start: v.contractStart, end: v.contractEnd || null },
    });
    if (message) return setError(message);
    onDone("Job and contract saved.");
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "space-y-3")}>
      <h2 className="font-semibold">Edit job and contract</h2>
      <Field label="Department" htmlFor="jb-dept">
        <Select
          id="jb-dept"
          value={v.department}
          options={departmentOptions}
          onChange={(department) =>
            setV((p) => ({ ...p, department, positionId: positions.find((x) => x.departmentId === department)?.id ?? "" }))
          }
        />
      </Field>
      <Field label="Position" htmlFor="jb-position" error={error}>
        <Select
          id="jb-position"
          value={v.positionId}
          options={positionOptions.length ? positionOptions : [{ value: "", label: "No positions in this department" }]}
          onChange={(positionId) => setV((p) => ({ ...p, positionId }))}
        />
      </Field>
      <Field label="Status" htmlFor="jb-status">
        <Select id="jb-status" value={v.status} options={EMPLOYEE_STATUS_OPTIONS} onChange={(status) => setV((p) => ({ ...p, status }))} />
      </Field>
      <Field label="Reports to" htmlFor="jb-manager">
        <Select id="jb-manager" value={v.managerId} options={managerOptions} onChange={(managerId) => setV((p) => ({ ...p, managerId }))} />
      </Field>
      <Field label="Contract type" htmlFor="jb-contract">
        <Select id="jb-contract" value={v.contractType} options={CONTRACT_TYPE_OPTIONS} onChange={(contractType) => setV((p) => ({ ...p, contractType }))} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Contract starts" htmlFor="jb-start">
          <Input id="jb-start" type="date" value={v.contractStart} onChange={(e) => setV((p) => ({ ...p, contractStart: e.target.value }))} />
        </Field>
        <Field label="Contract ends" htmlFor="jb-end" hint="Leave empty if open-ended.">
          <Input id="jb-end" type="date" value={v.contractEnd} onChange={(e) => setV((p) => ({ ...p, contractEnd: e.target.value }))} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button variant="secondary" onClick={() => onDone("")}>Cancel</Button>
      </div>
    </form>
  );
}

export function EmployeeDetailView({ id }: { id: string }) {
  const { employees, employeesById, departments, positions, recordSalaryChange } = useHr();
  const employee = employeesById[id];
  const [editing, setEditing] = useState<"personal" | "job" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [effective, setEffective] = useState(todayIso());
  const [reason, setReason] = useState("Annual review");
  const [error, setError] = useState<string | null>(null);

  if (!employee) {
    return (
      <>
        <PageHeader title="Employee not found" />
        <p className="text-sm">
          There is no employee with ID {id}.{" "}
          <Link href={ROUTES.hr.employees} className="text-accent hover:underline">Back to employee records</Link>
        </p>
      </>
    );
  }

  const manager = employee.managerId ? employeesById[employee.managerId] : undefined;
  const reports = employees.filter((e) => e.managerId === employee.id);

  const finish = (message: string) => {
    setEditing(null);
    setNotice(message || null);
  };

  const submitSalary = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!amount || !Number.isFinite(value) || value <= 0) return setError("Enter a monthly salary above 0.");
    if (!effective) return setError("Choose the date the change takes effect.");
    setError(null);
    const message = await recordSalaryChange(employee.id, value, effective, reason.trim() || "Salary change");
    if (message) return setError(message);
    setAmount("");
    setNotice("Salary change recorded.");
  };

  return (
    <>
      <PageHeader
        title={fullName(employee)}
        code={employee.id}
        description={`${positionName(positions, employee.positionId)}, ${departmentName(departments, employee.department)}`}
        actions={<Link href={ROUTES.hr.employees} className="text-sm text-accent hover:underline">All employees</Link>}
      />

      <Notice>{notice}</Notice>

      <div className="grid gap-6 lg:grid-cols-2">
        {editing === "personal" ? (
          <PersonalForm key={employee.id} employee={employee} onDone={finish} />
        ) : (
          <Panel
            title="Personal details"
            titleId="personal"
            actions={<Button size="sm" variant="secondary" onClick={() => { setNotice(null); setEditing("personal"); }}>Edit</Button>}
          >
            <div className="mt-3">
              <DescriptionList
                items={[
                  ["Email", employee.email],
                  ["Phone", employee.phone],
                  ["Address", employee.address],
                  ["Date of birth", employee.dateOfBirth === "-" ? "-" : formatDate(employee.dateOfBirth)],
                  ["Emergency contact", employee.emergencyContact],
                ]}
              />
            </div>
          </Panel>
        )}

        {editing === "job" ? (
          <JobForm key={employee.id} employee={employee} onDone={finish} />
        ) : (
          <Panel
            title="Job and contract"
            titleId="job"
            actions={<Button size="sm" variant="secondary" onClick={() => { setNotice(null); setEditing("job"); }}>Edit</Button>}
          >
            <div className="mt-3">
              <DescriptionList
                items={[
                  ["Position", positionName(positions, employee.positionId)],
                  ["Department", departmentName(departments, employee.department)],
                  ["Status", <StatusBadge meta={EMPLOYEE_STATUS_META[employee.status]} />],
                  ["Reports to", manager ? <EmployeeLink id={manager.id} /> : "-"],
                  ["Hire date", formatDate(employee.hireDate)],
                  ["Contract", CONTRACT_LABEL[employee.contract.type]],
                  ["Contract period", `${formatDate(employee.contract.start)} to ${employee.contract.end ? formatDate(employee.contract.end) : "open-ended"}`],
                  ["Basic salary", `${formatMoney(salaryAt(employee))} / month`],
                ]}
              />
            </div>
          </Panel>
        )}
      </div>

      <section aria-labelledby="salary" className="mt-6">
        <h2 id="salary" className="mb-3 font-semibold">Salary history</h2>
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
          <DataTable caption="Salary history" columns={historyColumns} rows={employee.salaryHistory} rowKey={(s) => `${s.effective}-${s.amount}`} />
          <form onSubmit={submitSalary} noValidate className={cn(PANEL_CLASS, "space-y-3")}>
            <h3 className="text-sm font-semibold">Record a salary change</h3>
            <Field label="New monthly salary" htmlFor="sal-amount" error={error}>
              <Input id="sal-amount" type="number" min={0} step={50} value={amount} onChange={(e) => setAmount(e.target.value)} invalid={Boolean(error)} className="tabular-nums" />
            </Field>
            <Field label="Effective from" htmlFor="sal-date">
              <Input id="sal-date" type="date" value={effective} onChange={(e) => setEffective(e.target.value)} />
            </Field>
            <Field label="Reason" htmlFor="sal-reason">
              <Input id="sal-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Button type="submit" size="sm">Save change</Button>
          </form>
        </div>
      </section>

      {reports.length > 0 && (
        <section aria-labelledby="reports" className="mt-6">
          <h2 id="reports" className="mb-3 font-semibold">Direct reports</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {reports.map((r) => (
              <li key={r.id} className={cn(PANEL_CLASS, "p-3")}>
                <EmployeeLink id={r.id} showTitle />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
