import { apiFetch, ApiError } from "@/lib/api";
import type { ApiUser } from "@/common/type";
import { setAuthState } from "./authStore";
import { toSession } from "./session";

/** Login worked (200) but the next request did not carry the session cookie (cookie blocked or CORS/cookie misconfigured). */
export class SessionNotStartedError extends Error {}

const fetchMe = () => apiFetch<{ user: ApiUser }>("/api/auth/me").then((body) => body.user);

/** POST /api/auth/login, then GET /api/auth/me to load the user into the auth state. Throws on failure. */
export async function signIn(email: string, password: string): Promise<void> {
  await apiFetch("/api/auth/login", { method: "POST", body: { email: email.trim(), password } });

  let user: ApiUser;
  try {
    user = await fetchMe();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw new SessionNotStartedError();
    throw error;
  }
  setAuthState({ status: "authenticated", session: toSession(user) });
}

let restoring: Promise<void> | null = null;

/** Page refresh or direct visit: asks the backend whether the session cookie is still valid. Never throws. */
export function restoreSession(): Promise<void> {
  restoring ??= fetchMe()
    .then((user) => setAuthState({ status: "authenticated", session: toSession(user) }))
    .catch(() => setAuthState({ status: "unauthenticated" })) // no session, expired, or backend unreachable
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

/** POST /api/auth/logout, then clears the auth state whatever the answer (the backend call is safe to repeat). */
export async function signOut(): Promise<void> {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch {
    // the user chose to leave: the next /api/auth/me tells the truth if the cookie is still valid
  } finally {
    setAuthState({ status: "unauthenticated" });
  }
}
