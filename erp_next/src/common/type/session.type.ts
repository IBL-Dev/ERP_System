import type { DepartmentId } from "./navigation.type";

/** The role names stored by the backend (roles.name), exactly as /api/auth/me returns them. */
export type Role = "super_admin" | "admin" | "Hr_manager" | "Hr_executive";

/**
 * The signed-in user as the UI uses it, built from GET /api/auth/me.
 * Frontend checks only hide screens; the backend guards remain the real authorization.
 */
export type Session = {
  /** The user's email: the login name shown in the top bar. */
  userId: string;
  role: Role;
  /** The backend user id. The HR screens use it to know "me" (EMP-<id>) and to stop someone approving their own request. */
  apiUserId: number;
  /** Still the mock employee id: Finance and Supplier keep their own sample data keyed by it. */
  employeeId: string;
  name: string;
  responsibility: string;
  /** The user's own department when it matches a menu department, otherwise null. */
  department: DepartmentId | null;
};
