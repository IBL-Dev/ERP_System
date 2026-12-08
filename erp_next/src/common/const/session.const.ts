import type { DepartmentId, Role } from "../type";

export const ROLES: readonly Role[] = ["super_admin", "admin", "Hr_manager", "Hr_executive"];

export const DEPARTMENT_IDS: readonly DepartmentId[] = ["inventory", "finance", "hr", "supplier", "sales"];

/**
 * The department screens still run on mock data and need an HR employee record for the signed-in user
 * (approvals, "requested by"). Until the HR API exists, the real user is tied to the same mock employees
 * as before: the Super Admin record for super_admin, the HR Manager record for everyone else.
 * TODO: remove when employees come from the backend.
 */
export const MOCK_EMPLOYEE_ID: Record<Role, string> = {
  super_admin: "EMP-1001",
  admin: "EMP-1003",
  Hr_manager: "EMP-1003",
  Hr_executive: "EMP-1003",
};
