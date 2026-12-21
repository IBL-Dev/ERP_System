import type {
  AttendanceRecord,
  DepartmentRecord,
  Employee,
  Goal,
  JobPosition,
  LeaveRequest,
  LeaveType,
  OvertimeRecord,
  PayrollRun,
  Review,
  ShiftRecord,
  Training,
} from "@/common/type";
import { countWorkingDays } from "../utils";
import type {
  ApiAttendance,
  ApiDepartment,
  ApiEmployee,
  ApiGoal,
  ApiLeave,
  ApiOvertime,
  ApiPayrollRun,
  ApiPerson,
  ApiPosition,
  ApiReview,
  ApiShift,
  ApiTrainingRecord,
} from "./types";
import { attId, depId, empId, goalId, leaveId, otId, posId, reviewId, runId, shiftId, trainingId } from "./ids";

const hhmm = (time: string | null) => (time ? time.slice(0, 5) : null);
const day = (timestamp: string) => timestamp.slice(0, 10);

export const personName = (p: ApiPerson | null): string =>
  p ? [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email : "Unknown";

export const toDepartment = (d: ApiDepartment): DepartmentRecord => ({
  id: depId(d.id),
  name: d.name,
  code: d.code ?? "",
  managerId: d.managerId === null ? null : empId(d.managerId),
  description: d.description ?? "",
});

export const toPosition = (p: ApiPosition): JobPosition => ({
  id: posId(p.id),
  name: p.name,
  departmentId: depId(p.departmentId),
  description: p.description ?? "",
  payGrade: p.payGrade,
});

export const toShift = (s: ApiShift): ShiftRecord => ({
  id: shiftId(s.id),
  name: s.name,
  start: hhmm(s.startTime) ?? "",
  end: hhmm(s.endTime) ?? "",
  graceMinutes: s.graceMinutes,
});

const STATUS = { ACTIVE: "active", ON_LEAVE: "on-leave", TERMINATED: "terminated" } as const;
export const STATUS_TO_API = { active: "ACTIVE", "on-leave": "ON_LEAVE", terminated: "TERMINATED" } as const;

export function toEmployee(e: ApiEmployee): Employee {
  const hireDate = e.hireDate ?? "";
  return {
    id: empId(e.id),
    firstName: e.firstName,
    lastName: e.lastName,
    positionId: e.position ? posId(e.position.id) : "",
    department: e.department ? depId(e.department.id) : "",
    status: STATUS[e.status],
    managerId: e.reportingManager ? empId(e.reportingManager.id) : null,
    email: e.email,
    phone: e.phone ?? "",
    address: e.address ?? "-",
    dateOfBirth: e.dateOfBirth ?? "-",
    emergencyContact: e.emergencyContact ?? "",
    hireDate,
    contract: e.contract
      ? { type: e.contract.type, start: e.contract.start ?? hireDate, end: e.contract.end }
      : { type: "permanent", start: hireDate, end: null },
    salaryHistory: (e.salaryHistory ?? []).map((s) => ({ effective: s.effectiveDate, amount: s.amount, reason: s.reason })),
  };
}

export function toAttendance(a: ApiAttendance): AttendanceRecord {
  const absent = a.status === "ABSENT";
  return {
    id: attId(a.id),
    employeeId: a.employee ? empId(a.employee.id) : "",
    date: a.workDate,
    shift: a.shiftId === null ? "" : shiftId(a.shiftId),
    clockIn: hhmm(a.checkIn),
    clockOut: hhmm(a.checkOut),
    ...(absent ? { absent: true } : {}),
    ...(a.notes ? { note: a.notes } : {}),
    ...(a.overtimeMinutes !== null ? { overtimeMinutes: a.overtimeMinutes } : {}),
  };
}

export const toOvertime = (o: ApiOvertime): OvertimeRecord => ({
  id: otId(o.id),
  employeeId: o.employee ? empId(o.employee.id) : "",
  date: o.workDate,
  hours: o.hours,
  rate: o.rate ?? 0,
  totalAmount: o.totalAmount ?? 0,
  reason: o.reason ?? "",
  status: o.status === "APPROVED" ? "approved" : o.status === "REJECTED" ? "rejected" : "pending",
  approvedBy: o.approvedBy ? empId(o.approvedBy.id) : null,
});

/** The screens know three leave types; the backend also has CASUAL and OTHER (never created by the screens). */
const LEAVE_TYPE: Record<ApiLeave["leaveType"], LeaveType> = {
  ANNUAL: "annual",
  CASUAL: "annual",
  SICK: "sick",
  UNPAID: "unpaid",
  OTHER: "unpaid",
};
export const LEAVE_TYPE_TO_API: Record<LeaveType, ApiLeave["leaveType"]> = { annual: "ANNUAL", sick: "SICK", unpaid: "UNPAID" };

/** A cancelled request is not shown (the screens have no cancelled state): callers filter these out first. */
export const toLeave = (l: ApiLeave): LeaveRequest => ({
  id: leaveId(l.id),
  employeeId: l.employee ? empId(l.employee.id) : "",
  type: LEAVE_TYPE[l.leaveType],
  from: l.startDate,
  to: l.endDate,
  days: countWorkingDays(l.startDate, l.endDate),
  reason: l.reason ?? "-",
  status: l.status === "APPROVED" ? "approved" : l.status === "REJECTED" ? "rejected" : "pending",
  decidedBy: l.decidedBy ? empId(l.decidedBy.id) : null,
  requestedOn: day(l.createdAt),
});

export const toGoal = (g: ApiGoal): Goal => ({
  id: goalId(g.id),
  employeeId: g.employee ? empId(g.employee.id) : "",
  title: g.title,
  due: g.targetDate ?? "",
  progress: g.progress,
  tasks: g.tasks.map((t) => ({ id: String(t.id), text: t.text, done: t.done })),
  comments: g.comments.map((c) => ({ id: String(c.id), by: c.by, at: day(c.at), text: c.text })),
});

export const toReview = (r: ApiReview): Review => ({
  id: reviewId(r.id),
  employeeId: r.employee ? empId(r.employee.id) : "",
  reviewerId: r.reviewer ? empId(r.reviewer.id) : "",
  cycle: r.cycle ?? [r.periodStart, r.periodEnd].filter(Boolean).join(" to "),
  stage: r.stage,
  score: r.score,
  reviewDate: r.reviewDate,
  approvedBy: r.approvedBy ? empId(r.approvedBy.id) : null,
  comments: r.commentThread.map((c) => ({ id: String(c.id), by: c.by, at: day(c.at), text: c.text })),
});

const TRAINING_STATUS = {
  ENROLLED: "scheduled",
  SCHEDULED: "scheduled",
  IN_PROGRESS: "in-progress",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;
export const TRAINING_STATUS_TO_API = {
  scheduled: "SCHEDULED",
  "in-progress": "IN_PROGRESS",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
} as const;

export const toTraining = (t: ApiTrainingRecord): Training => ({
  id: trainingId(t.id),
  employeeId: t.employee ? empId(t.employee.id) : "",
  name: t.name,
  description: t.description ?? "",
  trainer: t.trainer ?? "",
  startDate: t.startDate,
  endDate: t.endDate,
  status: TRAINING_STATUS[t.status],
  completedOn: t.completedOn,
});

export const toPayrollRun = (r: ApiPayrollRun): PayrollRun => ({
  id: runId(r.id),
  periodStart: r.periodStart,
  periodEnd: r.periodEnd,
  status: r.status === "FINALIZED" ? "finalized" : r.status === "PAID" ? "paid" : "draft",
  totalPayout: r.totalPayout,
});

/** Every person the lists point at, so an approver who is not an employee (an Admin) still has a name on screen. */
export function peopleFrom(...groups: (ApiPerson | null | undefined)[][]): Map<number, ApiPerson> {
  const map = new Map<number, ApiPerson>();
  for (const group of groups) for (const p of group) if (p) map.set(p.id, p);
  return map;
}
