import { Input } from "./Input";

/** A system-generated value (an id, a number, a date). Shown like a field but cannot be edited. */
export function ReadOnlyInput({ id, value }: { id: string; value: string }) {
  return <Input id={id} readOnly aria-readonly="true" value={value} className="cursor-default bg-hover text-ink-muted" />;
}
