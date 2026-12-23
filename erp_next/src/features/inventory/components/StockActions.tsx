"use client";

import { useState, type FormEvent } from "react";
import type { StockItem } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { apiFetch } from "@/lib/api";

type Props = { items: (StockItem & { id: number })[]; onSaved: (message: string) => void };

export function StockActions({ items, onSaved }: Props) {
  const [mode, setMode] = useState<"item" | "stock" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = (next: typeof mode) => { setError(""); setMode(next); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      if (mode === "item") {
        const categories = await apiFetch<{ id: number; name: string }[]>("/api/inventory/categories");
        const name = f.category.trim();
        const category =
          categories.find((c) => c.name.toLowerCase() === name.toLowerCase()) ??
          (await apiFetch<{ id: number }>("/api/inventory/categories", { method: "POST", body: { name } }));
        const body = { sku: f.sku, name: f.name, uom: f.uom, location: f.location, minStock: Number(f.minStock), categoryId: category.id };
        await apiFetch("/api/inventory/items", { method: "POST", body });
      } else {
        const body = { itemId: Number(f.itemId), type: f.type, quantity: Number(f.quantity), note: f.note };
        await apiFetch("/api/inventory/transactions", { method: "POST", body });
      }
      onSaved(mode === "item" ? "Item added." : "Stock recorded.");
      setMode(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const select = "h-9 w-full rounded-md border border-field-line bg-field px-3 text-sm";

  return (
    <>
      <Button variant="secondary" onClick={() => open("stock")} disabled={!items.length}>Record stock</Button>
      <Button onClick={() => open("item")}>Add item</Button>
      <Modal open={mode !== null} title={mode === "item" ? "Add item" : "Record stock"} onClose={() => setMode(null)}>
        <form onSubmit={submit} className="grid gap-3">
          {mode === "item" ? (
            <>
              <TextField label="SKU" name="sku" required maxLength={50} />
              <TextField label="Name" name="name" required maxLength={150} />
              <TextField label="Category" name="category" required maxLength={100} />
              <TextField label="Unit" name="uom" required maxLength={20} />
              <TextField label="Location" name="location" maxLength={50} />
              <TextField label="Min stock" name="minStock" type="number" min={0} step={1} defaultValue={0} required />
            </>
          ) : (
            <>
              <select name="itemId" aria-label="Item" className={select}>
                {items.map((i) => <option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}
              </select>
              <select name="type" aria-label="Direction" className={select}>
                <option value="in">Stock in</option>
                <option value="out">Stock out</option>
              </select>
              <TextField label="Quantity" name="quantity" type="number" min={1} step={1} required />
              <TextField label="Note" name="note" maxLength={255} />
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMode(null)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
