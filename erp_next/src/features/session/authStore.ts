import type { AuthState } from "@/common/type";

/**
 * The signed-in user, kept in memory only. Nothing is written to localStorage or sessionStorage:
 * the browser keeps the session cookie, and a page refresh asks the backend (GET /api/auth/me) who is logged in.
 */
const LOADING: AuthState = { status: "loading" };
const listeners = new Set<() => void>();
let state: AuthState = LOADING;

export const getAuthState = (): AuthState => state;

// On the server and during hydration nothing is known yet.
export const getServerAuthState = (): AuthState => LOADING;

export function setAuthState(next: AuthState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
