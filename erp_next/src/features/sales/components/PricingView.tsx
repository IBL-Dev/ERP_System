"use client";

import { useState, type FormEvent } from "react";
import { PANEL_CLASS, QUOTE_VALIDITY_DAYS, TIER_LABEL, TIER_OPTIONS } from "@/common/const";
import type { Column, CustomerTier, PriceRule, PriceRuleType, SalesProduct, SelectOption } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatMoney, formatNumber } from "@/lib/format";
import { useSales } from "../SalesProvider";

const TYPES: readonly SelectOption<PriceRuleType>[] = [
  { value: "quantity_price", label: "Quantity price" },
  { value: "tier_discount", label: "Tier discount" },
  { value: "discount", label: "Product discount" },
];

function AddRuleForm() {
  const { products, addPriceRule } = useSales();
  const [ruleType, setRuleType] = useState<PriceRuleType>("quantity_price");
  const [productId, setProductId] = useState("");
  const [tier, setTier] = useState<CustomerTier>("silver");
  const [minimum, setMinimum] = useState("1");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const isPrice = ruleType === "quantity_price";
  const chosen = productId || String(products[0]?.id ?? "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    const quantity = Number(minimum);
    if (ruleType !== "tier_discount" && !chosen) return setError("Add a product in Inventory first.");
    if (!(value > 0) || (!isPrice && value > 100)) return setError(isPrice ? "Enter a unit price above 0." : "Enter a percentage from 0 to 100.");
    if (!Number.isInteger(quantity) || quantity < 1) return setError("Enter a whole quantity of 1 or more.");
    setError(null);
    const sku = products.find((p) => String(p.id) === chosen)?.sku;
    const saved = await addPriceRule({
      ruleType,
      ruleName: ruleType === "tier_discount" ? `${TIER_LABEL[tier]} tier discount` : `${sku} from ${quantity}`,
      minimumQuantity: quantity,
      ...(ruleType === "tier_discount" ? { customerTier: tier } : { productId: Number(chosen) }),
      ...(isPrice ? { unitPrice: value } : { discountPercentage: value }),
    });
    if (saved) setAmount("");
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">New price rule</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Rule type" htmlFor="rule-type">
          <Select id="rule-type" value={ruleType} options={TYPES} onChange={setRuleType} />
        </Field>
        {ruleType === "tier_discount" ? (
          <Field label="Customer tier" htmlFor="rule-tier">
            <Select id="rule-tier" value={tier} options={TIER_OPTIONS} onChange={setTier} />
          </Field>
        ) : (
          <Field label="Product" htmlFor="rule-product">
            <Select id="rule-product" value={chosen} options={products.map((p) => ({ value: String(p.id), label: `${p.sku} – ${p.name}` }))} onChange={setProductId} />
          </Field>
        )}
        <Field label="Minimum quantity" htmlFor="rule-min">
          <Input id="rule-min" type="number" min={1} step={1} value={minimum} onChange={(e) => setMinimum(e.target.value)} />
        </Field>
        <Field label={isPrice ? "Unit price" : "Discount %"} htmlFor="rule-amount" error={error}>
          <Input id="rule-amount" type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} invalid={Boolean(error)} />
        </Field>
      </div>
      <div className="mt-4">
        <Button type="submit">Add rule</Button>
      </div>
    </form>
  );
}

export function PricingView() {
  const { products, priceRules, setPriceRuleStatus, removePriceRule } = useSales();
  const active = priceRules.filter((r) => r.status === "active");
  const breaksOf = (productId: number) =>
    active.filter((r) => r.ruleType === "quantity_price" && r.productId === productId && !r.customerId).sort((a, b) => a.minimumQuantity - b.minimumQuantity);
  const sellable = products.filter((p) => breaksOf(p.id).length);
  const tiers = active.filter((r) => r.ruleType === "tier_discount" && !r.productId && !r.customerId);

  const columns: Column<SalesProduct>[] = [
    { key: "sku", header: "SKU", cell: (i) => i.sku },
    { key: "name", header: "Item", cell: (i) => <span className="font-medium">{i.name}</span> },
    {
      key: "breaks",
      header: "Price breaks (per unit)",
      cell: (i) => (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {breaksOf(i.id).map((b) => (
            <li key={b.id} className="whitespace-nowrap">
              <span className="text-ink-muted">{formatNumber(b.minimumQuantity)}+ units: </span>
              <span className="tabular-nums">{formatMoney(b.unitPrice ?? 0)}</span>
            </li>
          ))}
        </ul>
      ),
    },
    { key: "available", header: "Available now", align: "right", cell: (i) => formatNumber(i.qty.available) },
  ];

  const tierColumns: Column<PriceRule>[] = [
    { key: "tier", header: "Customer tier", cell: (r) => (r.customerTier ? TIER_LABEL[r.customerTier] : "-") },
    { key: "pct", header: "Extra discount", align: "right", cell: (r) => (r.discountPercentage != null ? `${r.discountPercentage}%` : formatMoney(r.discountAmount ?? 0)) },
  ];

  const ruleColumns: Column<PriceRule>[] = [
    { key: "name", header: "Rule", cell: (r) => <span className="font-medium">{r.ruleName}</span> },
    { key: "type", header: "Type", cell: (r) => TYPES.find((t) => t.value === r.ruleType)?.label },
    { key: "min", header: "From qty", align: "right", cell: (r) => formatNumber(r.minimumQuantity) },
    {
      key: "value",
      header: "Value",
      align: "right",
      cell: (r) => (r.unitPrice != null ? formatMoney(r.unitPrice) : r.discountPercentage != null ? `${r.discountPercentage}%` : formatMoney(r.discountAmount ?? 0)),
    },
    { key: "status", header: "Status", cell: (r) => <StatusBadge tone={r.status === "active" ? "success" : "neutral"}>{r.status === "active" ? "Active" : "Inactive"}</StatusBadge> },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPriceRuleStatus(r.id, r.status === "active" ? "inactive" : "active")}>
            {r.status === "active" ? "Deactivate" : "Activate"}
          </Button>
          <Button size="sm" variant="danger" onClick={() => removePriceRule(r.id)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Pricing rules"
        code="SAL02"
        description="How quote prices are worked out. The quantity price break sets the unit price, then the largest discount that applies is taken off the line."
      />

      <AddRuleForm />

      <section aria-labelledby="breaks" className="mb-8">
        <h2 id="breaks" className="mb-3 font-semibold">Quantity price breaks</h2>
        <DataTable caption="Quantity price breaks per item" columns={columns} rows={sellable} rowKey={(i) => i.sku} empty="No prices yet. Add a quantity price above." />
      </section>

      <section aria-labelledby="tiers" className="mb-8 max-w-md">
        <h2 id="tiers" className="mb-3 font-semibold">Customer tier discounts</h2>
        <DataTable caption="Customer tier discounts" columns={tierColumns} rows={tiers} rowKey={(r) => String(r.id)} empty="No tier discounts." />
      </section>

      <section aria-labelledby="rules">
        <h2 id="rules" className="mb-3 font-semibold">All rules</h2>
        <DataTable caption="All price rules" columns={ruleColumns} rows={priceRules} rowKey={(r) => String(r.id)} empty="No rules yet." paginate />
      </section>

      <p className="mt-6 text-xs text-ink-muted">Quotes stay valid for {QUOTE_VALIDITY_DAYS} days.</p>
    </>
  );
}
