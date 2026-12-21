import { DEPARTMENT_IDS, MOCK_EMPLOYEE_ID, ROLES, ROLE_LABELS } from "@/common/const";
import type { ApiUser, DepartmentId, Role, Session } from "@/common/type";

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Builds the UI session from the user object returned by the backend. Throws for an unknown role. */
export function toSession(user: ApiUser): Session {
  const role = user.role.name;
  if (!isRole(role)) throw new Error(`Unknown role: ${role}`);

  const departmentName = user.department?.name ?? "";
  const department: DepartmentId | null =
    DEPARTMENT_IDS.find((id) => id === departmentName.trim().toLowerCase()) ?? null;

  return {
    userId: user.email,
    role,
    apiUserId: user.id,
    employeeId: MOCK_EMPLOYEE_ID[role],
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email,
    responsibility: departmentName ? `${ROLE_LABELS[role]}, ${departmentName}` : ROLE_LABELS[role],
    department,
  };
}
