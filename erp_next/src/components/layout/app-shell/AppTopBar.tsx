"use client";

import { useState } from "react";
import { SystemMenu } from "@/components/layout/top-bar/SystemMenu";
import { useSession } from "@/features/session/SessionProvider";
import { signOut } from "@/features/session/authApi";

export function AppTopBar() {
  const session = useSession();
  const [loggingOff, setLoggingOff] = useState(false);

  // signOut() clears the auth state; SessionProvider then sends the user to the login page.
  const logOff = () => {
    setLoggingOff(true);
    void signOut();
  };

  return (
    <header className="border-b border-line bg-shell text-shell-fg">
      <div className="flex h-9 items-center gap-1 px-2">
        <SystemMenu />
        <div className="ml-auto flex items-center gap-1 text-sm">
          <span className="hidden px-2 sm:inline">
            {session.userId} · {session.responsibility}
          </span>
          <button
            type="button"
            onClick={logOff}
            disabled={loggingOff}
            className="flex h-7 items-center rounded px-3 hover:bg-shell-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent disabled:opacity-60"
          >
            Log off
          </button>
        </div>
      </div>
    </header>
  );
}
