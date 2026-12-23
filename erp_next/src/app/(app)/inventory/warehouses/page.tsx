"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { TextField } from "@/components/ui/TextField";
import { useApi } from "@/features/inventory/useApi";
import { apiFetch } from "@/lib/api";

type Warehouse = { warehouseId: number; name: string; address: string | null };
type Location = { locationId: number; warehouseId: number; locationType: string };
type Edit = { path: string; method: "POST" | "PATCH"; field: "name" | "locationType"; value: string; address?: string; extra?: object };

export default function Page() {
  const warehouses = useApi<Warehouse[]>("/api/inventory/warehouses");
  const locations = useApi<Location[]>("/api/inventory/locations");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit) return;
    const form = event.currentTarget;
    const value = String(new FormData(form).get("value")).trim();
    try {
      await apiFetch(edit.path, { method: edit.method, body: { ...edit.extra, [edit.field]: value, ...(edit.field === "name" && { address: String(new FormData(form).get("address")).trim() }) } });
      setEdit(null);
      warehouses.reload();
      locations.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const open = (next: Edit) => { setError(""); setEdit(next); };
  const base = "/api/inventory";

  return (
    <>
      <PageHeader title="Warehouses" actions={<Button onClick={() => open({ path: `${base}/warehouses`, method: "POST", field: "name", value: "" })}>Add warehouse</Button>} />
      <p role="status" className="text-sm">{warehouses.error || locations.error || (!warehouses.data ? "Loading…" : warehouses.data.length === 0 && "No warehouses yet.")}</p>
      {warehouses.data?.map((w) => (
        <section key={w.warehouseId} className="mb-3 rounded-md border border-line bg-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">{w.name}</h2>
              <p className="text-sm text-ink-muted">{w.address || "No address"}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => open({ path: `${base}/warehouses/${w.warehouseId}`, method: "PATCH", field: "name", value: w.name, address: w.address ?? "" })}>Edit</Button>
              <Button size="sm" onClick={() => open({ path: `${base}/locations`, method: "POST", field: "locationType", value: "", extra: { warehouseId: w.warehouseId } })}>Add location</Button>
            </div>
          </div>
          {locations.data?.filter((l) => l.warehouseId === w.warehouseId).map((l) => (
            <div key={l.locationId} className="mt-2 flex items-center justify-between text-sm">
              <span>{l.locationType}</span>
              <Button size="sm" variant="secondary" onClick={() => open({ path: `${base}/locations/${l.locationId}`, method: "PATCH", field: "locationType", value: l.locationType })}>Edit</Button>
            </div>
          ))}
        </section>
      ))}
      <Modal className="fixed inset-0 m-auto h-fit max-h-[90dvh] overflow-y-auto" open={edit !== null} title={edit?.method === "POST" ? "Add" : "Edit"} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="grid gap-3">
          <TextField label={edit?.field === "name" ? "Warehouse name" : "Location"} name="value" defaultValue={edit?.value} required maxLength={edit?.field === "name" ? 100 : 30} />
          {edit?.field === "name" && <TextField label="Address" name="address" defaultValue={edit.address} maxLength={255} />}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
