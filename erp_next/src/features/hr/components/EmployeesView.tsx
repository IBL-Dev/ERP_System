"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { CONTRACT_LABEL, EMPLOYEE_STATUS_META, EMPLOYEE_STATUS_OPTIONS, PANEL_CLASS, ROUTES } from "@/common/const";
import type { Column, Employee, EmployeeStatus, SelectOption } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useSession } from "@/features/session/SessionProvider";
import { useHr } from "../HrProvider";
import { departmentName, fullName, positionName, salaryAt } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

type FormValues = {
  department: string;
  positionId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  hireDate: string;
  status: EmployeeStatus;
  emergencyContact: string;
  managerId: string;
  salary: string;
  roleId: string;
  password: string;
};

type Errors = Partial<Record<keyof FormValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Digits with optional + at the start, spaces, dashes and brackets; 7 to 15 digits in total. */
const isPhone = (value: string) => /^\+?[\d\s\-()]+$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15;

function AddEmployeeForm({ onCancel }: { onCancel: () => void }) {
  const { employees, departments, positions, nextEmployeeId, addEmployee, roles, today } = useHr();
  const { role } = useSession();
  const needsSalary = role !== "admin";
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const firstDepartment = departments[0]?.id ?? "";
  const defaultManager = (department: string) => departments.find((d) => d.id === department)?.managerId ?? "";
  const firstPosition = (department: string) => positions.find((p) => p.departmentId === department)?.id ?? "";

  const [v, setV] = useState<FormValues>({
    department: firstDepartment,
    positionId: firstPosition(firstDepartment),
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    hireDate: today,
    status: "active",
    emergencyContact: "",
    managerId: defaultManager(firstDepartment),
    salary: "",
    roleId: "",
    password: "",
  });
  // Once someone picks a manager by hand, changing the department no longer overrides it.
  const [managerPicked, setManagerPicked] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const set = <K extends keyof FormValues>(key: K) => (value: FormValues[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const onText = (key: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement>) => set(key)(e.target.value as never);

  const departmentOptions = departments.map((d) => ({ value: d.id, label: d.name }));
  const positionOptions: SelectOption[] = positions.filter((p) => p.departmentId === v.department).map((p) => ({ value: p.id, label: p.name }));
  const roleOptions: SelectOption[] = [{ value: "", label: "Choose a role" }, ...roles.map((r) => ({ value: String(r.id), label: r.name }))];
  const managerOptions = [{ value: "", label: "No manager" }, ...employees.map((e) => ({ value: e.id, label: `${fullName(e)} – ${positionName(positions, e.positionId)}` }))];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (!v.department) found.department = "Choose a department.";
    if (!positionOptions.some((p) => p.value === v.positionId)) found.positionId = "Choose a position. Add one under Job positions if the list is empty.";
    if (!v.firstName.trim()) found.firstName = "Enter the first name.";
    if (!v.lastName.trim()) found.lastName = "Enter the last name.";
    const email = v.email.trim();
    if (!email) found.email = "Enter the work email.";
    else if (!EMAIL_PATTERN.test(email)) found.email = "Enter a valid email address, such as name@company.com.";
    else if (employees.some((x) => x.email.toLowerCase() === email.toLowerCase())) found.email = "Another employee already uses this email.";
    if (v.phone.trim() && !isPhone(v.phone.trim())) found.phone = "Enter a valid phone number (7 to 15 digits).";
    if (!v.hireDate) found.hireDate = "Choose a hire date.";
    if (!v.roleId) found.roleId = "Choose the system role.";
    if (v.password.length < 8 || v.password.length > 72) found.password = "Use 8 to 72 characters.";
    const salary = Number(v.salary);
    if (needsSalary && (!v.salary || !Number.isFinite(salary) || salary <= 0)) found.salary = "Enter a monthly salary above 0.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setServerError(null);
    const result = await addEmployee({
      roleId: Number(v.roleId),
      password: v.password,
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      positionId: v.positionId,
      department: v.department,
      status: v.status,
      managerId: v.managerId,
      hireDate: v.hireDate,
      salary: needsSalary ? salary : 0,
      email,
      phone: v.phone.trim(),
      emergencyContact: v.emergencyContact.trim(),
    });
    setSaving(false);
    if ("error" in result) return setServerError(result.error);
    router.push(ROUTES.hr.employee(result.id));
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">New employee</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Employee ID" htmlFor="new-id" hint="Assigned by the server when you save.">
          <Input id="new-id" value={nextEmployeeId} readOnly className="bg-hover" />
        </Field>
        <Field label="Department" htmlFor="new-dept" error={errors.department}>
          <Select
            id="new-dept"
            value={v.department}
            options={departmentOptions}
            onChange={(department) =>
              setV((prev) => ({
                ...prev,
                department,
                positionId: firstPosition(department),
                managerId: managerPicked ? prev.managerId : defaultManager(department),
              }))
            }
          />
        </Field>
        <Field label="Position / job title" htmlFor="new-position" error={errors.positionId}>
          <Select
            id="new-position"
            value={v.positionId}
            options={positionOptions.length ? positionOptions : [{ value: "", label: "No positions in this department" }]}
            onChange={set("positionId")}
          />
        </Field>
        <Field label="First name" htmlFor="new-first" error={errors.firstName}>
          <Input id="new-first" value={v.firstName} onChange={onText("firstName")} invalid={Boolean(errors.firstName)} />
        </Field>
        <Field label="Last name" htmlFor="new-last" error={errors.lastName}>
          <Input id="new-last" value={v.lastName} onChange={onText("lastName")} invalid={Boolean(errors.lastName)} />
        </Field>
        <Field label="Work email" htmlFor="new-email" error={errors.email}>
          <Input id="new-email" type="email" value={v.email} onChange={onText("email")} invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Phone" htmlFor="new-phone" error={errors.phone}>
          <Input id="new-phone" type="tel" value={v.phone} onChange={onText("phone")} invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="Hire date" htmlFor="new-hire" error={errors.hireDate}>
          <Input id="new-hire" type="date" value={v.hireDate} onChange={onText("hireDate")} invalid={Boolean(errors.hireDate)} />
        </Field>
        <Field label="Status" htmlFor="new-status">
          <Select id="new-status" value={v.status} options={EMPLOYEE_STATUS_OPTIONS} onChange={set("status")} />
        </Field>
        <Field label="Emergency contact" htmlFor="new-emergency" hint="Name and phone number.">
          <Input id="new-emergency" value={v.emergencyContact} onChange={onText("emergencyContact")} />
        </Field>
        <Field label="Reports to" htmlFor="new-manager" hint="Starts as the department manager. Choose someone else if needed.">
          <Select
            id="new-manager"
            value={v.managerId}
            options={managerOptions}
            onChange={(managerId) => {
              setManagerPicked(true);
              set("managerId")(managerId);
            }}
          />
        </Field>
        {needsSalary ? (
          <Field label="Monthly basic salary" htmlFor="new-salary" error={errors.salary}>
            <Input id="new-salary" type="number" min={0} step={50} value={v.salary} onChange={onText("salary")} invalid={Boolean(errors.salary)} className="tabular-nums" />
          </Field>
        ) : null}
        <Field label="System role" htmlFor="new-role" error={errors.roleId} hint="What this person can open after signing in.">
          <Select id="new-role" value={v.roleId} options={roleOptions} onChange={set("roleId")} />
        </Field>
        <Field label="Temporary password" htmlFor="new-password" error={errors.password} hint="8 to 72 characters. Share it with the employee.">
          <Input id="new-password" type="password" autoComplete="new-password" value={v.password} onChange={onText("password")} invalid={Boolean(errors.password)} />
        </Field>
      </div>
      {serverError ? (
        <p role="alert" className="mt-4 border-l-4 border-danger bg-panel px-3 py-2 text-sm">
          {serverError}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Create record"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function EmployeesView() {
  const { employees, employeesById, departments, positions } = useHr();
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState<EmployeeStatus | "all">("all");
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter(
      (e) =>
        (dept === "all" || e.department === dept) &&
        (status === "all" || e.status === status) &&
        (!q || [e.id, fullName(e), positionName(positions, e.positionId)].some((v) => v.toLowerCase().includes(q))),
    );
  }, [employees, positions, query, dept, status]);

  const departmentFilters = [{ value: "all", label: "All departments" }, ...departments.map((d) => ({ value: d.id, label: d.name }))];
  const statusFilters: SelectOption<EmployeeStatus | "all">[] = [{ value: "all", label: "All statuses" }, ...EMPLOYEE_STATUS_OPTIONS];

  const columns: Column<Employee>[] = [
    { key: "id", header: "ID", cell: (e) => e.id, sortValue: (e) => e.id },
    { key: "name", header: "Name", cell: (e) => <EmployeeLink id={e.id} showTitle />, sortValue: (e) => fullName(e) },
    { key: "dept", header: "Department", cell: (e) => departmentName(departments, e.department), sortValue: (e) => departmentName(departments, e.department) },
    { key: "status", header: "Status", cell: (e) => <StatusBadge meta={EMPLOYEE_STATUS_META[e.status]} />, sortValue: (e) => e.status },
    {
      key: "manager",
      header: "Reports to",
      cell: (e) => (e.managerId && employeesById[e.managerId] ? fullName(employeesById[e.managerId]) : "-"),
      sortValue: (e) => (e.managerId && employeesById[e.managerId] ? fullName(employeesById[e.managerId]) : ""),
    },
    { key: "hired", header: "Hired", cell: (e) => formatDate(e.hireDate), sortValue: (e) => e.hireDate },
    { key: "contract", header: "Contract", cell: (e) => CONTRACT_LABEL[e.contract.type] },
    { key: "salary", header: "Basic salary / month", align: "right", cell: (e) => formatMoney(salaryAt(e)), sortValue: (e) => salaryAt(e) },
  ];

  return (
    <>
      <PageHeader
        title="Employee records"
        code="HR01"
        description="One record per person: personal details, job, contract and salary history."
        actions={!adding && <Button onClick={() => setAdding(true)}>New employee</Button>}
      />

      {adding && <AddEmployeeForm onCancel={() => setAdding(false)} />}

      <FilterBar>
        <SearchInput id="emp-search" label="Search employees" value={query} onChange={setQuery} placeholder="Search name, ID or position" />
        <Select variant="filter" id="emp-dept" label="Department" value={dept} onChange={setDept} options={departmentFilters} />
        <Select variant="filter" id="emp-status" label="Status" value={status} onChange={setStatus} options={statusFilters} />
      </FilterBar>

      <DataTable caption="Employee records" columns={columns} rows={rows} rowKey={(e) => e.id} empty="No employees match your search." paginate />
    </>
  );
}
