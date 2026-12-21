import type { ApiUser } from "./auth.type";

/** One admin account as GET /api/admins returns it (same shape as /api/auth/me, never the password hash). */
export type AdminAccount = ApiUser;

export type DepartmentOption = { id: number; name: string };

/** Body of POST /api/admins. There is no role and no department: the backend fixes both. */
export type CreateAdminInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  hireDate?: string;
};

/** Body of PATCH /api/admins/:id. Only the fields that changed are sent. */
export type UpdateAdminInput = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  departmentId?: number;
  hireDate?: string;
  isActive?: boolean;
};

export type CreatedRole = { id: number; name: string };

export type AdminFormErrors = Partial<Record<"email" | "password" | "firstName" | "lastName" | "phone" | "hireDate", string>>;
