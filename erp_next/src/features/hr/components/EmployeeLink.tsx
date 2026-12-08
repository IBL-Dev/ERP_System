"use client";

import Link from "next/link";
import { ROUTES } from "@/common/const";
import { useHr } from "../HrProvider";
import { fullName, positionName } from "../utils";

/** Employee name that links to the employee record. */
export function EmployeeLink({ id, showTitle = false }: { id: string; showTitle?: boolean }) {
  const { employeesById, positions } = useHr();
  const employee = employeesById[id];
  if (!employee) return <span className="text-ink-muted">{id}</span>;
  return (
    <div>
      <Link
        href={ROUTES.hr.employee(employee.id)}
        className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {fullName(employee)}
      </Link>
      {showTitle && <p className="text-xs text-ink-muted">{positionName(positions, employee.positionId)}</p>}
    </div>
  );
}
