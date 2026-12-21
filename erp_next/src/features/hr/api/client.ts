import { HR_MESSAGES } from "@/common/const";
import { ApiError, apiFetch } from "@/lib/api";
import { setAuthState } from "@/features/session/authStore";
import type {
  ApiAttendance,
  ApiDepartment,
  ApiEmployee,
  ApiGoal,
  ApiLeave,
  ApiOvertime,
  ApiPayrollRun,
  ApiPosition,
  ApiReview,
  ApiRole,
  ApiShift,
  ApiTrainingRecord,
} from "./types";

type Options = { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown };

/** apiFetch plus the rule for an ended session: a 401 clears the signed-in user and the SessionProvider sends them to login. */
async function call<T>(path: string, options?: Options): Promise<T> {
  try {
    return await apiFetch<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) setAuthState({ status: "unauthenticated" });
    throw error;
  }
}

const get = <T>(path: string) => call<T>(path);
const send = <T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) => call<T>(path, { method, body });

// ---------- reads ----------
export const fetchRoles = () => get<{ roles: ApiRole[] }>("/api/roles").then((b) => b.roles);
export const fetchDepartments = () => get<{ departments: ApiDepartment[] }>("/api/departments").then((b) => b.departments);
export const fetchPositions = () => get<{ jobPositions: ApiPosition[] }>("/api/job-positions").then((b) => b.jobPositions);
export const fetchShifts = () => get<{ shifts?: ApiShift[]; workShifts?: ApiShift[] }>("/api/work-shifts").then((b) => b.workShifts ?? b.shifts ?? []);
export const fetchEmployees = () => get<{ employees: ApiEmployee[] }>("/api/employees").then((b) => b.employees);
export const fetchAttendance = () => get<{ attendance: ApiAttendance[] }>("/api/attendance").then((b) => b.attendance);
export const fetchOvertime = () => get<{ overtime: ApiOvertime[] }>("/api/overtime").then((b) => b.overtime);
export const fetchLeave = () => get<{ leaveRequests?: ApiLeave[]; leave?: ApiLeave[] }>("/api/leave-requests").then((b) => b.leaveRequests ?? b.leave ?? []);
export const fetchGoals = () => get<{ goals: ApiGoal[] }>("/api/goals").then((b) => b.goals);
export const fetchReviews = () => get<{ reviews: ApiReview[] }>("/api/performance-reviews").then((b) => b.reviews);
export const fetchTrainingRecords = () => get<{ records: ApiTrainingRecord[] }>("/api/training-records").then((b) => b.records);
export const fetchPayrollRuns = () => get<{ payrollRuns: ApiPayrollRun[] }>("/api/payroll-runs").then((b) => b.payrollRuns);

// ---------- writes (each returns the saved record) ----------
export const postEmployee = (body: unknown) => send<{ employee: ApiEmployee }>("POST", "/api/employees", body).then((b) => b.employee);
export const patchEmployee = (id: number, body: unknown) => send<{ employee: ApiEmployee }>("PATCH", `/api/employees/${id}`, body).then((b) => b.employee);
export const postSalaryChange = (id: number, body: unknown) =>
  send<{ employee: ApiEmployee }>("POST", `/api/employees/${id}/salary-changes`, body).then((b) => b.employee);

export const postDepartment = (body: unknown) => send<{ department: ApiDepartment }>("POST", "/api/departments", body).then((b) => b.department);
export const postPosition = (body: unknown) => send<{ jobPosition: ApiPosition }>("POST", "/api/job-positions", body).then((b) => b.jobPosition);
export const postShift = (body: unknown) =>
  send<{ workShift?: ApiShift; shift?: ApiShift }>("POST", "/api/work-shifts", body).then((b) => (b.workShift ?? b.shift) as ApiShift);

export const postAttendance = (body: unknown) => send<{ attendance: ApiAttendance }>("POST", "/api/attendance", body).then((b) => b.attendance);
export const patchAttendance = (id: number, body: unknown) => send<{ attendance: ApiAttendance }>("PATCH", `/api/attendance/${id}`, body).then((b) => b.attendance);

