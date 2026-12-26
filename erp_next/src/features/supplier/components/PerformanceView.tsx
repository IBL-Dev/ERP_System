"use client";

import { useMemo, useState } from "react";
import { PERFORMANCE_TARGETS, PRICE_TOLERANCE_PCT } from "@/common/const";
import type { Column, DeliveryRecord, Supplier, SupplierPerformance } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { daysBetween, formatDate } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { useSupplier } from "../SupplierProvider";
import { deliveryMetrics, supplierMetrics } from "../utils";
import { MetricBadge } from "./MetricBadge";
import { PerformanceForm } from "./PerformanceForm";
import { SupplierLink } from "./SupplierLink";

const pct = (v: number | null) => (v === null ? "-" : `${v}%`);

/** Overall scores are judged against the average of the three targets. */
const OVERALL_TARGET = Math.round(((PERFORMANCE_TARGETS.onTimePct + PERFORMANCE_TARGETS.accuracyPct + PERFORMANCE_TARGETS.pricingPct) / 3) * 10) / 10;

type Banner = { tone: "success" | "danger"; text: string };

export function PerformanceView() {
  const { suppliers, suppliersById, deliveries, performance, deletePerformance } = useSupplier();
  const overall = deliveryMetrics(deliveries);
  const recent = [...deliveries].sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));

  const [form, setForm] = useState<{ record?: SupplierPerformance } | null>(null);
  const [viewing, setViewing] = useState<SupplierPerformance | null>(null);
  const [toDelete, setToDelete] = useState<SupplierPerformance | null>(null);
  const [notice, setNotice] = useState<Banner | null>(null);
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const dateError = from && to && to < from ? "The end date cannot be before the start date." : null;

  const records = useMemo(
    () =>
      performance.filter(
        (p) =>
          (supplierFilter === "all" || p.supplierId === supplierFilter) &&
          (dateError || !from || p.periodEnd >= from) &&
          (dateError || !to || p.periodStart <= to),
      ),
    [performance, supplierFilter, from, to, dateError],
  );
  const supplierFilterOptions = [{ value: "all", label: "All suppliers" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))];

  const confirmDelete = async () => {
    if (!toDelete) return;
    const error = await deletePerformance(toDelete.id);
    setNotice(error ? { tone: "danger", text: error } : { tone: "success", text: `Performance record ${toDelete.id} was deleted.` });
    setToDelete(null);
  };

  const recordColumns: Column<SupplierPerformance>[] = [
    { key: "id", header: "Performance ID", cell: (p) => p.id, sortValue: (p) => p.id },
    {
      key: "supplier",
      header: "Supplier",
      cell: (p) => (
        <div>
          <SupplierLink id={p.supplierId} />
          <p className="text-xs text-ink-muted">{p.supplierId}</p>
        </div>
      ),
      sortValue: (p) => suppliersById[p.supplierId]?.name ?? p.supplierId,
    },
    { key: "start", header: "Period start", cell: (p) => formatDate(p.periodStart), sortValue: (p) => p.periodStart },
    { key: "end", header: "Period end", cell: (p) => formatDate(p.periodEnd), sortValue: (p) => p.periodEnd },
    { key: "quality", header: "Quality acceptance", cell: (p) => <MetricBadge value={p.qualityAcceptanceRate} target={PERFORMANCE_TARGETS.accuracyPct} />, sortValue: (p) => p.qualityAcceptanceRate },
    { key: "overall", header: "Overall score", cell: (p) => <MetricBadge value={p.overallScore} target={OVERALL_TARGET} />, sortValue: (p) => p.overallScore },
    {
      key: "actions",
      header: "Actions",
      cell: (p) => (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" aria-label={`View ${p.id}`} onClick={() => setViewing(p)}>View</Button>
          <Button size="sm" variant="secondary" aria-label={`Edit ${p.id}`} onClick={() => { setNotice(null); setForm({ record: p }); }}>Edit</Button>
          <Button size="sm" variant="danger" aria-label={`Delete ${p.id}`} onClick={() => setToDelete(p)}>Delete</Button>
        </div>
      ),
    },
  ];

  const scoreColumns: Column<Supplier>[] = [
    { key: "supplier", header: "Supplier", cell: (s) => <SupplierLink id={s.id} />, sortValue: (s) => s.name },
    { key: "n", header: "Deliveries", align: "right", cell: (s) => supplierMetrics(s.id, deliveries).deliveries, sortValue: (s) => supplierMetrics(s.id, deliveries).deliveries },
    { key: "ontime", header: "On-time delivery", cell: (s) => <MetricBadge value={supplierMetrics(s.id, deliveries).onTimePct} target={PERFORMANCE_TARGETS.onTimePct} />, sortValue: (s) => supplierMetrics(s.id, deliveries).onTimePct ?? -1 },
    {
      key: "lead",
      header: "Lead time",
      align: "right",
      cell: (s) => {
        const m = supplierMetrics(s.id, deliveries);
        return m.avgLeadDays === null ? "-" : `${m.avgLeadDays} days (agreed ${s.leadTimeDays})`;
      },
    },
    { key: "acc", header: "Order accuracy", cell: (s) => <MetricBadge value={supplierMetrics(s.id, deliveries).accuracyPct} target={PERFORMANCE_TARGETS.accuracyPct} />, sortValue: (s) => supplierMetrics(s.id, deliveries).accuracyPct ?? -1 },
    { key: "price", header: "Pricing compliance", cell: (s) => <MetricBadge value={supplierMetrics(s.id, deliveries).pricingPct} target={PERFORMANCE_TARGETS.pricingPct} />, sortValue: (s) => supplierMetrics(s.id, deliveries).pricingPct ?? -1 },
  ];

  const historyColumns: Column<DeliveryRecord>[] = [
    { key: "po", header: "Order", cell: (d) => <span className="font-medium">{d.poId}</span>, sortValue: (d) => d.poId },
    { key: "supplier", header: "Supplier", cell: (d) => <SupplierLink id={d.supplierId} />, sortValue: (d) => suppliersById[d.supplierId]?.name ?? d.supplierId },
    { key: "promised", header: "Promised", cell: (d) => formatDate(d.promisedOn), sortValue: (d) => d.promisedOn },
    { key: "received", header: "Received", cell: (d) => formatDate(d.receivedOn), sortValue: (d) => d.receivedOn },
    {
      key: "delay",
      header: "Timing",
      cell: (d) => {
        const late = daysBetween(d.promisedOn, d.receivedOn);
        return late > 0 ? <StatusBadge tone="danger">{late} days late</StatusBadge> : <StatusBadge tone="success">On time</StatusBadge>;
      },
    },
    {
      key: "qty",
      header: "Accepted / ordered",
      align: "right",
      cell: (d) => `${formatNumber(d.receivedQty)} / ${formatNumber(d.orderedQty)}`,
    },
    {
      key: "variance",
      header: "Invoice vs contract",
      cell: (d) => {
        const variance = ((d.invoicedValue - d.expectedValue) / d.expectedValue) * 100;
        return variance > PRICE_TOLERANCE_PCT ? (
          <StatusBadge tone="danger">{variance.toFixed(1)}% above contract</StatusBadge>
        ) : (
          <StatusBadge tone="success">Matches contract</StatusBadge>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Performance and compliance"
        code="SUP06"
        description="Scorecards worked out from every confirmed delivery: on-time rate, lead time, order accuracy and whether invoices match contract prices."
      />

      <StatGrid>
        <StatTile label="On-time delivery" value={pct(overall.onTimePct)} hint={`Target ${PERFORMANCE_TARGETS.onTimePct}%`} />
        <StatTile label="Average lead time" value={overall.avgLeadDays === null ? "-" : `${overall.avgLeadDays} days`} hint="Order to receipt" />
        <StatTile label="Order accuracy" value={pct(overall.accuracyPct)} hint={`Target ${PERFORMANCE_TARGETS.accuracyPct}%`} />
        <StatTile label="Pricing compliance" value={pct(overall.pricingPct)} hint={`Target ${PERFORMANCE_TARGETS.pricingPct}%`} />
      </StatGrid>

      <section aria-labelledby="records" className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="records" className="font-semibold">Performance records</h2>
          {!form && <Button onClick={() => { setNotice(null); setForm({}); }}>New performance record</Button>}
        </div>
        <Notice tone={notice?.tone}>{notice?.text}</Notice>
        {form && (
          <PerformanceForm
            key={form.record?.id ?? "new"}
            record={form.record}
            onCancel={() => setForm(null)}
            onSaved={(_id, message) => {
              setForm(null);
              setNotice({ tone: "success", text: message });
            }}
          />
        )}
        <FilterBar>
          <Select variant="filter" id="perf-supplier-filter" label="Supplier" value={supplierFilter} onChange={setSupplierFilter} options={supplierFilterOptions} />
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="perf-from" className="text-ink-muted">Period from</label>
            <Input id="perf-from" type="date" controlSize="sm" fullWidth={false} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            <label htmlFor="perf-to" className="text-ink-muted">to</label>
            <Input id="perf-to" type="date" controlSize="sm" fullWidth={false} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} invalid={Boolean(dateError)} />
          </div>
        </FilterBar>
        <Notice tone="danger">{dateError}</Notice>
        <DataTable caption="Supplier performance records" columns={recordColumns} rows={records} rowKey={(p) => p.id} paginate empty="No performance records match your selection." />
        <p className="mt-3 text-xs text-ink-muted">
          Both scores are worked out from the deliveries confirmed in the period. Overall score is the average of on-time delivery, quality acceptance and pricing compliance.
        </p>
      </section>

      <section aria-labelledby="scorecard" className="mb-8">
        <h2 id="scorecard" className="mb-3 font-semibold">Supplier scorecard</h2>
        <DataTable caption="Supplier scorecard" columns={scoreColumns} rows={suppliers} rowKey={(s) => s.id} />
        <p className="mt-3 text-xs text-ink-muted">
          Green means at or above target, amber is within 10 points, red is further below. An invoice more than {PRICE_TOLERANCE_PCT}% above the contract price counts as non-compliant.
        </p>
      </section>

      <section aria-labelledby="history">
        <h2 id="history" className="mb-3 font-semibold">Delivery history</h2>
        <DataTable caption="Delivery history" columns={historyColumns} rows={recent} rowKey={(d) => d.id} paginate empty="No deliveries confirmed yet." />
      </section>

      <Modal
        open={viewing !== null}
        title={viewing ? `Performance record ${viewing.id}` : "Performance record"}
        onClose={() => setViewing(null)}
        footer={<Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>}
      >
        {viewing && (
          <DescriptionList
            items={[
              ["Performance ID", viewing.id],
              ["Supplier ID", viewing.supplierId],
              ["Supplier name", suppliersById[viewing.supplierId]?.name ?? "-"],
              ["Period start", formatDate(viewing.periodStart)],
              ["Period end", formatDate(viewing.periodEnd)],
              ["Quality acceptance", <MetricBadge key="q" value={viewing.qualityAcceptanceRate} target={PERFORMANCE_TARGETS.accuracyPct} />],
              ["Overall score", <MetricBadge key="o" value={viewing.overallScore} target={OVERALL_TARGET} />],
            ]}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete performance record?"
        message={toDelete && <>Record <strong>{toDelete.id}</strong> ({suppliersById[toDelete.supplierId]?.name ?? toDelete.supplierId}, {formatDate(toDelete.periodStart)} to {formatDate(toDelete.periodEnd)}) will be removed. The deliveries it was worked out from are not affected.</>}
        confirmLabel="Delete record"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
