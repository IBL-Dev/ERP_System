import { AUTH_MESSAGES } from "@/common/const";
import type { LoginErrors, LoginValues } from "@/common/type";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same limits as the backend LoginDto (email max 100, password max 72 because of bcrypt).
export function validateLogin(values: LoginValues): LoginErrors {
  const errors: LoginErrors = {};
  const email = values.email.trim();
  if (!email) errors.email = AUTH_MESSAGES.emailRequired;
  else if (!EMAIL_PATTERN.test(email) || email.length > 100) errors.email = AUTH_MESSAGES.emailInvalid;
  if (!values.password) errors.password = AUTH_MESSAGES.passwordRequired;
  else if (values.password.length > 72) errors.password = AUTH_MESSAGES.passwordTooLong;
  return errors;
}
