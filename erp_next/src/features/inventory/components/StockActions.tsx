"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { StockItem } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { apiFetch } from "@/lib/api";

export type Item = StockItem & { id: number; category?: { name: string } };
type Props = { items: Item[]; onSaved: (message: string) => void; editing: Item | null; onClose: () => void };

export function StockActions({ items, onSaved, editing, onClose }: Props) {
  const [chosen, setMode] = useState<"item" | "stock" | null>(null);
  const mode = editing ? "item" : chosen;
  const [direction, setDirection] = useState("in");
  const close = () => { setMode(null); setError(""); onClose(); };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = (next: typeof mode) => {
    setError("");
    setMode(next);
    if (next === "stock") apiFetch<typeof warehouses>("/api/inventory/warehouses").then(setWarehouses, (e: Error) => setError(e.message));
  };


  const [warehouseId, setWarehouseId] = useState(0);
  const [warehouses, setWarehouses] = useState<{ warehouseId: number; name: string; isActive: boolean }[]>([]);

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
        await apiFetch(`/api/inventory/items${editing ? `/${editing.id}` : ""}`, { method: editing ? "PATCH" : "POST", body });
      } else if (direction === "out") {
        const body = { itemId: Number(f.itemId), type: "out", quantity: Number(f.quantity), note: f.note };
        await apiFetch("/api/inventory/transactions", { method: "POST", body });
      } else {
        const body = { itemId: Number(f.itemId), warehouseId: storeId, quantity: Number(f.quantity), unitCost: Number(f.unitCost), note: f.note, serialNo: f.serialNo.trim() || undefined, batchNo: f.batchNo.trim() || undefined, expiryDate: f.expiryDate || undefined };
        await apiFetch("/api/inventory/goods-flow", { method: "POST", body });
      }
      onSaved(mode === "item" ? "Item saved." : direction === "in" ? "Stock recorded as In Transit. See Goods flow." : "Stock out recorded.");
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const select = "h-9 w-full rounded-md border border-field-line bg-field px-3 text-sm";
  const row = "grid gap-1 text-sm sm:grid-cols-[7rem_1fr] sm:items-center sm:gap-4";
  const stores = warehouses.filter((w) => w.isActive);
  const storeId = warehouseId || stores[0]?.warehouseId;
  const blocked = mode === "stock" && direction === "in" && !storeId;

  return (
    <>
      <Link href="/inventory/warehouses" className="text-sm text-accent">Warehouses</Link>
      <Button variant="secondary" onClick={() => open("stock")} disabled={!items.length}>Record stock</Button>
      <Button onClick={() => open("item")}>Add item</Button>
      <Modal className="fixed inset-0 m-auto h-fit max-h-[90dvh] overflow-y-auto" open={mode !== null} title={editing ? "Edit item" : mode === "item" ? "Add item" : "Record stock"} onClose={close}>
        <form key={editing?.id ?? "new"} onSubmit={submit} className="grid gap-3">
          {mode === "item" ? (
            <>
              <TextField label="SKU" name="sku" required maxLength={50} defaultValue={editing?.sku} />
              <TextField label="Name" name="name" required maxLength={150} defaultValue={editing?.name} />
              <TextField label="Category" name="category" required maxLength={100} defaultValue={editing?.category?.name} />
              <TextField label="Unit" name="uom" required maxLength={20} defaultValue={editing?.uom} />
              <TextField label="Location" name="location" maxLength={50} defaultValue={editing?.location} />
              <TextField label="Min stock" name="minStock" type="number" min={0} step={1} defaultValue={editing?.minStock ?? 0} required />
            </>
          ) : (
            <>
              <label className={row}>Direction
                <select value={direction} onChange={(e) => setDirection(e.target.value)} className={select}>
                  <option value="in">Stock in</option>
                  <option value="out">Stock out</option>
                </select>
              </label>
              <label className={row}>Item
                <select name="itemId" className={select}>
                  {items.map((i) => <option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}
                </select>
              </label>
              <TextField label="Quantity" name="quantity" type="number" min={1} step={1} required />
              {direction === "in" && (
                <>
                  <label className={row}>Warehouse
                    <select value={storeId ?? ""} onChange={(e) => setWarehouseId(Number(e.target.value))} required className={select}>
                      {stores.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.name}</option>)}
                    </select>
                  </label>
                  <TextField label="Unit cost" name="unitCost" type="number" min={0} step="0.01" defaultValue={0} required />
                  <TextField label="Serial no." name="serialNo" maxLength={80} />
                  <TextField label="Batch no." name="batchNo" maxLength={80} />
                  <TextField label="Expiry date" name="expiryDate" type="date" />
                </>
              )}
              <TextField label="Note" name="note" maxLength={255} />
              {blocked && <p className="text-sm text-danger">No active warehouse. <Link href="/inventory/warehouses" className="underline">Add one first</Link>.</p>}
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-center gap-2">
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={busy || blocked}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
