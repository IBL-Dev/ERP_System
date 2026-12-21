"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { AdminAccount, AdminFormErrors, DepartmentOption, UpdateAdminInput } from "@/common/type";
import { ADMIN_MESSAGES } from "@/common/const";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { adminErrorMessage, listDepartments, updateAdmin } from "../adminApi";
import { validateProfileFields } from "../validation";

export const EDIT_ADMIN_FORM_ID = "edit-admin-form";

type Props = {
  admin: AdminAccount;
  onSaved: (admin: AdminAccount) => void;
  onBusyChange: (busy: boolean) => void;
};

type Departments = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; list: DepartmentOption[] };

/**
 * Profile update for one admin. Email, password and role are not here (the backend rejects them too).
 * Only fields that changed are sent.
 */
export function EditAdminForm({ admin, onSaved, onBusyChange }: Props) {
  const [firstName, setFirstName] = useState(admin.firstName ?? "");
  const [lastName, setLastName] = useState(admin.lastName ?? "");
  const [phone, setPhone] = useState(admin.phone ?? "");
  const [hireDate, setHireDate] = useState(admin.hireDate ?? "");
  const [departmentId, setDepartmentId] = useState(admin.department ? String(admin.department.id) : "");
  const [isActive, setIsActive] = useState(admin.isActive);
  const [errors, setErrors] = useState<AdminFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState<Departments>({ status: "loading" });

  useEffect(() => {
    let active = true;
    listDepartments()
      .then((list) => active && setDepartments({ status: "ready", list }))
      .catch((error: unknown) => active && setDepartments({ status: "error", message: adminErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setApiError(null);

    const found = validateProfileFields({ firstName, lastName, phone, hireDate });
    // The API cannot clear these two values, so an emptied field is reported instead of silently ignored.
    if (admin.phone && !phone.trim() && !found.phone) found.phone = "The phone number cannot be removed here.";
    if (admin.hireDate && !hireDate && !found.hireDate) found.hireDate = "The hire date cannot be removed here.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const changes: UpdateAdminInput = {};
    if (firstName.trim() !== (admin.firstName ?? "")) changes.firstName = firstName.trim();
    if (lastName.trim() !== (admin.lastName ?? "")) changes.lastName = lastName.trim();
    if (phone.trim() && phone.trim() !== (admin.phone ?? "")) changes.phone = phone.trim();
    if (hireDate && hireDate !== (admin.hireDate ?? "")) changes.hireDate = hireDate;
    if (departmentId && Number(departmentId) !== admin.department?.id) changes.departmentId = Number(departmentId);
    if (isActive !== admin.isActive) changes.isActive = isActive;

    if (Object.keys(changes).length === 0) {
      setApiError(ADMIN_MESSAGES.nothingChanged);
      return;
    }

    setSaving(true);
    onBusyChange(true);
    try {
      onSaved(await updateAdmin(admin.id, changes));
    } catch (error) {
      setApiError(adminErrorMessage(error));
      setSaving(false);
      onBusyChange(false);
    }
  };

  const departmentOptions =
    departments.status === "ready"
      ? [
          ...(departmentId ? [] : [{ value: "", label: "No department" }]),
          ...departments.list.map((d) => ({ value: String(d.id), label: d.name })),
        ]
      : [{ value: departmentId, label: admin.department?.name ?? "Loading…" }];

  return (
    <form id={EDIT_ADMIN_FORM_ID} onSubmit={submit} noValidate className="grid gap-4">
      <p className="text-sm text-ink-muted">
        {admin.email} · Admin ID {admin.id}. The email, password and role cannot be changed here.
      </p>
      {apiError && (
        <p role="alert" className="border-l-4 border-danger bg-hover px-3 py-2 text-sm">
          {apiError}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="edit-first" error={errors.firstName}>
          <Input id="edit-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} invalid={Boolean(errors.firstName)} />
        </Field>
        <Field label="Last name" htmlFor="edit-last" error={errors.lastName}>
          <Input id="edit-last" value={lastName} onChange={(e) => setLastName(e.target.value)} invalid={Boolean(errors.lastName)} />
        </Field>
        <Field label="Phone" htmlFor="edit-phone" error={errors.phone}>
          <Input id="edit-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="Hire date" htmlFor="edit-hire" error={errors.hireDate}>
          <Input id="edit-hire" type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} invalid={Boolean(errors.hireDate)} />
        </Field>
        <Field
          label="Department"
          htmlFor="edit-department"
          error={departments.status === "error" ? departments.message : null}
          hint={departments.status === "loading" ? "Loading departments…" : undefined}
        >
          <Select id="edit-department" value={departmentId} options={departmentOptions} onChange={setDepartmentId} disabled={departments.status !== "ready"} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        Account is active (an inactive admin cannot log on)
      </label>
    </form>
  );
}

export function EditAdminFooter({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <>
      <Button variant="secondary" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button type="submit" form={EDIT_ADMIN_FORM_ID} disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </>
  );
}
