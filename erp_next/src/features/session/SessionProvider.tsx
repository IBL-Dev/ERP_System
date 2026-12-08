"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/common/const";
import type { Session } from "@/common/type";
import { restoreSession } from "./authApi";
import { getAuthState, getServerAuthState, subscribeAuth } from "./authStore";

const SessionContext = createContext<Session | null>(null);

/**
 * Holds the signed-in user for every /(app) page. On a refresh it asks the backend (GET /api/auth/me);
 * without a valid session the visitor is sent to the login page. Children only render once a user exists,
 * so useSession() never returns null.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const auth = useSyncExternalStore(subscribeAuth, getAuthState, getServerAuthState);

  useEffect(() => {
    if (getAuthState().status === "loading") void restoreSession();
  }, []);

  // Also covers log off: signOut() clears the state and this sends the user to the login page.
  useEffect(() => {
    if (auth.status === "unauthenticated") router.replace(ROUTES.login);
  }, [auth.status, router]);

  if (auth.status === "loading") {
    return (
      <p role="status" className="p-6 text-sm text-ink-muted">
        Checking your session…
      </p>
    );
  }
  if (auth.status !== "authenticated") return null;
  return <SessionContext.Provider value={auth.session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside <SessionProvider>.");
  return session;
}
