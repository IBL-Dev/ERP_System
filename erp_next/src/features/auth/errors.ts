import { AUTH_MESSAGES } from "@/common/const";
import { ApiError } from "@/lib/api";
import { SessionNotStartedError } from "@/features/session/authApi";

/** Turns anything thrown during log on into a short message for the login form. */
export function loginErrorMessage(error: unknown): string {
  if (error instanceof SessionNotStartedError) return AUTH_MESSAGES.sessionNotSaved;
  if (!(error instanceof ApiError)) return AUTH_MESSAGES.serverError;
  switch (error.status) {
    case 0:
      return AUTH_MESSAGES.network;
    case 400:
      return AUTH_MESSAGES.invalidInput;
    case 401:
      return AUTH_MESSAGES.invalidCredentials;
    case 403:
      return AUTH_MESSAGES.inactive;
    case 429:
      return AUTH_MESSAGES.tooManyAttempts;
    default:
      return AUTH_MESSAGES.serverError;
  }
}
