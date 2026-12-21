import { ADMIN_MESSAGES } from "@/common/const";
import type { AdminFormErrors, CreateAdminInput } from "@/common/type";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;
const ROLE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{1,49}$/;

/** True for a real calendar date written as YYYY-MM-DD. */
function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Profile fields shared by the create and the update form (same limits as the backend DTOs). */
export function validateProfileFields(values: Pick<CreateAdminInput, "firstName" | "lastName" | "phone" | "hireDate">): AdminFormErrors {
  const errors: AdminFormErrors = {};
  if (!values.firstName.trim()) errors.firstName = ADMIN_MESSAGES.firstNameRequired;
  else if (values.firstName.trim().length > 100) errors.firstName = ADMIN_MESSAGES.nameTooLong;
  if (!values.lastName.trim()) errors.lastName = ADMIN_MESSAGES.lastNameRequired;
  else if (values.lastName.trim().length > 100) errors.lastName = ADMIN_MESSAGES.nameTooLong;
  if (values.phone?.trim() && !PHONE_PATTERN.test(values.phone.trim())) errors.phone = ADMIN_MESSAGES.phoneInvalid;
  if (values.hireDate && !isRealDate(values.hireDate)) errors.hireDate = ADMIN_MESSAGES.hireDateInvalid;
  return errors;
}

export function validateCreateAdmin(values: CreateAdminInput): AdminFormErrors {
  const errors = validateProfileFields(values);
  const email = values.email.trim();
  if (!email) errors.email = ADMIN_MESSAGES.emailRequired;
  else if (!EMAIL_PATTERN.test(email) || email.length > 100) errors.email = ADMIN_MESSAGES.emailInvalid;
  if (!values.password) errors.password = ADMIN_MESSAGES.passwordRequired;
  else if (values.password.length < 8 || values.password.length > 72) errors.password = ADMIN_MESSAGES.passwordLength;
  return errors;
}

export function validateRoleName(name: string): string | null {
  const value = name.trim();
  if (!value) return ADMIN_MESSAGES.roleNameRequired;
  return ROLE_NAME_PATTERN.test(value) ? null : ADMIN_MESSAGES.roleNameInvalid;
}
