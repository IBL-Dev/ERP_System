import type { DepartmentId } from "./navigation.type";

export type Department = DepartmentId | "executive";

/** A department as HR manages it. `id` is the department ID shown on screen (DEP-001). */
export type DepartmentRecord = {
  id: string;
  name: string;
  code: string;
  /** Employee who manages the department. */
  managerId: string | null;
  description: string;
};

/** Seniority band of a job position (not a system access role). */
export type PayGrade = "manager" | "executive" | "staff";

export type JobPosition = {
  id: string;
  /** The position name, e.g. "Stock Controller". */
  name: string;
  departmentId: string;
  description: string;
  payGrade: PayGrade;
};

export type EmployeeStatus = "active" | "on-leave" | "terminated";

/** A work shift. Staff arriving more than `graceMinutes` after `start` are late. */
export type ShiftRecord = {
  id: string;
  name: string;
  start: string; // HH:MM
  end: string; // HH:MM
  graceMinutes: number;
};

export type SalaryRecord = { effective: string; amount: number; reason: string };

export type Contract = {
  type: "permanent" | "fixed-term" | "probation";
  start: string;
  end: string | null;
};

export type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  /** Job position (see JobPosition). */
  positionId: string;
  /** Department ID (see DepartmentRecord). */
  department: string;
  status: EmployeeStatus;
  managerId: string | null;
  email: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  emergencyContact: string;
  hireDate: string;
  contract: Contract;
  /** Monthly basic salary, newest record first. */
  salaryHistory: SalaryRecord[];
};

export type AttendanceRecord = {
  id: string;
  employeeId: string;
  date: string;
  /** Shift ID (see ShiftRecord). */
  shift: string;
  clockIn: string | null; // HH:MM
  clockOut: string | null; // HH:MM
  absent?: boolean;
  note?: string;
  /** Overtime entered by hand, in minutes. When absent, overtime is worked out from the times. */
  overtimeMinutes?: number;
};

export type AttendanceStatus = "on-time" | "late" | "open" | "absent";

export type OvertimeStatus = "pending" | "approved" | "rejected";

export type OvertimeRecord = {
  id: string;
  employeeId: string;
  date: string;
  /** Overtime hours worked. */
  hours: number;
  /** Amount paid for each overtime hour. */
  rate: number;
  /** hours x rate, stored when the record is saved. */
  totalAmount: number;
  reason: string;
  status: OvertimeStatus;
  approvedBy: string | null;
};

export type LeaveType = "annual" | "sick" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected";

export type LeaveRequest = {
  id: string;
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  decidedBy: string | null;
  requestedOn: string;
};

export type Holiday = { date: string; name: string };

/** A comment on a goal or a review. */
export type HrComment = { id: string; by: string; at: string; text: string };

/** One point on a goal's to-do list. */
export type GoalTask = { id: string; text: string; done: boolean };

export type Goal = {
  id: string;
  employeeId: string;
  title: string;
  due: string;
  /** 0-100. Worked out from the to-do list when the goal has one; otherwise set by hand. */
  progress: number;
  tasks: GoalTask[];
  comments: HrComment[];
};

export type GoalStatus = "done" | "overdue" | "in-progress";

export type ReviewStage = "self-review" | "manager-review" | "completed";

export type Review = {
  id: string;
  employeeId: string;
  reviewerId: string;
  /** Review period, e.g. "H2 2026". */
  cycle: string;
  stage: ReviewStage;
  /** Score from 0 to 100. */
  score: number | null;
  reviewDate: string | null;
  approvedBy: string | null;
  comments: HrComment[];
};

export type Training = {
  id: string;
  employeeId: string;
  /** Training name. */
  name: string;
  description: string;
  /** Free text: a manager, an executive or an outside trainer. */
  trainer: string;
  startDate: string;
  endDate: string;
  /** Stored status. "Overdue" is shown automatically when the end date has passed (see trainingStatus). */
  status: TrainingStored;
  completedOn: string | null;
};

export type TrainingStored = "scheduled" | "in-progress" | "completed" | "cancelled";
export type TrainingStatus = TrainingStored | "overdue";

export type PayrollStatus = "draft" | "finalized" | "paid";

export type PayrollRun = {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: PayrollStatus;
  /** Fixed when the run is finalized. While it is a draft the total is worked out live. */
  totalPayout: number | null;
};

export type Payslip = {
  employeeId: string;
  basic: number;
  allowance: number;
  overtimeHours: number;
  overtimePay: number;
  gross: number;
  unpaidLeaveDays: number;
  unpaidLeave: number;
  pension: number;
  taxable: number;
  tax: number;
  totalDeductions: number;
  net: number;
};

