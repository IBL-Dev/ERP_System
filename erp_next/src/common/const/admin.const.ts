export const ADMIN_MESSAGES = {
  emailRequired: "Enter the email.",
  emailInvalid: "Enter a valid email address (max 100 characters).",
  passwordRequired: "Enter a password.",
  passwordLength: "The password must be 8 to 72 characters.",
  firstNameRequired: "Enter the first name.",
  lastNameRequired: "Enter the last name.",
  nameTooLong: "Use 100 characters or fewer.",
  phoneInvalid: "Use 7 to 20 digits, spaces or + - ( ).",
  hireDateInvalid: "Enter a valid date.",
  nothingChanged: "Nothing was changed.",
  roleNameRequired: "Enter the role name.",
  roleNameInvalid: "Use 2 to 50 letters, digits or underscores, starting with a letter.",
  unauthenticated: "Your session has ended. Please log on again.",
  forbidden: "You do not have permission to do this.",
  network: "The server could not be reached. Check your connection and try again.",
  serverError: "Something went wrong on the server. Please try again later.",
  tooManyRequests: "Too many requests. Please wait a minute and try again.",
  loadFailed: "The admin accounts could not be loaded.",
} as const;

export const ADMIN_COPY = {
  listTitle: "Admin accounts",
  listCode: "ADM01",
  listDescription: "Create admin accounts and update their profile details. Super Admin only.",
  empty: "There are no admin accounts yet.",
  emptySearch: "No admin accounts match your search.",
  roleTitle: "Create role",
  roleCode: "ADM02",
  roleDescription:
    "Add a new role name. A new role gets no access by itself; each screen and API lists the roles it allows. Super Admin only.",
} as const;
