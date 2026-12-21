"use client";

import { useMemo, useState, type FormEvent } from "react";
import { PANEL_CLASS, PAY_GRADE_LABEL, PAY_GRADE_OPTIONS } from "@/common/const";
import type { Column, JobPosition, PayGrade, SelectOption } from "@/common/type";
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
import { departmentName } from "../utils";

type Props = { onSaved: (message: string) => void; onCancel: () => void };

function PositionForm({ onSaved, onCancel }: Props) {
  const { departments, addPosition } = useHr();
  const [name, setName] = useState("");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [payGrade, setPayGrade] = useState<PayGrade>("staff");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<{ name?: string; department?: string }>({});

  const departmentOptions = departments.map((d) => ({ value: d.id, label: d.name }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErrors({ name: "Enter the position name." });
    if (!departmentId) return setErrors({ department: "Choose a department." });
    const message = await addPosition({ name, departmentId, payGrade, description });
    if (message) return setErrors({ name: message });
    onSaved(`Position ${name.trim()} created.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Create job position</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Position" htmlFor="pos-name" error={errors.name}>
          <Input id="pos-name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Assign department" htmlFor="pos-dept" error={errors.department}>
          <Select id="pos-dept" value={departmentId} options={departmentOptions} onChange={setDepartmentId} />
        </Field>
        <Field label="Pay grade" htmlFor="pos-grade">
          <Select id="pos-grade" value={payGrade} options={PAY_GRADE_OPTIONS} onChange={setPayGrade} />
        </Field>
        <div className="sm:col-span-2 xl:col-span-3">
          <Field label="Description" htmlFor="pos-desc">
            <Input id="pos-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Create position</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function PositionsView() {
  const { positions, departments, employees } = useHr();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState("all");
  const [grade, setGrade] = useState<PayGrade | "all">("all");

  const holders = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of employees) counts[e.positionId] = (counts[e.positionId] ?? 0) + 1;
    return counts;
  }, [employees]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return positions.filter(
      (p) => (dept === "all" || p.departmentId === dept) && (grade === "all" || p.payGrade === grade) && (!q || p.name.toLowerCase().includes(q)),
    );
  }, [positions, query, dept, grade]);

  const departmentFilters = [{ value: "all", label: "All departments" }, ...departments.map((d) => ({ value: d.id, label: d.name }))];
  const gradeFilters: SelectOption<PayGrade | "all">[] = [{ value: "all", label: "All pay grades" }, ...PAY_GRADE_OPTIONS];

  const columns: Column<JobPosition>[] = [
    { key: "id", header: "ID", cell: (p) => p.id, sortValue: (p) => p.id },
    { key: "name", header: "Position", cell: (p) => p.name, sortValue: (p) => p.name },
    { key: "dept", header: "Department", cell: (p) => departmentName(departments, p.departmentId), sortValue: (p) => departmentName(departments, p.departmentId) },
    { key: "grade", header: "Pay grade", cell: (p) => PAY_GRADE_LABEL[p.payGrade], sortValue: (p) => PAY_GRADE_LABEL[p.payGrade] },
    { key: "people", header: "Employees", align: "right", cell: (p) => holders[p.id] ?? 0, sortValue: (p) => holders[p.id] ?? 0 },
    { key: "desc", header: "Description", cell: (p) => p.description || "-" },
  ];

  return (
    <>
      <PageHeader
        title="Job positions"
        code="HR10"
        description="The positions employees can hold. A position belongs to one department and has a pay grade."
        actions={!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Create position</Button>}
      />
      <Notice>{notice}</Notice>
      {adding && (
        <PositionForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
          }}
        />
      )}
      <FilterBar>
        <SearchInput id="pos-search" label="Search positions" value={query} onChange={setQuery} placeholder="Search position" />
        <Select variant="filter" id="pos-filter-dept" label="Department" value={dept} onChange={setDept} options={departmentFilters} />
        <Select variant="filter" id="pos-filter-grade" label="Pay grade" value={grade} onChange={setGrade} options={gradeFilters} />
      </FilterBar>
      <DataTable caption="Job positions" columns={columns} rows={rows} rowKey={(p) => p.id} empty="No positions match your filters." paginate />
    </>
  );
}
