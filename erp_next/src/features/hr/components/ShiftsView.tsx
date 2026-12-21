"use client";

import { useState, type FormEvent } from "react";
import { PANEL_CLASS } from "@/common/const";
import type { Column, ShiftRecord } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";
import { useHr } from "../HrProvider";

type Props = { onSaved: (message: string) => void; onCancel: () => void };

function ShiftForm({ onSaved, onCancel }: Props) {
  const { nextShiftId, addShift } = useHr();
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [grace, setGrace] = useState("10");
  const [errors, setErrors] = useState<{ name?: string; start?: string; end?: string; grace?: string }>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = "Enter the shift name.";
    if (!start) found.start = "Enter the start time.";
    if (!end) found.end = "Enter the end time.";
    const minutes = Number(grace);
    if (grace.trim() === "" || !Number.isInteger(minutes) || minutes < 0 || minutes > 120) found.grace = "Enter whole minutes from 0 to 120.";
    if (Object.keys(found).length) return setErrors(found);

    const message = await addShift({ name, start, end, graceMinutes: minutes });
    if (message) {
      setErrors(message.includes("grace") ? { grace: message } : message.includes("time") ? { end: message } : { name: message });
      return;
    }
    onSaved(`Shift ${name.trim()} created.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Create work shift</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Shift ID" htmlFor="sh-id" hint="Generated automatically.">
          <Input id="sh-id" value={nextShiftId} readOnly className="bg-hover" />
        </Field>
        <Field label="Shift name" htmlFor="sh-name" error={errors.name}>
          <Input id="sh-name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Start time" htmlFor="sh-start" error={errors.start}>
          <Input id="sh-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} invalid={Boolean(errors.start)} />
        </Field>
        <Field label="End time" htmlFor="sh-end" error={errors.end}>
          <Input id="sh-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} invalid={Boolean(errors.end)} />
        </Field>
        <Field label="Grace period (minutes)" htmlFor="sh-grace" error={errors.grace} hint="Minutes after the start time before an arrival counts as late.">
          <Input id="sh-grace" type="number" min={0} max={120} step={1} value={grace} onChange={(e) => setGrace(e.target.value)} invalid={Boolean(errors.grace)} className="tabular-nums" />
        </Field>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Create shift</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function ShiftsView() {
  const { shifts } = useHr();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const columns: Column<ShiftRecord>[] = [
    { key: "id", header: "Shift ID", cell: (s) => s.id, sortValue: (s) => s.id },
    { key: "name", header: "Shift name", cell: (s) => s.name, sortValue: (s) => s.name },
    { key: "start", header: "Start time", cell: (s) => s.start, sortValue: (s) => s.start },
    { key: "end", header: "End time", cell: (s) => s.end, sortValue: (s) => s.end },
    { key: "grace", header: "Grace period", align: "right", cell: (s) => `${s.graceMinutes} min`, sortValue: (s) => s.graceMinutes },
  ];

  return (
    <>
      <PageHeader
        title="Work shifts"
        code="HR11"
        description="Shift times and the grace period after which an arrival counts as late."
        actions={!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Create shift</Button>}
      />
      <Notice>{notice}</Notice>
      {adding && (
        <ShiftForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
          }}
        />
      )}
      <DataTable caption="Work shifts" columns={columns} rows={shifts} rowKey={(s) => s.id} empty="No shifts yet." paginate />
    </>
  );
}
