"use client";

import { useState, type FormEvent } from "react";
import type { AdminAccount, AdminFormErrors, CreateAdminInput } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { adminErrorMessage, createAdmin } from "../adminApi";
import { validateCreateAdmin } from "../validation";

export const CREATE_ADMIN_FORM_ID = "create-admin-form";

type Props = {
  onSaved: (admin: AdminAccount) => void;
  onBusyChange: (busy: boolean) => void;
};

const EMPTY: CreateAdminInput = { email: "", password: "", firstName: "", lastName: "", phone: "", hireDate: "" };

/**
 * Fields for a new admin account. There is no role or department field: the backend always assigns
 * the admin role and the Administration department, so nothing here can change that.
 */
export function CreateAdminForm({ onSaved, onBusyChange }: Props) {
  const [values, setValues] = useState<CreateAdminInput>(EMPTY);
  const [errors, setErrors] = useState<AdminFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CreateAdminInput) => (event: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const found = validateCreateAdmin(values);
    setErrors(found);
    setApiError(null);
    if (Object.keys(found).length > 0) return;

    const body: CreateAdminInput = {
      email: values.email.trim(),
      password: values.password,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      ...(values.phone?.trim() ? { phone: values.phone.trim() } : {}),
      ...(values.hireDate ? { hireDate: values.hireDate } : {}),
    };

    setSaving(true);
    onBusyChange(true);
    try {
      onSaved(await createAdmin(body));
    } catch (error) {
      setApiError(adminErrorMessage(error));
      setSaving(false);
      onBusyChange(false);
    }
  };

  return (
    <form id={CREATE_ADMIN_FORM_ID} onSubmit={submit} noValidate className="grid gap-4">
      <p className="text-sm text-ink-muted">Role: Admin · Department: Administration (both are assigned automatically).</p>
      {apiError && (
        <p role="alert" className="border-l-4 border-danger bg-hover px-3 py-2 text-sm">
          {apiError}
        </p>
      )}
      <Field label="Email" htmlFor="admin-email" error={errors.email}>
        <Input id="admin-email" type="email" autoComplete="off" value={values.email} onChange={set("email")} invalid={Boolean(errors.email)} />
      </Field>
      <Field label="Password" htmlFor="admin-password" error={errors.password} hint="8 to 72 characters.">
        <Input id="admin-password" type="password" autoComplete="new-password" value={values.password} onChange={set("password")} invalid={Boolean(errors.password)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="admin-first" error={errors.firstName}>
          <Input id="admin-first" value={values.firstName} onChange={set("firstName")} invalid={Boolean(errors.firstName)} />
        </Field>
        <Field label="Last name" htmlFor="admin-last" error={errors.lastName}>
          <Input id="admin-last" value={values.lastName} onChange={set("lastName")} invalid={Boolean(errors.lastName)} />
        </Field>
        <Field label="Phone (optional)" htmlFor="admin-phone" error={errors.phone}>
          <Input id="admin-phone" type="tel" value={values.phone ?? ""} onChange={set("phone")} invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="Hire date (optional)" htmlFor="admin-hire" error={errors.hireDate}>
          <Input id="admin-hire" type="date" value={values.hireDate ?? ""} onChange={set("hireDate")} invalid={Boolean(errors.hireDate)} />
        </Field>
      </div>
    </form>
  );
}

/** Footer buttons for the create dialog (they live outside the <form>, so they point at it by id). */
export function CreateAdminFooter({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <>
      <Button variant="secondary" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button type="submit" form={CREATE_ADMIN_FORM_ID} disabled={busy}>
        {busy ? "Creating…" : "Create admin"}
      </Button>
    </>
  );
}
