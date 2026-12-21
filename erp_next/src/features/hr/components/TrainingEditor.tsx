"use client";

import { useState, type FormEvent } from "react";
import { PANEL_CLASS, TRAINING_STATUS_OPTIONS } from "@/common/const";
import type { Training, TrainingStored } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { todayIso } from "@/lib/date";
import { useHr } from "../HrProvider";
import { fullName } from "../utils";

type Props = {
  /** Training to change. Leave out to add a new one. */
  training?: Training;
  onDone: (message?: string) => void;
};

type Errors = { name?: string; trainer?: string; start?: string; end?: string; form?: string };

/** Form for adding a training, or changing one that already exists. */
export function TrainingEditor({ training, onDone }: Props) {
  const { employees, addTraining, updateTraining } = useHr();
  const editing = Boolean(training);

  const [employeeId, setEmployeeId] = useState(training?.employeeId ?? employees[0]?.id ?? "");
  const [name, setName] = useState(training?.name ?? "");
  const [description, setDescription] = useState(training?.description ?? "");
  const [trainer, setTrainer] = useState(training?.trainer ?? "");
  const [startDate, setStartDate] = useState(training?.startDate ?? todayIso());
  const [endDate, setEndDate] = useState(training?.endDate ?? todayIso());
  const [status, setStatus] = useState<TrainingStored>(training?.status ?? "scheduled");
  const [errors, setErrors] = useState<Errors>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (!name.trim()) found.name = "Enter the training name.";
    if (!trainer.trim()) found.trainer = "Enter the trainer's name.";
    if (!startDate) found.start = "Choose a start date.";
    if (!endDate) found.end = "Choose an end date.";
    else if (startDate && endDate < startDate) found.end = "The end date must be on or after the start date.";
    setErrors(found);
    if (Object.keys(found).length) return;

    const input = { name, description, trainer, startDate, endDate, status };
    const message = training ? await updateTraining(training.id, input) : await addTraining({ employeeId, ...input });
    if (message) return setErrors({ form: message });
    onDone(training ? `Training ${training.id} updated.` : `Training "${name.trim()}" added.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">{editing ? `Update ${training?.id}` : "Add a training"}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Employee" htmlFor="tr-emp">
          <Select id="tr-emp" value={employeeId} options={employees.map((e) => ({ value: e.id, label: `${fullName(e)} (${e.id})` }))} onChange={setEmployeeId} disabled={editing} />
        </Field>
        <Field label="Training name" htmlFor="tr-name" error={errors.name}>
          <Input id="tr-name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Trainer" htmlFor="tr-trainer" error={errors.trainer} hint="A manager, an executive or an outside trainer.">
          <Input id="tr-trainer" value={trainer} onChange={(e) => setTrainer(e.target.value)} invalid={Boolean(errors.trainer)} />
        </Field>
        <Field label="Status" htmlFor="tr-status">
          <Select id="tr-status" value={status} options={TRAINING_STATUS_OPTIONS} onChange={setStatus} />
        </Field>
        <Field label="Start date" htmlFor="tr-start" error={errors.start}>
          <Input id="tr-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} invalid={Boolean(errors.start)} />
        </Field>
        <Field label="End date" htmlFor="tr-end" error={errors.end}>
          <Input id="tr-end" type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} invalid={Boolean(errors.end)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description" htmlFor="tr-desc">
            <Input id="tr-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
      </div>
      {errors.form && <p role="alert" className="mt-3 text-sm text-danger">{errors.form}</p>}
      <div className="mt-4 flex gap-2">
        <Button type="submit">{editing ? "Save changes" : "Add training"}</Button>
        <Button variant="secondary" onClick={() => onDone()}>Cancel</Button>
      </div>
    </form>
  );
}
