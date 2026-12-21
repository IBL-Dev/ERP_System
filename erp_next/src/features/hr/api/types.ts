/** What the backend sends. Mappers turn these into the screen types in common/type/hr.type.ts. */

export type ApiPerson = { id: number; email: string; firstName: string | null; lastName: string | null };

export type ApiDepartment = { id: number; name: string; code: string | null; description: string | null; managerId: number | null };

export type ApiPosition = {
  id: number;
  name: string;
  departmentId: number;
  description: string | null;
  payGrade: "manager" | "executive" | "staff";
};

export type ApiShift = {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  description: string | null;
  graceMinutes: number;
};

export type ApiEmployee = {
  id: number;
  email: string;
  isActive: boolean;
  role: { id: number; name: string };
  firstName: string;
  lastName: string;
  phone: string | null;
  hireDate: string | null;
  status: "ACTIVE" | "ON_LEAVE" | "TERMINATED";
  emergencyContact: string | null;
  department: { id: number; name: string } | null;
  position: { id: number; name: string } | null;
  address: string | null;
  dateOfBirth: string | null;
  contract: { type: "permanent" | "fixed-term" | "probation"; start: string | null; end: string | null } | null;
  /** Newest first. null when the signed-in user may not see salaries. */
  salaryHistory: { id: number; effectiveDate: string; amount: number; reason: string }[] | null;
  reportingManager: ApiPerson | null;
};

export type ApiAttendance = {
  id: number;
  employee: ApiPerson | null;
  workDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
  notes: string | null;
  shiftId: number | null;
  overtimeMinutes: number | null;
};

export type ApiOvertime = {
  id: number;
  employee: ApiPerson | null;
  workDate: string;
  hours: number;
  reason: string | null;
  rate: number | null;
  totalAmount: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  approvedBy: ApiPerson | null;
};

export type ApiLeave = {
  id: number;
  employee: ApiPerson | null;
  leaveType: "ANNUAL" | "SICK" | "CASUAL" | "UNPAID" | "OTHER";
  startDate: string;
  endDate: string;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  decidedBy: ApiPerson | null;
  createdAt: string;
};

export type ApiComment = { id: number; by: string; at: string; text: string };

export type ApiGoal = {
  id: number;
  employee: ApiPerson | null;
  title: string;
  targetDate: string | null;
  progress: number;
  tasks: { id: number; text: string; done: boolean }[];
  comments: ApiComment[];
};

export type ApiReview = {
  id: number;
  employee: ApiPerson | null;
  reviewer: ApiPerson | null;
  cycle: string | null;
  stage: "self-review" | "manager-review" | "completed";
  score: number | null;
  reviewDate: string | null;
  approvedBy: ApiPerson | null;
  commentThread: ApiComment[];
  periodStart: string | null;
  periodEnd: string | null;
};

export type ApiTrainingStatus = "ENROLLED" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type ApiTrainingRecord = {
  id: number;
  trainingId: number;
  employee: ApiPerson | null;
  name: string;
  description: string | null;
  trainer: string | null;
  startDate: string;
  endDate: string;
  status: ApiTrainingStatus;
  completedOn: string | null;
};

export type ApiPayrollRun = {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: "DRAFT" | "FINALIZED" | "PAID";
  totalPayout: number | null;
};

export type ApiRole = { id: number; name: string };
