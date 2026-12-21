import type {
  AttendanceStatus,
  Contract,
  Department,
  DepartmentFilter,
  EmployeeStatus,
  GoalStatus,
  Holiday,
  LeaveFilter,
  LeaveStatus,
  LeaveType,
  OvertimeStatus,
  PayGrade,
  PayrollStatus,
  ReviewStage,
  SelectOption,
  ToneMeta,
  TrainingFilter,
  TrainingStatus,
  TrainingStored,
} from "../type";

/** The managing director: approves leave for department heads. */
export const EXECUTIVE_ID = "EMP-1001";

/**
 * The Head of HR (the HR Manager). The only person named as "Approved by" on leave, overtime and
 * performance reviews. This is a data value, not a system access role: access roles are not decided yet.
 */
export const HEAD_OF_HR_ID = "EMP-1003";

export const DEPARTMENT_LABEL: Record<Department, string> = {
  executive: "Executive",
  inventory: "Inventory",
  finance: "Finance",
  hr: "HR",
  supplier: "Supplier",
  sales: "Sales",
};

/** Responsible department head: the person who approves leave for that department. */
export const DEPARTMENT_HEAD: Record<Department, string> = {
  executive: EXECUTIVE_ID,
  finance: "EMP-1002",
  hr: HEAD_OF_HR_ID,
  inventory: "EMP-1004",
  supplier: "EMP-1005",
  sales: "EMP-1006",
};

/** Names for the employee ids used across departments (same people as the HR mock data). */
export const STAFF_NAMES: Record<string, string> = {
  "EMP-1001": "Marcus Hale",
  "EMP-1002": "Priya Nair",
  "EMP-1003": "Daniel Okafor",
  "EMP-1004": "Sofia Lindqvist",
  "EMP-1005": "Hiroshi Tanaka",
  "EMP-1006": "Elena Petrova",
  "EMP-1007": "Tomas Alvarez",
  "EMP-1008": "Aisha Rahman",
  "EMP-1009": "Liam O'Connor",
  "EMP-1010": "Chen Wei",
  "EMP-1011": "Grace Mwangi",
  "EMP-1012": "Noah Fischer",
  "EMP-1013": "Zara Ahmed",
  "EMP-1014": "Mateo Silva",
};

export const CONTRACT_LABEL = {
  permanent: "Permanent",
  "fixed-term": "Fixed term",
  probation: "Probation",
} as const;

// ---------- time and attendance ----------
export const BREAK_MINUTES = 60;
export const STANDARD_PAID_MINUTES = 8 * 60;

export const ATTENDANCE_META: Record<AttendanceStatus, ToneMeta> = {
  "on-time": { label: "On time", tone: "success" },
  late: { label: "Late", tone: "warning" },
  open: { label: "Clocked in", tone: "info" },
  absent: { label: "Absent", tone: "danger" },
};

/** Rows per page on tables that paginate. 0 stands for "All". */
export const PAGE_SIZE_OPTIONS: readonly SelectOption[] = [
  { value: "10", label: "10" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "0", label: "All" },
];
export const DEFAULT_PAGE_SIZE = 10;

export const ATTENDANCE_STATUS_FILTERS: readonly SelectOption<AttendanceStatus | "all">[] = [
  { value: "all", label: "All statuses" },
  { value: "on-time", label: ATTENDANCE_META["on-time"].label },
  { value: "late", label: ATTENDANCE_META.late.label },
  { value: "open", label: ATTENDANCE_META.open.label },
  { value: "absent", label: ATTENDANCE_META.absent.label },
];

// ---------- leave ----------
export const LEAVE_LABEL: Record<LeaveType, string> = {
  annual: "Annual leave",
  sick: "Sick leave",
  unpaid: "Unpaid leave",
};

export const LEAVE_TYPE_OPTIONS: readonly SelectOption<LeaveType>[] = (Object.keys(LEAVE_LABEL) as LeaveType[]).map(
  (value) => ({ value, label: LEAVE_LABEL[value] }),
);

/** Days per year. null = no limit. */
export const ENTITLEMENT: Record<LeaveType, number | null> = { annual: 14, sick: 7, unpaid: null };

/** Sample company holiday calendar. TODO: manage this list from an admin screen. */
export const HOLIDAYS: readonly Holiday[] = [
  { date: "2026-11-27", name: "Company foundation day" },
  { date: "2026-12-25", name: "Christmas Day" },
  { date: "2027-01-01", name: "New Year's Day" },
];

export const LEAVE_STATUS_META: Record<LeaveStatus, ToneMeta> = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

