import type { Session } from "./session.type";

export type LoginVariant = "user" | "admin";

export type LoginValues = {
  email: string;
  password: string;
};

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;

export type LoginCopy = { title: string; hint: string; submit: string; submitting: string };

/** The user object returned by POST /api/auth/login and GET /api/auth/me (never contains the password hash). */
export type ApiUser = {
  id: number;
  email: string;
  isActive: boolean;
  role: { id: number; name: string };
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  department: { id: number; name: string } | null;
  hireDate: string | null;
};

export type AuthState =
  | { status: "loading" }
  | { status: "authenticated"; session: Session }
  | { status: "unauthenticated" };
