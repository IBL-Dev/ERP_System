import type { Role } from "../type";
import { ROUTES } from "./routes.const";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  Hr_manager: "HR Manager",
  Hr_executive: "HR Executive",
};

/**
 * Route prefixes only super_admin may open. Every other role may open everything else (the rule the
 * app already had for Admin; no new permissions were invented for the HR roles).
 * A prefix covers the page itself and every page below it (so "/finance" covers all Finance pages).
 * To restrict another area later, add its route here; menus, the command bar and the route guard follow.
 */
export const SUPER_ADMIN_ONLY_PREFIXES: readonly string[] = [
  ROUTES.finance.overview,
  ROUTES.hr.payroll,
  "/administration",
];

/** Route prefixes the HR roles cannot open: the backend allows only Admin and Super Admin there. */
export const NON_HR_PREFIXES: readonly string[] = [ROUTES.supplier.overview, ROUTES.sales.overview];

export const NO_ACCESS_COPY = {
  title: "No access",
  body: "Your role does not include this page. Ask a Super Admin if you need access.",
  back: "Back to Easy Access",
} as const;
