"use client";

import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { DEMO_TODAY, ENTITLEMENT, HEAD_OF_HR_ID, SCORE_MAX, SCORE_MIN } from "@/common/const";
import { INITIAL_STATE } from "@/common/const/mock/hr.mock";
import type { Employee, HrContextValue, LeaveRequest, LeaveStatus, Review } from "@/common/type";
import { useSession } from "@/features/session/SessionProvider";
import { addDays, toMinutes } from "@/lib/date";
import { nextNumber } from "@/lib/ids";
import { hrReducer } from "./reducer";
import { approverOf, countWorkingDays, leaveDays, subordinateIds } from "./utils";

const HrContext = createContext<HrContextValue | null>(null);

const round2 = (n: number) => Math.round(n * 100) / 100;
const pad3 = (n: number) => String(n).padStart(3, "0");
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/**
 * Holds HR state for every /hr screen, so an approval, an attendance correction or a salary change
 * shows up everywhere at once. Swap the reducer for API calls later.
 */
export function HrProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(hrReducer, INITIAL_STATE);
  const { employeeId: meId, name: meName } = useSession();

  const value = useMemo<HrContextValue>(
    () => ({
      ...state,
      meId,
      employeesById: Object.fromEntries(state.employees.map((e) => [e.id, e])),
      nextEmployeeId: `EMP-${Math.max(...state.employees.map((e) => Number(e.id.slice(4)))) + 1}`,
      nextDepartmentId: `DEP-${pad3(nextNumber(state.departments.map((d) => d.id), 0))}`,
      nextShiftId: `SH-${pad3(nextNumber(state.shifts.map((x) => x.id), 0))}`,

      addEmployee: (input) => {
        const next = Math.max(...state.employees.map((e) => Number(e.id.slice(4)))) + 1;
        const id = `EMP-${next}`;
        const employee: Employee = {
          id,
          firstName: input.firstName,
          lastName: input.lastName,
          positionId: input.positionId,
          department: input.department,
          status: input.status,
          managerId: input.managerId,
          email: input.email,
          phone: input.phone,
          address: "-",
          dateOfBirth: "-",
          emergencyContact: input.emergencyContact,
          hireDate: input.hireDate,
          contract: { type: "probation", start: input.hireDate, end: addDays(input.hireDate, 90) },
          salaryHistory: [{ effective: input.hireDate, amount: input.salary, reason: "Hired" }],
        };
        dispatch({ type: "addEmployee", employee });
        return id;
      },

      updateEmployee: (id, patch) => {
        if (patch.managerId !== undefined && patch.managerId !== null) {
          if (patch.managerId === id) return "An employee cannot report to themselves.";
          if (subordinateIds(state.employees, id).includes(patch.managerId)) {
            return "That person already reports to this employee, directly or through someone else.";
          }
        }
        if (patch.contract?.end && patch.contract.end < patch.contract.start) return "The contract end date must be after its start date.";
        dispatch({ type: "updateEmployee", id, patch });
        return null;
      },

      saveAttendance: (input) => {
        if (!input.absent) {
          if (!input.clockIn) return "Enter the time in.";
          if (input.clockOut && toMinutes(input.clockOut) <= toMinutes(input.clockIn)) return "Time out must be after time in.";
        }
        if (!state.shifts.some((x) => x.id === input.shift)) return "Choose a shift.";
        const existing = state.attendance.find((r) => r.employeeId === input.employeeId && r.date === input.date);
        dispatch({
          type: "saveAttendance",
          record: {
            id: existing?.id ?? `AT-${input.employeeId.slice(4)}-${input.date}`,
            employeeId: input.employeeId,
            date: input.date,
            shift: input.shift,
            clockIn: input.absent ? null : input.clockIn,
            clockOut: input.absent ? null : input.clockOut,
            ...(input.absent ? { absent: true } : {}),
            ...(input.note.trim() ? { note: input.note.trim() } : {}),
            ...(!input.absent && input.overtimeMinutes !== null ? { overtimeMinutes: input.overtimeMinutes } : {}),
          },
        });
        return null;
      },

      recordSalaryChange: (employeeId, amount, effective, reason) =>
        dispatch({ type: "recordSalaryChange", employeeId, amount, effective, reason }),

      addDepartment: (input) => {
        const name = input.name.trim();
        const code = input.code.trim().toUpperCase();
        if (!name) return "Enter the department name.";
        if (!code) return "Enter the department code.";
        if (!input.managerId || !state.employees.some((e) => e.id === input.managerId)) return "Choose the department manager.";
        if (state.departments.some((d) => sameText(d.name, name))) return "A department with this name already exists.";
        if (state.departments.some((d) => sameText(d.code, code))) return "A department with this code already exists.";
        const id = `DEP-${pad3(nextNumber(state.departments.map((d) => d.id), 0))}`;
        dispatch({ type: "addDepartment", department: { id, name, code, managerId: input.managerId, description: input.description.trim() } });
        return null;
      },

      addPosition: (input) => {
        const name = input.name.trim();
        if (!name) return "Enter the position name.";
        if (!state.departments.some((d) => d.id === input.departmentId)) return "Choose a department.";
        if (state.positions.some((x) => x.departmentId === input.departmentId && sameText(x.name, name))) {
          return "This department already has a position with that name.";
        }
        const id = `POS-${pad3(nextNumber(state.positions.map((x) => x.id), 0))}`;
        dispatch({ type: "addPosition", position: { id, name, departmentId: input.departmentId, description: input.description.trim(), payGrade: input.payGrade } });
        return null;
      },

      addShift: (input) => {
        const name = input.name.trim();
        if (!name) return "Enter the shift name.";
        if (!input.start || !input.end) return "Enter the start and end time.";
        if (input.start === input.end) return "The start and end time cannot be the same.";
        if (!Number.isInteger(input.graceMinutes) || input.graceMinutes < 0 || input.graceMinutes > 120) {
          return "The grace period must be a whole number of minutes from 0 to 120.";
        }
        if (state.shifts.some((x) => sameText(x.name, name))) return "A shift with this name already exists.";
        const id = `SH-${pad3(nextNumber(state.shifts.map((x) => x.id), 0))}`;
        dispatch({ type: "addShift", shift: { id, name, start: input.start, end: input.end, graceMinutes: input.graceMinutes } });
        return null;
      },

      saveOvertime: (input) => {
        const employee = state.employees.find((e) => e.id === input.employeeId);
        if (!employee) return "Choose an employee.";
        if (!isDate(input.date)) return "Choose the overtime date.";
        if (!Number.isFinite(input.hours) || input.hours <= 0 || input.hours > 12) return "Hours worked must be above 0 and at most 12.";
        if (!Number.isFinite(input.rate) || input.rate <= 0) return "Enter an overtime rate above 0.";
        if (!input.reason.trim()) return "Enter the reason for the overtime.";
        if (state.overtime.some((o) => o.employeeId === input.employeeId && o.date === input.date)) {
          return "This employee already has an overtime record for that date.";
        }
        if (input.status !== "pending") {
          if (input.approvedBy !== approverOf(employee)) return "Choose who approved this overtime.";
        }
        const id = `OT-${pad3(nextNumber(state.overtime.map((o) => o.id), 0))}`;
        dispatch({
          type: "saveOvertime",
          record: {
            id,
            ...input,
            reason: input.reason.trim(),
            totalAmount: round2(input.hours * input.rate),
            approvedBy: input.status === "pending" ? null : input.approvedBy,
          },
        });
        return null;
      },

      decideOvertime: (id, decision) => {
        const record = state.overtime.find((o) => o.id === id);
        const owner = state.employees.find((e) => e.id === record?.employeeId);
        if (!record || !owner || record.status !== "pending") return;
        // Same rule as leave: only the approver may decide, never on their own record.
        if (approverOf(owner) !== meId || owner.id === meId) return;
        dispatch({ type: "saveOvertime", record: { ...record, status: decision, approvedBy: meId } });
      },

      addReview: (input) => {
        const employee = state.employees.find((e) => e.id === input.employeeId);
        if (!employee) return "Enter a valid employee ID.";
        if (!input.period.trim()) return "Enter the review period.";
        if (!Number.isInteger(input.score) || input.score < SCORE_MIN || input.score > SCORE_MAX) {
          return `The score must be a whole number from ${SCORE_MIN} to ${SCORE_MAX}.`;
        }
        if (!isDate(input.reviewDate)) return "Choose the review date.";
        if (input.approvedBy !== approverOf(employee)) return "Choose who approved this review.";
        const id = `R-${pad3(nextNumber(state.reviews.map((r) => r.id), 0))}`;
        const comment = input.comment.trim();
        const review: Review = {
          id,
          employeeId: employee.id,
          reviewerId: employee.managerId ?? HEAD_OF_HR_ID,
          cycle: input.period.trim(),
          stage: "completed",
          score: input.score,
          reviewDate: input.reviewDate,
          approvedBy: input.approvedBy,
          comments: comment ? [{ id: "C1", by: meName, at: input.reviewDate, text: comment }] : [],
        };
        dispatch({ type: "addReview", review });
        return null;
      },

      requestLeave: (input) => {
        const employee = state.employees.find((e) => e.id === input.employeeId);
        if (!employee) return "Enter a valid employee ID.";
        if (!isDate(input.from) || !isDate(input.to)) return "Choose the first and last day of leave.";
        if (input.to < input.from) return "The end date must be on or after the start date.";
        const days = countWorkingDays(input.from, input.to);
        if (days === 0) return "That range has no working days.";
        if (input.type === "annual") {
          const left = (ENTITLEMENT.annual ?? 0) - leaveDays(employee.id, "annual", state.leave, "approved");
          if (days > left) return `Only ${left} annual leave days are left.`;
        }
        if (input.status !== "pending" && input.approvedBy !== approverOf(employee)) return "Choose who approved this request.";
        const status: LeaveStatus = input.status;
        const request: LeaveRequest = {
          id: `LR-${3000 + state.leave.length + 1}`,
          employeeId: employee.id,
          type: input.type,
          from: input.from,
          to: input.to,
          days,
          reason: input.reason.trim() || "-",
          status,
          decidedBy: status === "pending" ? null : input.approvedBy,
          requestedOn: DEMO_TODAY,
        };
        dispatch({ type: "requestLeave", request });
        return null;
      },

      decideLeave: (id, decision) => dispatch({ type: "decideLeave", id, decision, byId: meId }),

      addGoal: ({ employeeId, title, due, tasks }) =>
        dispatch({
          type: "addGoal",
          goal: {
            id: `G-${String(nextNumber(state.goals.map((g) => g.id), 0)).padStart(3, "0")}`,
            employeeId,
            title,
            due,
            progress: 0,
            tasks: tasks.map((text, i) => ({ id: `T${i + 1}`, text, done: false })),
            comments: [],
          },
        }),
      setGoalProgress: (id, progress) => dispatch({ type: "setGoalProgress", id, progress }),
      toggleGoalTask: (goalId, taskId) => dispatch({ type: "toggleGoalTask", goalId, taskId }),
      addGoalTask: (goalId, text) => {
        const goal = state.goals.find((g) => g.id === goalId);
        const id = `T${nextNumber((goal?.tasks ?? []).map((t) => `T-${t.id.slice(1)}`), 0)}`;
        dispatch({ type: "addGoalTask", goalId, task: { id, text, done: false } });
      },
      removeGoalTask: (goalId, taskId) => dispatch({ type: "removeGoalTask", goalId, taskId }),
      addGoalComment: (goalId, text) => {
        const goal = state.goals.find((g) => g.id === goalId);
        const id = `C${nextNumber((goal?.comments ?? []).map((c) => `C-${c.id.slice(1)}`), 0)}`;
        dispatch({ type: "addGoalComment", goalId, comment: { id, by: meName, at: DEMO_TODAY, text } });
      },
      advanceReview: (id, score) => {
        const review = state.reviews.find((r) => r.id === id);
        const employee = state.employees.find((e) => e.id === review?.employeeId);
        dispatch({ type: "advanceReview", id, score, reviewDate: DEMO_TODAY, approvedBy: employee ? approverOf(employee) : HEAD_OF_HR_ID });
      },
      addReviewComment: (reviewId, text) => {
        const review = state.reviews.find((r) => r.id === reviewId);
        const id = `C${nextNumber((review?.comments ?? []).map((c) => `C-${c.id.slice(1)}`), 0)}`;
        dispatch({ type: "addReviewComment", reviewId, comment: { id, by: meName, at: DEMO_TODAY, text } });
      },
      completeTraining: (id) => dispatch({ type: "completeTraining", id, date: DEMO_TODAY }),
      addTraining: (input) => {
        const error = validateTraining(input, state.employees);
        if (error) return error;
        dispatch({
          type: "addTraining",
          training: {
            id: `T-${pad3(nextNumber(state.training.map((t) => t.id), 0))}`,
            ...input,
            name: input.name.trim(),
            description: input.description.trim(),
            trainer: input.trainer.trim(),
            completedOn: input.status === "completed" ? DEMO_TODAY : null,
          },
        });
        return null;
      },
      updateTraining: (id, patch) => {
        const current = state.training.find((t) => t.id === id);
        if (!current) return "That training no longer exists.";
        const merged = { ...current, ...patch };
        const error = validateTraining(merged, state.employees);
        if (error) return error;
        dispatch({
          type: "updateTraining",
          id,
          patch: { ...patch, completedOn: merged.status === "completed" ? (current.completedOn ?? DEMO_TODAY) : null },
        });
        return null;
      },

      addPayrollRun: (input) => {
        if (!isDate(input.periodStart) || !isDate(input.periodEnd)) return "Choose the pay period start and end dates.";
        if (input.periodEnd < input.periodStart) return "The pay period end must be on or after its start.";
        const overlap = state.payrollRuns.find((r) => input.periodStart <= r.periodEnd && input.periodEnd >= r.periodStart);
        if (overlap) return `This period overlaps payroll run ${overlap.id}.`;
        const id = `PR-${pad3(nextNumber(state.payrollRuns.map((r) => r.id), 0))}`;
        dispatch({ type: "addPayrollRun", run: { id, periodStart: input.periodStart, periodEnd: input.periodEnd, status: "draft", totalPayout: null } });
        return null;
      },
      setPayrollStatus: (id, status, totalPayout) => dispatch({ type: "setPayrollStatus", id, status, totalPayout }),
    }),
    [state, meId, meName],
  );

  return <HrContext.Provider value={value}>{children}</HrContext.Provider>;
}

/** Shared checks for adding or editing a training. Returns an error message, or null. */
function validateTraining(t: { employeeId: string; name: string; trainer: string; startDate: string; endDate: string }, employees: Employee[]): string | null {
  if (!employees.some((e) => e.id === t.employeeId)) return "Choose an employee.";
  if (!t.name.trim()) return "Enter the training name.";
  if (!t.trainer.trim()) return "Enter the trainer's name.";
  if (!isDate(t.startDate) || !isDate(t.endDate)) return "Choose the start and end dates.";
  if (t.endDate < t.startDate) return "The end date must be on or after the start date.";
  return null;
}

export function useHr(): HrContextValue {
  const ctx = useContext(HrContext);
  if (!ctx) throw new Error("useHr must be used inside <HrProvider>");
  return ctx;
}
