"use client";

import { useMemo, useState } from "react";
import { TRAINING_FILTERS, TRAINING_META } from "@/common/const";
import type { Column, SelectOption, Training, TrainingFilter } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/date";
import { useHr } from "../HrProvider";
import { fullName, trainingStatus } from "../utils";
import { EmployeeLink } from "./EmployeeLink";
import { TrainingEditor } from "./TrainingEditor";

export function TrainingView() {
  const { training, employees, employeesById, completeTraining } = useHr();
  const [filter, setFilter] = useState<TrainingFilter>("all");
  const [who, setWho] = useState("all");
  // "new" opens the add form; a training id opens the editor for that training.
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const nameOf = (id: string) => (employeesById[id] ? fullName(employeesById[id]) : id);

  const rows = useMemo(
    () =>
      training
        .filter((t) => (filter === "all" || trainingStatus(t) === filter) && (who === "all" || t.employeeId === who))
        .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [training, filter, who],
  );

  const completed = training.filter((t) => t.status === "completed").length;
  const overdue = training.filter((t) => trainingStatus(t) === "overdue").length;
  const active = training.filter((t) => t.status === "in-progress").length;
  const countable = training.filter((t) => t.status !== "cancelled").length;
  const rate = countable ? Math.round((completed / countable) * 100) : 0;
  const editing = editor && editor !== "new" ? training.find((t) => t.id === editor) : undefined;

  const whoOptions: SelectOption[] = [{ value: "all", label: "All employees" }, ...employees.map((e) => ({ value: e.id, label: fullName(e) }))];

  const columns: Column<Training>[] = [
    { key: "emp", header: "Employee", cell: (t) => <EmployeeLink id={t.employeeId} showTitle />, sortValue: (t) => nameOf(t.employeeId) },
    {
      key: "name",
      header: "Training name",
      sortValue: (t) => t.name,
      cell: (t) => (
        <div>
          <p>{t.name}</p>
          {t.description && <p className="max-w-xs text-xs text-ink-muted">{t.description}</p>}
        </div>
      ),
    },
    { key: "trainer", header: "Trainer", cell: (t) => t.trainer, sortValue: (t) => t.trainer },
    { key: "start", header: "Start date", cell: (t) => formatDate(t.startDate), sortValue: (t) => t.startDate },
    { key: "end", header: "End date", cell: (t) => formatDate(t.endDate), sortValue: (t) => t.endDate },
    { key: "status", header: "Status", cell: (t) => <StatusBadge meta={TRAINING_META[trainingStatus(t)]} />, sortValue: (t) => trainingStatus(t) },
    {
      key: "action",
      header: "Action",
      cell: (t) => (
        <div className="flex gap-2">
          {t.status !== "completed" && t.status !== "cancelled" && (
            <Button size="sm" variant="secondary" onClick={() => completeTraining(t.id)}>Mark complete</Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => { setNotice(null); setEditor(t.id); }}>Edit</Button>
        </div>
      ),
    },
  ];

  const done = (message?: string) => {
    if (message) setNotice(message);
    setEditor(null);
  };

  return (
    <>
      <PageHeader
        title="Training"
        code="HR07"
        description="Trainings assigned to employees, with trainer, dates and status. Add a training, or edit an existing one."
        actions={editor === null && <Button onClick={() => { setNotice(null); setEditor("new"); }}>Add training</Button>}
      />

      <StatGrid>
        <StatTile label="Completion rate" value={`${rate}%`} hint={`${completed} of ${countable} trainings`} />
        <StatTile label="In progress" value={active} />
        <StatTile label="Overdue" value={overdue} tone={overdue ? "danger" : undefined} />
        <StatTile label="Trainings assigned" value={training.length} />
      </StatGrid>

      <Notice>{notice}</Notice>
      {editor === "new" && <TrainingEditor onDone={done} />}
      {editing && <TrainingEditor key={editing.id} training={editing} onDone={done} />}

      <FilterBar>
        <Select variant="filter" id="train-who" label="Employee" value={who} onChange={setWho} options={whoOptions} />
        <Select variant="filter" id="train-filter" label="Status" value={filter} onChange={setFilter} options={TRAINING_FILTERS} />
      </FilterBar>

      <DataTable caption="Training tracking" columns={columns} rows={rows} rowKey={(t) => t.id} empty="No trainings for this selection." paginate />
    </>
  );
}