export const postOvertime = (body: unknown) => send<{ overtime: ApiOvertime }>("POST", "/api/overtime", body).then((b) => b.overtime);
export const decideOvertimeApi = (id: number, decision: "approve" | "reject") =>
  send<{ overtime: ApiOvertime }>("POST", `/api/overtime/${id}/${decision}`).then((b) => b.overtime);

export const postLeave = (body: unknown) => send<{ leaveRequest?: ApiLeave; leave?: ApiLeave }>("POST", "/api/leave-requests", body).then((b) => (b.leaveRequest ?? b.leave) as ApiLeave);
export const decideLeaveApi = (id: number, decision: "approve" | "reject", note?: string) =>
  send<{ leaveRequest?: ApiLeave; leave?: ApiLeave }>("POST", `/api/leave-requests/${id}/${decision}`, note ? { note } : {}).then((b) => (b.leaveRequest ?? b.leave) as ApiLeave);

export const postGoal = (body: unknown) => send<{ goal: ApiGoal }>("POST", "/api/goals", body).then((b) => b.goal);
export const patchGoalProgress = (id: number, progress: number) => send<{ goal: ApiGoal }>("PATCH", `/api/goals/${id}/progress`, { progress }).then((b) => b.goal);
export const postGoalTask = (id: number, text: string) => send<{ goal: ApiGoal }>("POST", `/api/goals/${id}/tasks`, { text }).then((b) => b.goal);
export const patchGoalTask = (id: number, taskId: number, body: { done?: boolean; text?: string }) =>
  send<{ goal: ApiGoal }>("PATCH", `/api/goals/${id}/tasks/${taskId}`, body).then((b) => b.goal);
export const deleteGoalTask = (id: number, taskId: number) => send<{ goal: ApiGoal }>("DELETE", `/api/goals/${id}/tasks/${taskId}`).then((b) => b.goal);
export const postGoalComment = (id: number, text: string) => send<{ goal: ApiGoal }>("POST", `/api/goals/${id}/comments`, { text }).then((b) => b.goal);

export const postReview = (body: unknown) => send<{ review: ApiReview }>("POST", "/api/performance-reviews", body).then((b) => b.review);
export const advanceReviewApi = (id: number, body: { score?: number; reviewDate?: string }) =>
  send<{ review: ApiReview }>("POST", `/api/performance-reviews/${id}/advance`, body).then((b) => b.review);
export const postReviewComment = (id: number, text: string) => send<{ review: ApiReview }>("POST", `/api/performance-reviews/${id}/comments`, { text }).then((b) => b.review);

export const postTrainingRecord = (body: unknown) => send<{ record: ApiTrainingRecord }>("POST", "/api/training-records", body).then((b) => b.record);
export const patchTrainingRecord = (id: number, body: unknown) => send<{ record: ApiTrainingRecord }>("PATCH", `/api/training-records/${id}`, body).then((b) => b.record);

export const postPayrollRun = (body: unknown) => send<{ payrollRun: ApiPayrollRun }>("POST", "/api/payroll-runs", body).then((b) => b.payrollRun);
export const patchPayrollRunStatus = (id: number, body: { status: "FINALIZED" | "PAID"; totalPayout?: number }) =>
  send<{ payrollRun: ApiPayrollRun }>("PATCH", `/api/payroll-runs/${id}/status`, body).then((b) => b.payrollRun);

/**
 * Text for the user. 400, 403 (with a sentence), 404 and 409 carry a useful message from the backend
 * (a clash, an unknown ID, "you cannot approve your own request"), so it is shown as it is.
 */
export function hrErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return error instanceof Error && error.message ? error.message : HR_MESSAGES.serverError;
  switch (error.status) {
    case 0:
      return HR_MESSAGES.network;
    case 401:
      return HR_MESSAGES.unauthenticated;
    case 403:
      return error.message && error.message !== "Forbidden" ? error.message : HR_MESSAGES.forbidden;
    case 400:
    case 404:
    case 409:
      return error.message;
    case 429:
      return HR_MESSAGES.tooManyRequests;
    default:
      return HR_MESSAGES.serverError;
  }
}

/** True when the backend refused because the role has no access to this list: the screen shows it empty instead of failing. */
export const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403;
export { ApiError };