export type HrState = {
  departments: DepartmentRecord[];
  positions: JobPosition[];
  shifts: ShiftRecord[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  overtime: OvertimeRecord[];
  leave: LeaveRequest[];
  goals: Goal[];
  reviews: Review[];
  training: Training[];
  payrollRuns: PayrollRun[];
};

// ---- screen filters ----
export type DepartmentFilter = string;  // a department ID, or "all"
export type LeaveFilter = "all" | "needs-me" | "mine";
export type TrainingFilter = TrainingStatus | "all";

// ---- provider API ----
export type NewEmployee = {
  firstName: string;
  lastName: string;
  positionId: string;
  department: string;
  status: EmployeeStatus;
  /** Who the employee reports to. */
  managerId: string;
  hireDate: string;
  salary: number;
  email: string;
  phone: string;
  emergencyContact: string;
};

/** Fields that can be changed on an existing employee record. */
export type EmployeePatch = Partial<
  Pick<
    Employee,
    "firstName" | "lastName" | "email" | "phone" | "address" | "dateOfBirth" | "emergencyContact" | "positionId" | "department" | "status" | "managerId" | "contract"
  >
>;

/** One attendance record, entered or corrected by hand. */
export type AttendanceInput = {
  employeeId: string;
  date: string;
  shift: string;
  absent: boolean;
  clockIn: string | null;
  clockOut: string | null;
  /** Minutes; null means work it out from the times. */
  overtimeMinutes: number | null;
  note: string;
};

export type NewGoal = { employeeId: string; title: string; due: string; tasks: string[] };

export type NewTraining = Pick<Training, "employeeId" | "name" | "description" | "trainer" | "startDate" | "endDate" | "status">;

export type TrainingPatch = Partial<Pick<Training, "name" | "description" | "trainer" | "startDate" | "endDate" | "status" | "completedOn">>;

export type NewLeave = {
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
  status: LeaveStatus;
  /** Required when the status is approved or rejected. */
  approvedBy: string | null;
};

export type NewDepartment = Omit<DepartmentRecord, "id">;
export type NewPosition = Omit<JobPosition, "id">;
export type NewShift = Omit<ShiftRecord, "id">;
export type NewOvertime = Omit<OvertimeRecord, "id" | "totalAmount">;

export type NewReview = {
  employeeId: string;
  period: string;
  score: number;
  comment: string;
  reviewDate: string;
  approvedBy: string;
};

export type NewPayrollRun = { periodStart: string; periodEnd: string };

export type HrAction =
  | { type: "addEmployee"; employee: Employee }
  | { type: "updateEmployee"; id: string; patch: EmployeePatch }
  | { type: "saveAttendance"; record: AttendanceRecord }
  | { type: "recordSalaryChange"; employeeId: string; effective: string; amount: number; reason: string }
  | { type: "addDepartment"; department: DepartmentRecord }
  | { type: "addPosition"; position: JobPosition }
  | { type: "addShift"; shift: ShiftRecord }
  | { type: "saveOvertime"; record: OvertimeRecord }
  | { type: "addReview"; review: Review }
  | { type: "requestLeave"; request: LeaveRequest }
  | { type: "decideLeave"; id: string; decision: "approved" | "rejected"; byId: string }
  | { type: "addGoal"; goal: Goal }
  | { type: "setGoalProgress"; id: string; progress: number }
  | { type: "toggleGoalTask"; goalId: string; taskId: string }
  | { type: "addGoalTask"; goalId: string; task: GoalTask }
  | { type: "removeGoalTask"; goalId: string; taskId: string }
  | { type: "addGoalComment"; goalId: string; comment: HrComment }
  | { type: "addReviewComment"; reviewId: string; comment: HrComment }
  | { type: "addTraining"; training: Training }
  | { type: "updateTraining"; id: string; patch: TrainingPatch }
  | { type: "advanceReview"; id: string; score?: number; reviewDate?: string; approvedBy?: string }
  | { type: "completeTraining"; id: string; date: string }
  | { type: "addPayrollRun"; run: PayrollRun }
  | { type: "setPayrollStatus"; id: string; status: PayrollStatus; totalPayout: number | null };

export type HrContextValue = HrState & {
  employeesById: Record<string, Employee>;
  /** The signed-in user's employee record id. */
  meId: string;
  addEmployee: (input: NewEmployee) => string;
  /** Returns an error message, or null when the change was saved. */
  updateEmployee: (id: string, patch: EmployeePatch) => string | null;
  /** Adds or corrects one employee's record for one day. Returns an error message, or null. */
  saveAttendance: (input: AttendanceInput) => string | null;
  recordSalaryChange: (employeeId: string, amount: number, effective: string, reason: string) => void;
  /** Each returns an error message, or null when saved. */
  addDepartment: (input: NewDepartment) => string | null;
  addPosition: (input: NewPosition) => string | null;
  addShift: (input: NewShift) => string | null;
  saveOvertime: (input: NewOvertime) => string | null;
  addReview: (input: NewReview) => string | null;
  /** Records the signed-in approver's decision on a pending overtime record. */
  decideOvertime: (id: string, decision: "approved" | "rejected") => void;
  /** Next generated IDs, shown read-only on the forms. */
  nextEmployeeId: string;
  nextDepartmentId: string;
  nextShiftId: string;
  requestLeave: (input: NewLeave) => string | null;
  decideLeave: (id: string, decision: "approved" | "rejected") => void;
  addGoal: (input: NewGoal) => void;
  /** Only used for goals without a to-do list. */
  setGoalProgress: (id: string, progress: number) => void;
  toggleGoalTask: (goalId: string, taskId: string) => void;
  addGoalTask: (goalId: string, text: string) => void;
  removeGoalTask: (goalId: string, taskId: string) => void;
  addGoalComment: (goalId: string, text: string) => void;
  advanceReview: (id: string, score?: number) => void;
  addReviewComment: (reviewId: string, text: string) => void;
  completeTraining: (id: string) => void;
  addTraining: (input: NewTraining) => string | null;
  updateTraining: (id: string, patch: TrainingPatch) => string | null;
  addPayrollRun: (input: NewPayrollRun) => string | null;
  /** Finalizing fixes the total payout; marking paid follows finalizing. */
  setPayrollStatus: (id: string, status: PayrollStatus, totalPayout: number | null) => void;
};
