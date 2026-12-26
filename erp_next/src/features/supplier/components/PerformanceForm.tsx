"use client";

import { useState, type FormEvent } from "react";
import { PANEL_CLASS } from "@/common/const";
import type { SupplierPerformance } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { ReadOnlyInput } from "@/components/ui/ReadOnlyInput";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { addMonths, monthOf } from "@/lib/date";
import { TODAY } from "../today";
import { useSupplier } from "../SupplierProvider";
import { isIsoDate, performanceFor } from "../utils";

type Props = {
  /** Omit to create a new record. */
  record?: SupplierPerformance;
  onSaved: (id: string, message: string) => void;
  onCancel: () => void;
};

/**
 * Create and edit form for a performance record. The two scores are not typed in: they are worked out from the
 * deliveries the supplier made in the chosen period, so they always agree with the delivery history.
 */
export function PerformanceForm({ record, onSaved, onCancel }: Props) {
  const { suppliers, suppliersById, deliveries, createPerformance, updatePerformance } = useSupplier();
  const [supplierId, setSupplierId] = useState(record?.supplierId ?? "");
  const [periodStart, setPeriodStart] = useState<string>(record?.periodStart ?? `${addMonths(monthOf(TODAY), -3)}-01`);
  const [periodEnd, setPeriodEnd] = useState<string>(record?.periodEnd ?? TODAY);
  const [errors, setErrors] = useState<Partial<Record<"supplierId" | "periodStart" | "periodEnd", string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const supplier = suppliersById[supplierId];
  const validPeriod = isIsoDate(periodStart) && isIsoDate(periodEnd) && periodEnd >= periodStart;
  const figures = supplier && validPeriod ? performanceFor(supplierId, periodStart, periodEnd, deliveries) : null;
  const supplierOptions = [{ value: "", label: "Select a supplier" }, ...suppliers.map((s) => ({ value: s.id, label: `${s.id} – ${s.name}` }))];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!supplierId) found.supplierId = "Choose a supplier.";
    if (!isIsoDate(periodStart)) found.periodStart = "Enter the period start date.";
    if (!isIsoDate(periodEnd)) found.periodEnd = "Enter the period end date.";
    else if (isIsoDate(periodStart) && periodEnd < periodStart) found.periodEnd = "The period end cannot be before the start.";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    if (record) {
      const error = await updatePerformance(record.id, { supplierId, periodStart, periodEnd });
      if (error) return setFormError(error);
      onSaved(record.id, `Performance record ${record.id} was updated.`);
    } else {
      const result = await createPerformance({ supplierId, periodStart, periodEnd });
      if (!result.ok) return setFormError(result.reason);
      onSaved(result.id, `Performance record ${result.id} was created.`);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">{record ? `Edit performance record ${record.id}` : "New performance record"}</h2>
      <div className="mt-3">
        <Notice tone="danger">{formError}</Notice>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Performance ID" htmlFor="perf-id">
          <ReadOnlyInput id="perf-id" value={record?.id ?? "Generated when saved"} />
        </Field>
        <Field label="Supplier" htmlFor="perf-supplier" error={errors.supplierId} hint={record ? "The supplier cannot be changed after the record is saved." : undefined}>
          <Select id="perf-supplier" value={supplierId} options={supplierOptions} disabled={Boolean(record)} onChange={setSupplierId} />
        </Field>
        <Field label="Supplier ID and name" htmlFor="perf-supplier-info">
          <ReadOnlyInput id="perf-supplier-info" value={supplier ? `${supplier.id} – ${supplier.name}` : "Choose a supplier"} />
        </Field>
        <Field label="Period start date" htmlFor="perf-start" error={errors.periodStart}>
          <Input id="perf-start" type="date" value={periodStart} max={periodEnd || undefined} onChange={(e) => setPeriodStart(e.target.value)} invalid={Boolean(errors.periodStart)} />
        </Field>
        <Field label="Period end date" htmlFor="perf-end" error={errors.periodEnd}>
          <Input id="perf-end" type="date" value={periodEnd} min={periodStart || undefined} onChange={(e) => setPeriodEnd(e.target.value)} invalid={Boolean(errors.periodEnd)} />
        </Field>
        <div />
        <Field label="Quality acceptance rate" htmlFor="perf-quality" hint="Accepted units as a percentage of ordered units.">
          <ReadOnlyInput id="perf-quality" value={figures ? `${figures.qualityAcceptanceRate}%` : "-"} />
        </Field>
        <Field label="Overall score" htmlFor="perf-overall" hint="Average of on-time delivery, quality acceptance and pricing compliance.">
          <ReadOnlyInput id="perf-overall" value={figures ? `${figures.overallScore}%` : "-"} />
        </Field>
        <p aria-live="polite" className="self-end pb-2 text-sm text-ink-muted">
          {supplier && validPeriod && !figures ? "No confirmed deliveries from this supplier in this period." : "Calculated from the confirmed deliveries in the period."}
        </p>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">{record ? "Save changes" : "Create record"}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
