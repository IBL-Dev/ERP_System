"use client";

import { useState, type FormEvent } from "react";
import { ADMIN_COPY } from "@/common/const";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { adminErrorMessage, createRole } from "../adminApi";
import { validateRoleName } from "../validation";

/** Super Admin screen: add a role name. The role itself grants nothing (see the page description). */
export function RolesView() {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setNotice(null);
    setApiError(null);
    const problem = validateRoleName(name);
    setError(problem);
    if (problem) return;

    setSaving(true);
    try {
      const role = await createRole(name.trim());
      setNotice(`Role ${role.name} created.`);
      setName("");
    } catch (e) {
      setApiError(adminErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={ADMIN_COPY.roleTitle} code={ADMIN_COPY.roleCode} description={ADMIN_COPY.roleDescription} />
      <Notice tone="success">{notice}</Notice>
      <Panel className="max-w-xl">
        <form onSubmit={submit} noValidate className="grid gap-4">
          {apiError && (
            <p role="alert" className="border-l-4 border-danger bg-hover px-3 py-2 text-sm">
              {apiError}
            </p>
          )}
          <Field label="Role name" htmlFor="role-name" error={error} hint="For example Sales_Lead. The four system roles cannot be created again.">
            <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(error)} />
          </Field>
          <div>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating…" : "Create role"}
            </Button>
          </div>
        </form>
      </Panel>
    </>
  );
}
