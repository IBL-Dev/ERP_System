"use client";

import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useHr } from "../HrProvider";
import { fullName } from "../utils";

type Props = {
  /** Prefix for the two input ids. */
  idPrefix: string;
  value: string;
  onChange: (value: string) => void;
  /** Error from the parent form, shown under the ID box. */
  error?: string | null;
};

/**
 * The person types an employee ID; the matching employee's name appears beside it.
 * Shows a friendly message while the ID does not match anyone.
 */
export function EmployeeIdLookup({ idPrefix, value, onChange, error }: Props) {
  const { employeesById } = useHr();
  const id = value.trim().toUpperCase();
  const match = id ? employeesById[id] : undefined;
  const lookupError = id && !match ? "No employee has this ID." : null;

  return (
    <>
      <Field label="Employee ID" htmlFor={`${idPrefix}-id`} error={error ?? lookupError} hint="For example EMP-1007.">
        <Input
          id={`${idPrefix}-id`}
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          invalid={Boolean(error ?? lookupError)}
          autoComplete="off"
        />
      </Field>
      <Field label="Employee" htmlFor={`${idPrefix}-name`}>
        <Input id={`${idPrefix}-name`} value={match ? fullName(match) : ""} readOnly placeholder="Shown after a valid ID" className="bg-hover" />
      </Field>
    </>
  );
}
