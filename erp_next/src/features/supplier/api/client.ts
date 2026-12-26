import { setAuthState } from "@/features/session/authStore";
import { ApiError, apiFetch } from "@/lib/api";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** apiFetch plus the rule for an ended session: a 401 clears the signed-in user, which leads to the login page. */
export async function call<T>(path: string, method: Method = "GET", body?: unknown): Promise<T> {
  try {
    return await apiFetch<T>(path, { method, body });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) setAuthState({ status: "unauthenticated" });
    throw error;
  }
}

/** Reads every page of a paginated list. */
export async function fetchAll<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const body = await call<{ items: T[]; total: number }>(`${path}${path.includes("?") ? "&" : "?"}limit=100&page=${page}`);
    all.push(...body.items);
    if (!body.items.length || all.length >= body.total) return all;
  }
}

export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
