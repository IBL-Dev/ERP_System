import { ADMIN_MESSAGES } from "@/common/const";
import type { AdminAccount, CreateAdminInput, CreatedRole, DepartmentOption, UpdateAdminInput } from "@/common/type";
import { ApiError, apiFetch } from "@/lib/api";
import { setAuthState } from "@/features/session/authStore";

type Options = { method?: "GET" | "POST" | "PATCH"; body?: unknown };

/**
 * apiFetch plus the rule for an ended session: a 401 clears the signed-in user, and the SessionProvider
 * then sends the visitor to the login page. A 403 is left to the caller, which shows the message.
 */
async function call<T>(path: string, options?: Options): Promise<T> {
  try {
    return await apiFetch<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) setAuthState({ status: "unauthenticated" });
    throw error;
  }
}

export const listAdmins = () => call<{ admins: AdminAccount[] }>("/api/admins").then((body) => body.admins);

export const listDepartments = () =>
  call<{ departments: DepartmentOption[] }>("/api/departments").then((body) => body.departments);

export const createAdmin = (input: CreateAdminInput) =>
  call<{ message: string; user: AdminAccount }>("/api/admins", { method: "POST", body: input }).then((body) => body.user);

export const updateAdmin = (id: number, input: UpdateAdminInput) =>
  call<{ message: string; user: AdminAccount }>(`/api/admins/${id}`, { method: "PATCH", body: input }).then((body) => body.user);

export const createRole = (name: string) =>
  call<{ message: string; role: CreatedRole }>("/api/roles", { method: "POST", body: { name } }).then((body) => body.role);

/**
 * Message for the user. 400, 404 and 409 carry a useful sentence from the backend (duplicate email,
 * unknown department, duplicate role name, ...), so it is shown as it is.
 */
export function adminErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return ADMIN_MESSAGES.serverError;
  switch (error.status) {
    case 0:
      return ADMIN_MESSAGES.network;
    case 401:
      return ADMIN_MESSAGES.unauthenticated;
    case 403:
      return error.message && error.message !== "Forbidden" ? error.message : ADMIN_MESSAGES.forbidden;
    case 400:
    case 404:
    case 409:
      return error.message;
    case 429:
      return ADMIN_MESSAGES.tooManyRequests;
    default:
      return ADMIN_MESSAGES.serverError;
  }
}
