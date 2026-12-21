"use client";

import { useMemo, useState, type FormEvent } from "react";
import { PANEL_CLASS } from "@/common/const";
import type { Column, DepartmentRecord } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { useHr } from "../HrProvider";
import { fullName } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

type Props = { onSaved: (message: string) => void; onCancel: () => void };

function DepartmentForm({ onSaved, onCancel }: Props) {
  const { employees, nextDepartmentId, addDepartment } = useHr();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [managerId, setManagerId] = useState(employees[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<{ name?: string; code?: string; manager?: string }>({});

  const managerOptions = employees.filter((e) => e.status !== "terminated").map((e) => ({ value: e.id, label: `${fullName(e)} (${e.id})` }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = "Enter the department name.";
    if (!code.trim()) found.code = "Enter a short department code, such as FIN.";
    else if (!/^[A-Za-z0-9-]{2,10}$/.test(code.trim())) found.code = "Use 2 to 10 letters, numbers or dashes.";
    if (!managerId) found.manager = "Choose the department manager.";
    if (Object.keys(found).length) return setErrors(found);

    // The provider also checks for duplicate names and codes.
    const message = await addDepartment({ name, code, managerId, description });
    if (message) {
      setErrors(message.includes("code") ? { code: message } : message.includes("manager") ? { manager: message } : { name: message });
      return;
    }
    onSaved(`Department ${name.trim()} created.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Create department</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Department ID" htmlFor="dep-id" hint="Generated automatically.">
          <Input id="dep-id" value={nextDepartmentId} readOnly className="bg-hover" />
        </Field>
        <Field label="Department name" htmlFor="dep-name" error={errors.name}>
          <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Department code" htmlFor="dep-code" error={errors.code}>
          <Input id="dep-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} invalid={Boolean(errors.code)} />
        </Field>
        <Field label="Manager" htmlFor="dep-manager" error={errors.manager}>
          <Select id="dep-manager" value={managerId} options={managerOptions} onChange={setManagerId} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description" htmlFor="dep-desc">
            <Input id="dep-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Create department</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function DepartmentsView() {
  const { departments, employees, employeesById } = useHr();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const headcount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of employees) counts[e.department] = (counts[e.department] ?? 0) + 1;
    return counts;
  }, [employees]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return departments.filter((d) => !q || [d.id, d.name, d.code].some((v) => v.toLowerCase().includes(q)));
  }, [departments, query]);

  const managerName = (d: DepartmentRecord) => (d.managerId && employeesById[d.managerId] ? fullName(employeesById[d.managerId]) : "");

  const columns: Column<DepartmentRecord>[] = [
    { key: "id", header: "Department ID", cell: (d) => d.id, sortValue: (d) => d.id },
    { key: "name", header: "Name", cell: (d) => d.name, sortValue: (d) => d.name },
    { key: "code", header: "Code", cell: (d) => d.code, sortValue: (d) => d.code },
    { key: "manager", header: "Manager", cell: (d) => (d.managerId ? <EmployeeLink id={d.managerId} /> : "-"), sortValue: managerName },
    { key: "people", header: "Employees", align: "right", cell: (d) => headcount[d.id] ?? 0, sortValue: (d) => headcount[d.id] ?? 0 },
    { key: "desc", header: "Description", cell: (d) => d.description || "-" },
  ];

  return (
    <>
      <PageHeader
        title="Departments"
        code="HR09"
        description="The departments employees belong to, each with a manager."
        actions={!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Create department</Button>}
      />
      <Notice>{notice}</Notice>
      {adding && (
        <DepartmentForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
          }}
        />
      )}
      <FilterBar>
        <SearchInput id="dep-search" label="Search departments" value={query} onChange={setQuery} placeholder="Search name, code or ID" />
      </FilterBar>
      <DataTable caption="Departments" columns={columns} rows={rows} rowKey={(d) => d.id} empty="No departments match your search." paginate />
    </>
  );
}