export const LEAVE_FILTERS: readonly SelectOption<LeaveFilter>[] = [
  { value: "all", label: "All requests" },
  { value: "needs-me", label: "Waiting for my decision" },
  { value: "mine", label: "My requests" },
];

// ---------- talent ----------
export const GOAL_META: Record<GoalStatus, ToneMeta> = {
  done: { label: "Achieved", tone: "success" },
  overdue: { label: "Overdue", tone: "danger" },
  "in-progress": { label: "In progress", tone: "info" },
};

export const REVIEW_STAGES: readonly ReviewStage[] = ["self-review", "manager-review", "completed"];

export const REVIEW_META: Record<ReviewStage, ToneMeta> = {
  "self-review": { label: "Waiting for self-review", tone: "warning" },
  "manager-review": { label: "Waiting for manager", tone: "info" },
  completed: { label: "Completed", tone: "success" },
};

export const TRAINING_META: Record<TrainingStatus, ToneMeta> = {
  completed: { label: "Completed", tone: "success" },
  overdue: { label: "Overdue", tone: "danger" },
  scheduled: { label: "Scheduled", tone: "info" },
  "in-progress": { label: "In progress", tone: "info" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const TRAINING_FILTERS: readonly SelectOption<TrainingFilter>[] = [
  { value: "all", label: "All trainings" },
  { value: "scheduled", label: "Scheduled" },
  { value: "in-progress", label: "In progress" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

/** Statuses a person can pick. "Overdue" is worked out from the end date. */
export const TRAINING_STATUS_OPTIONS: readonly SelectOption<TrainingStored>[] = [
  { value: "scheduled", label: "Scheduled" },
  { value: "in-progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

/** Performance scores run from 0 to 100. */
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;

// ---------- employees, positions, overtime, payroll ----------
export const PAY_GRADE_LABEL: Record<PayGrade, string> = { manager: "Manager", executive: "Executive", staff: "Staff" };
export const PAY_GRADE_OPTIONS: readonly SelectOption<PayGrade>[] = (Object.keys(PAY_GRADE_LABEL) as PayGrade[]).map(
  (value) => ({ value, label: PAY_GRADE_LABEL[value] }),
);

export const EMPLOYEE_STATUS_META: Record<EmployeeStatus, ToneMeta> = {
  active: { label: "Active", tone: "success" },
  "on-leave": { label: "On leave", tone: "warning" },
  terminated: { label: "Terminated", tone: "danger" },
};
export const EMPLOYEE_STATUS_OPTIONS: readonly SelectOption<EmployeeStatus>[] = (
  Object.keys(EMPLOYEE_STATUS_META) as EmployeeStatus[]
).map((value) => ({ value, label: EMPLOYEE_STATUS_META[value].label }));

export const OVERTIME_STATUS_META: Record<OvertimeStatus, ToneMeta> = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};
export const OVERTIME_STATUS_OPTIONS: readonly SelectOption<OvertimeStatus>[] = (
  Object.keys(OVERTIME_STATUS_META) as OvertimeStatus[]
).map((value) => ({ value, label: OVERTIME_STATUS_META[value].label }));

export const LEAVE_STATUS_OPTIONS: readonly SelectOption<LeaveStatus>[] = (
  Object.keys(LEAVE_STATUS_META) as LeaveStatus[]
).map((value) => ({ value, label: LEAVE_STATUS_META[value].label }));

export const PAYROLL_STATUS_META: Record<PayrollStatus, ToneMeta> = {
  draft: { label: "Draft", tone: "warning" },
  finalized: { label: "Finalized", tone: "info" },
  paid: { label: "Paid", tone: "success" },
};

/** The "all departments" choice on department filters. */
export const ALL_DEPARTMENTS: DepartmentFilter = "all";

// ---------- editing forms ----------
export const ATTENDANCE_ENTRY_OPTIONS: readonly SelectOption[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
];

export const CONTRACT_TYPE_OPTIONS: readonly SelectOption<Contract["type"]>[] = (
  Object.keys(CONTRACT_LABEL) as Contract["type"][]
).map((value) => ({ value, label: CONTRACT_LABEL[value] }));

/** Texts for problems that come from the server rather than from a form check. */
export const HR_MESSAGES = {
  network: "The server could not be reached. Check your connection and try again.",
  unauthenticated: "Your session has ended. Sign in again.",
  forbidden: "You do not have permission to do this.",
  tooManyRequests: "Too many requests. Wait a moment and try again.",
  serverError: "Something went wrong on the server. Try again.",
  notReady: "HR data is still loading.",
} as const;
