import type { LoginCopy, LoginVariant } from "../type";

export const LOGIN_COPY: Record<LoginVariant, LoginCopy> = {
  user: {
    title: "Log on",
    hint: "Enter your email and password.",
    submit: "Log on",
    submitting: "Logging on…",
  },
  admin: {
    title: "Administrator log on",
    hint: "Enter your administrator email and password.",
    submit: "Log on as admin",
    submitting: "Logging on…",
  },
};

export const AUTH_MESSAGES = {
  emailRequired: "Enter your email.",
  emailInvalid: "Enter a valid email address.",
  passwordRequired: "Enter your password.",
  passwordTooLong: "The password must be 72 characters or fewer.",
  invalidCredentials: "Invalid email or password.",
  inactive: "This account is inactive. Please contact an administrator.",
  tooManyAttempts: "Too many log on attempts. Please wait a minute and try again.",
  invalidInput: "The email or password is not in a valid format.",
  network: "The server could not be reached. Check your connection and try again.",
  sessionNotSaved: "Logged on, but the browser did not keep the session. Please contact an administrator.",
  serverError: "Something went wrong on the server. Please try again later.",
} as const;
