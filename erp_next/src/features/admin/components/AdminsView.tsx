"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ADMIN_COPY, ADMIN_MESSAGES } from "@/common/const";
import type { AdminAccount, Column } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/date";
import { adminErrorMessage, listAdmins } from "../adminApi";
import { CreateAdminFooter, CreateAdminForm } from "./CreateAdminForm";
import { EditAdminFooter, EditAdminForm } from "./EditAdminForm";

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; admins: AdminAccount[] };

/** Super Admin screen: the list of admin accounts, with create and update dialogs. */
export function AdminsView() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminAccount | null>(null);
  const [busy, setBusy] = useState(false);

  // Loads on the first render and again whenever reloadKey changes (after a create or an update).
  useEffect(() => {
    let active = true;
    listAdmins()
      .then((admins) => active && setLoad({ status: "ready", admins }))
      .catch((error: unknown) => active && setLoad({ status: "error", message: adminErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  const closeDialogs = () => {
    setCreating(false);
    setEditing(null);
    setBusy(false);
  };

  const rows = useMemo(() => {
    if (load.status !== "ready") return [];
    const q = query.trim().toLowerCase();
    return load.admins.filter(
      (a) =>
        !q ||
        [String(a.id), a.email, a.firstName ?? "", a.lastName ?? "", a.phone ?? "", a.department?.name ?? ""].some((v) => v.toLowerCase().includes(q)),
    );
  }, [load, query]);

  const columns: Column<AdminAccount>[] = [
    { key: "id", header: "Admin ID", cell: (a) => a.id, sortValue: (a) => a.id },
    { key: "email", header: "Email", cell: (a) => a.email, sortValue: (a) => a.email },
    { key: "first", header: "First name", cell: (a) => a.firstName ?? "-", sortValue: (a) => a.firstName ?? "" },
    { key: "last", header: "Last name", cell: (a) => a.lastName ?? "-", sortValue: (a) => a.lastName ?? "" },
    { key: "phone", header: "Phone", cell: (a) => a.phone ?? "-" },
    { key: "department", header: "Department", cell: (a) => a.department?.name ?? "-", sortValue: (a) => a.department?.name ?? "" },
    { key: "hire", header: "Hire date", cell: (a) => (a.hireDate ? formatDate(a.hireDate) : "-"), sortValue: (a) => a.hireDate ?? "" },
    {
      key: "status",
      header: "Status",
      cell: (a) => <StatusBadge tone={a.isActive ? "success" : "neutral"}>{a.isActive ? "Active" : "Inactive"}</StatusBadge>,
      sortValue: (a) => (a.isActive ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (a) => (
        <Button size="sm" variant="secondary" onClick={() => { setNotice(null); setEditing(a); }}>
          Edit
        </Button>
      ),
    },
  ];

  const empty = query.trim() ? ADMIN_COPY.emptySearch : ADMIN_COPY.empty;

  return (
    <>
      <PageHeader
        title={ADMIN_COPY.listTitle}
        code={ADMIN_COPY.listCode}
        description={ADMIN_COPY.listDescription}
        actions={<Button onClick={() => { setNotice(null); setCreating(true); }}>Create admin</Button>}
      />
      <Notice tone="success">{notice}</Notice>

      {load.status === "loading" && (
        <p role="status" className="text-sm text-ink-muted">
          Loading admin accounts…
        </p>
      )}
      {load.status === "error" && (
        <div role="alert" className="border-l-4 border-danger bg-panel px-3 py-2 text-sm">
          <p>{load.message || ADMIN_MESSAGES.loadFailed}</p>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => { setLoad({ status: "loading" }); refresh(); }}>
            Try again
          </Button>
        </div>
      )}
      {load.status === "ready" && (
        <>
          <FilterBar>
            <SearchInput id="admin-search" label="Search admin accounts" value={query} onChange={setQuery} placeholder="Search ID, email, name or phone" />
          </FilterBar>
          <DataTable caption="Admin accounts" columns={columns} rows={rows} rowKey={(a) => String(a.id)} empty={empty} paginate />
        </>
      )}

      <Modal
        open={creating}
        title="Create admin account"
        onClose={() => !busy && closeDialogs()}
        footer={<CreateAdminFooter busy={busy} onCancel={closeDialogs} />}
      >
        <CreateAdminForm
          onBusyChange={setBusy}
          onSaved={(admin) => {
            closeDialogs();
            setNotice(`Admin ${admin.email} created.`);
            refresh();
          }}
        />
      </Modal>

      <Modal
        open={editing !== null}
        title="Update admin profile"
        onClose={() => !busy && closeDialogs()}
        footer={<EditAdminFooter busy={busy} onCancel={closeDialogs} />}
      >
        {editing && (
          <EditAdminForm
            admin={editing}
            onBusyChange={setBusy}
            onSaved={(admin) => {
              closeDialogs();
              setNotice(`Admin ${admin.email} updated.`);
              refresh();
            }}
          />
        )}
      </Modal>
    </>
  );
}
