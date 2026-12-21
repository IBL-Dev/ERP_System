"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ENTITLEMENT, HR_MESSAGES, SCORE_MAX, SCORE_MIN } from "@/common/const";
import type { Employee, HrContextValue, HrRoleOption, HrState, LeaveStatus } from "@/common/type";
import { useSession } from "@/features/session/SessionProvider";
import { addDays, todayIso, toMinutes } from "@/lib/date";
import { nextNumber } from "@/lib/ids";
import * as api from "./api/client";
import { depId, empId, requireNum } from "./api/ids";
import {
  LEAVE_TYPE_TO_API,
  STATUS_TO_API,
  TRAINING_STATUS_TO_API,
  personName,
  toAttendance,
  toDepartment,
  toEmployee,
  toGoal,
  toLeave,
  toOvertime,
  toPayrollRun,
  toPosition,
  toReview,
  toShift,
  toTraining,
} from "./api/mappers";
import type { ApiPerson } from "./api/types";
import { countWorkingDays, leaveDays, subordinateIds } from "./utils";

const HrContext = createContext<HrContextValue | null>(null);

const EMPTY: HrState = {
  departments: [],
  positions: [],
  shifts: [],
  employees: [],
  attendance: [],
  overtime: [],
  leave: [],
  goals: [],
  reviews: [],
  training: [],
  payrollRuns: [],
};

/** Everything the provider keeps: the screen state plus people who are not employees (an Admin who approved something). */
type Store = HrState & { people: Record<string, Employee>; roles: HrRoleOption[] };

const pad3 = (n: number) => String(n).padStart(3, "0");
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** A name-only stand-in, so an approver who is not an employee still has a name on screen. */
function stranger(p: ApiPerson): Employee {
  return {
    id: empId(p.id),
    firstName: p.firstName ?? p.email,
    lastName: p.lastName ?? "",
    positionId: "",
    department: "",
    status: "active",
    managerId: null,
    email: p.email,
    phone: "",
    address: "-",
    dateOfBirth: "-",
    emergencyContact: "",
    hireDate: "",
    contract: { type: "permanent", start: "", end: null },
    salaryHistory: [],
  };
}

const peopleOf = (...refs: (ApiPerson | null | undefined)[]): Record<string, Employee> =>
  Object.fromEntries(refs.filter((p): p is ApiPerson => Boolean(p)).map((p) => [empId(p.id), stranger(p)]));

/** Replaces the item with the same ID, or adds it (at the end for `append`, otherwise at the top). */
function upsert<T extends { id: string }>(list: T[], item: T, append = false): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : append ? [...list, item] : [item, ...list];
}

/** A list the signed-in role may not read comes back as 403: show it empty instead of failing the whole page. */
async function optional<T>(read: () => Promise<T[]>): Promise<T[]> {
  try {
    return await read();
  } catch (error) {
    if (api.isForbidden(error)) return [];
    throw error;
  }
}

async function loadAll(): Promise<Store> {
  const [departments, positions, shifts, employees, attendance, overtime, leave, goals, reviews, training, runs, roles] = await Promise.all([
    optional(api.fetchDepartments),
    optional(api.fetchPositions),
    optional(api.fetchShifts),
    optional(api.fetchEmployees),
    optional(api.fetchAttendance),
    optional(api.fetchOvertime),
    optional(api.fetchLeave),
    optional(api.fetchGoals),
    optional(api.fetchReviews),
    optional(api.fetchTrainingRecords),
    optional(api.fetchPayrollRuns),
    optional(api.fetchRoles),
  ]);
  return {
    departments: departments.map(toDepartment),
    positions: positions.map(toPosition),
    shifts: shifts.map(toShift),
    employees: employees.map(toEmployee),
    attendance: attendance.map(toAttendance),
    overtime: overtime.map(toOvertime),
    leave: leave.filter((l) => l.status !== "CANCELLED").map(toLeave),
    goals: goals.map(toGoal),
    reviews: reviews.map(toReview),
    training: training.map(toTraining),
    payrollRuns: runs.map(toPayrollRun),
    roles,
    people: {
      ...peopleOf(...overtime.map((o) => o.approvedBy), ...leave.map((l) => l.decidedBy), ...reviews.flatMap((r) => [r.reviewer, r.approvedBy])),
    },
  };
}

/** Only these screens read HR data, so only they trigger the load. */
const needsHr = (pathname: string) => pathname.startsWith("/hr") || pathname.startsWith("/supplier");

/**
 * Holds HR data for every /hr screen, loaded from the backend. An approval, an attendance correction or a
 * salary change is sent to the API first; the screen state is updated with what the server saved, so what
 * you see is what is stored. Every action resolves to an error message, or null when it was saved.
 */
export function HrProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>({ ...EMPTY, people: {}, roles: [] });
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { apiUserId, role, name: meName } = useSession();
  const pathname = usePathname();
  const meId = empId(apiUserId);
  const started = useRef(false);

  const reload = useCallback(async () => {
    setStatus("loading");
    try {
      setStore(await loadAll());
      setLoadError(null);
      setStatus("ready");
    } catch (error) {
      setLoadError(api.hrErrorMessage(error));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (started.current || !needsHr(pathname)) return;
    started.current = true;
    void reload();
  }, [pathname, reload]);

  const canApprove = role === "super_admin" || role === "admin" || role === "Hr_manager" || role === "Hr_executive";
  const canSeeSalary = role === "super_admin" || role === "Hr_manager" || role === "Hr_executive";

  const value = useMemo<HrContextValue>(() => {
    const s = store;
    const employeesById: Record<string, Employee> = { ...s.people, ...Object.fromEntries(s.employees.map((e) => [e.id, e])) };
    if (!employeesById[meId]) employeesById[meId] = { ...stranger({ id: apiUserId, email: "", firstName: meName, lastName: null }) };

    const patch = (update: (prev: Store) => Partial<Store>) => setStore((prev) => ({ ...prev, ...update(prev) }));

    /** Runs a request; a thrown error becomes the message the screen shows. */
    const run = async (action: () => Promise<void>): Promise<string | null> => {
      if (status !== "ready") return HR_MESSAGES.notReady;
      try {
        await action();
        return null;
      } catch (error) {
        return api.hrErrorMessage(error);
      }
    };

    /** Like run(), for actions without a form: the problem is also shown in the HR banner. */
    const reported = async (action: () => Promise<void>): Promise<string | null> => {
      setActionError(null);
      const error = await run(action);
      if (error) setActionError(error);
      return error;
    };

    const maxEmployee = Math.max(0, ...s.employees.map((e) => Number(e.id.slice(4))));

    return {
      ...s,
      meId,
      meName,
      canApprove,
      today: todayIso(),
      status: status === "idle" ? "loading" : status === "ready" ? "ready" : status === "error" ? "error" : "loading",
      loadError,
      reload,
      actionError,
      clearActionError: () => setActionError(null),
      employeesById,
      nextEmployeeId: `EMP-${maxEmployee + 1}`,
      nextDepartmentId: `DEP-${pad3(nextNumber(s.departments.map((d) => d.id), 0))}`,
      nextShiftId: `SH-${pad3(nextNumber(s.shifts.map((x) => x.id), 0))}`,

      addEmployee: async (input) => {
        if (!input.roleId) return { error: "Choose the system role." };
        if (input.password.length < 8 || input.password.length > 72) return { error: "The password must be 8 to 72 characters." };
        const text = (v: string) => (v.trim() === "-" ? "" : v.trim());
        let id = "";
        const error = await run(async () => {
          const created = await api.postEmployee({
            email: input.email.trim(),
            password: input.password,
            roleId: input.roleId,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            ...(text(input.phone) ? { phone: text(input.phone) } : {}),
            departmentId: requireNum(input.department),
            hireDate: input.hireDate,
            ...(input.positionId ? { positionId: requireNum(input.positionId) } : {}),
            ...(input.managerId ? { reportingManagerId: requireNum(input.managerId) } : {}),
            ...(text(input.emergencyContact) ? { emergencyContact: text(input.emergencyContact) } : {}),
            contractType: "probation",
            contractStart: input.hireDate,
            contractEnd: addDays(input.hireDate, 90),
            ...(canSeeSalary && input.salary > 0 ? { salary: input.salary } : {}),
          });
          // The create call has no status field: a new account starts active.
          const saved = input.status === "active" ? created : await api.patchEmployee(created.id, { status: STATUS_TO_API[input.status] });
          id = toEmployee(saved).id;
          patch((prev) => ({ employees: upsert(prev.employees, toEmployee(saved), true) }));
        });
        return error ? { error } : { id };
      },

      updateEmployee: (id, change) => {
        const current = s.employees.find((e) => e.id === id);
        if (!current) return Promise.resolve("That employee no longer exists.");
        if (change.managerId !== undefined && change.managerId !== null) {
          if (change.managerId === id) return Promise.resolve("An employee cannot report to themselves.");
          if (subordinateIds(s.employees, id).includes(change.managerId)) {
            return Promise.resolve("That person already reports to this employee, directly or through someone else.");
          }
        }
        if (change.contract?.end && change.contract.end < change.contract.start) return Promise.resolve("The contract end date must be after its start date.");
        if (change.email !== undefined && change.email !== current.email) return Promise.resolve("The sign-in email cannot be changed here.");
        const body: Record<string, unknown> = {};
        if (change.firstName !== undefined) body.firstName = change.firstName;
        if (change.lastName !== undefined) body.lastName = change.lastName;
        if (change.phone !== undefined && change.phone !== "" && change.phone !== "-") body.phone = change.phone;
        if (change.address !== undefined && change.address !== "-" && change.address !== "") body.address = change.address;
        if (change.dateOfBirth !== undefined && isDate(change.dateOfBirth)) body.dateOfBirth = change.dateOfBirth;
        if (change.emergencyContact !== undefined && change.emergencyContact !== "" && change.emergencyContact !== "-") body.emergencyContact = change.emergencyContact;
        if (change.positionId !== undefined) body.positionId = change.positionId ? requireNum(change.positionId) : null;
        if (change.department !== undefined) body.departmentId = requireNum(change.department);
        if (change.status !== undefined) body.status = STATUS_TO_API[change.status];
        if (change.managerId !== undefined) body.reportingManagerId = change.managerId ? requireNum(change.managerId) : null;
        if (change.contract !== undefined) {
          body.contractType = change.contract.type;
          body.contractStart = change.contract.start;
          body.contractEnd = change.contract.end;
        }
        if (Object.keys(body).length === 0) return Promise.resolve(null);
        return run(async () => {
          const saved = await api.patchEmployee(requireNum(id), body);
          patch((prev) => ({ employees: upsert(prev.employees, toEmployee(saved), true) }));
        });
      },

      saveAttendance: (input) => {
        if (!input.absent) {
          if (!input.clockIn) return Promise.resolve("Enter the time in.");
          if (input.clockOut && toMinutes(input.clockOut) <= toMinutes(input.clockIn)) return Promise.resolve("Time out must be after time in.");
        }
        const shift = s.shifts.find((x) => x.id === input.shift);
        if (!shift) return Promise.resolve("Choose a shift.");
        const existing = s.attendance.find((r) => r.employeeId === input.employeeId && r.date === input.date);
        const late = !input.absent && input.clockIn !== null && toMinutes(input.clockIn) > toMinutes(shift.start) + shift.graceMinutes;
        const body = {
          status: input.absent ? "ABSENT" : late ? "LATE" : "PRESENT",
          checkIn: input.absent ? null : input.clockIn,
          checkOut: input.absent ? null : input.clockOut,
          notes: input.note.trim(),
          shiftId: requireNum(input.shift),
          overtimeMinutes: !input.absent && input.overtimeMinutes !== null ? input.overtimeMinutes : null,
        };
        return run(async () => {
          const saved = existing
            ? await api.patchAttendance(requireNum(existing.id), body)
            : await api.postAttendance({
                employeeId: requireNum(input.employeeId),
                workDate: input.date,
                ...body,
                // A new record only sends what it has: the create call does not take nulls.
                checkIn: body.checkIn ?? undefined,
                checkOut: body.checkOut ?? undefined,
                notes: body.notes || undefined,
                overtimeMinutes: body.overtimeMinutes ?? undefined,
              });
          patch((prev) => ({ attendance: upsert(prev.attendance, toAttendance(saved)) }));
        });
      },

      recordSalaryChange: (employeeId, amount, effective, reason) => {
        if (!Number.isFinite(amount) || amount <= 0) return Promise.resolve("Enter a salary above 0.");
        if (!isDate(effective)) return Promise.resolve("Choose the date the new salary starts.");
        if (!reason.trim()) return Promise.resolve("Enter the reason for the change.");
        return run(async () => {
          const saved = await api.postSalaryChange(requireNum(employeeId), { effectiveDate: effective, amount, reason: reason.trim() });
          patch((prev) => ({ employees: upsert(prev.employees, toEmployee(saved), true) }));
        });
      },

      addDepartment: (input) => {
        const name = input.name.trim();
        const code = input.code.trim().toUpperCase();
        if (!name) return Promise.resolve("Enter the department name.");
        if (!code) return Promise.resolve("Enter the department code.");
        if (!input.managerId || !s.employees.some((e) => e.id === input.managerId)) return Promise.resolve("Choose the department manager.");
        if (s.departments.some((d) => sameText(d.name, name))) return Promise.resolve("A department with this name already exists.");
        if (s.departments.some((d) => sameText(d.code, code))) return Promise.resolve("A department with this code already exists.");
        return run(async () => {
          const saved = await api.postDepartment({
            name,
            code,
            managerId: requireNum(input.managerId as string),
            ...(input.description.trim() ? { description: input.description.trim() } : {}),
          });
          patch((prev) => ({ departments: upsert(prev.departments, toDepartment(saved), true) }));
        });
      },

      addPosition: (input) => {
        const name = input.name.trim();
        if (!name) return Promise.resolve("Enter the position name.");
        if (!s.departments.some((d) => d.id === input.departmentId)) return Promise.resolve("Choose a department.");
        if (s.positions.some((x) => x.departmentId === input.departmentId && sameText(x.name, name))) {
          return Promise.resolve("This department already has a position with that name.");
        }
        return run(async () => {
          const saved = await api.postPosition({
            name,
            departmentId: requireNum(input.departmentId),
            payGrade: input.payGrade,
            ...(input.description.trim() ? { description: input.description.trim() } : {}),
          });
          patch((prev) => ({ positions: upsert(prev.positions, toPosition(saved), true) }));
        });
      },

      addShift: (input) => {
        const name = input.name.trim();
        if (!name) return Promise.resolve("Enter the shift name.");
        if (!input.start || !input.end) return Promise.resolve("Enter the start and end time.");
        if (input.start === input.end) return Promise.resolve("The start and end time cannot be the same.");
        if (!Number.isInteger(input.graceMinutes) || input.graceMinutes < 0 || input.graceMinutes > 120) {
          return Promise.resolve("The grace period must be a whole number of minutes from 0 to 120.");
        }
        if (s.shifts.some((x) => sameText(x.name, name))) return Promise.resolve("A shift with this name already exists.");
        return run(async () => {
          const saved = await api.postShift({ name, startTime: input.start, endTime: input.end, graceMinutes: input.graceMinutes });
          patch((prev) => ({ shifts: upsert(prev.shifts, toShift(saved), true) }));
        });
      },

      saveOvertime: (input) => {
        const employee = s.employees.find((e) => e.id === input.employeeId);
        if (!employee) return Promise.resolve("Choose an employee.");
        if (!isDate(input.date)) return Promise.resolve("Choose the overtime date.");
        if (!Number.isFinite(input.hours) || input.hours <= 0 || input.hours > 12) return Promise.resolve("Hours worked must be above 0 and at most 12.");
        if (!Number.isFinite(input.rate) || input.rate <= 0) return Promise.resolve("Enter an overtime rate above 0.");
        if (!input.reason.trim()) return Promise.resolve("Enter the reason for the overtime.");
        if (s.overtime.some((o) => o.employeeId === input.employeeId && o.date === input.date)) {
          return Promise.resolve("This employee already has an overtime record for that date.");
        }
        if (input.status !== "pending" && input.approvedBy !== meId) return Promise.resolve("Choose who approved this overtime.");
        return run(async () => {
          const saved = await api.postOvertime({
            employeeId: requireNum(input.employeeId),
            workDate: input.date,
            hours: input.hours,
            rate: input.rate,
            reason: input.reason.trim(),
            status: input.status.toUpperCase(),
          });
          patch((prev) => ({ overtime: upsert(prev.overtime, toOvertime(saved)), people: { ...prev.people, ...peopleOf(saved.approvedBy) } }));
        });
      },

      decideOvertime: (id, decision) => {
        const record = s.overtime.find((o) => o.id === id);
        if (!record || record.status !== "pending") return Promise.resolve("This overtime has already been decided.");
        if (!canApprove) return Promise.resolve(HR_MESSAGES.forbidden);
        if (record.employeeId === meId) return Promise.resolve("You cannot decide your own overtime.");
        return run(async () => {
          const saved = await api.decideOvertimeApi(requireNum(id), decision === "approved" ? "approve" : "reject");
          patch((prev) => ({ overtime: upsert(prev.overtime, toOvertime(saved)), people: { ...prev.people, ...peopleOf(saved.approvedBy) } }));
        });
      },

      addReview: (input) => {
        const employee = s.employees.find((e) => e.id === input.employeeId);
        if (!employee) return Promise.resolve("Enter a valid employee ID.");
        if (!input.period.trim()) return Promise.resolve("Enter the review period.");
        if (!Number.isInteger(input.score) || input.score < SCORE_MIN || input.score > SCORE_MAX) {
          return Promise.resolve(`The score must be a whole number from ${SCORE_MIN} to ${SCORE_MAX}.`);
        }
        if (!isDate(input.reviewDate)) return Promise.resolve("Choose the review date.");
        if (input.approvedBy !== meId) return Promise.resolve("Choose who approved this review.");
        return run(async () => {
          const saved = await api.postReview({
            employeeId: requireNum(input.employeeId),
            cycle: input.period.trim(),
            stage: "completed",
            score: input.score,
            reviewDate: input.reviewDate,
            ...(input.comment.trim() ? { comment: input.comment.trim() } : {}),
          });
          patch((prev) => ({ reviews: upsert(prev.reviews, toReview(saved)), people: { ...prev.people, ...peopleOf(saved.reviewer, saved.approvedBy) } }));
        });
      },

      requestLeave: (input) => {
        const employee = s.employees.find((e) => e.id === input.employeeId);
        if (!employee) return Promise.resolve("Enter a valid employee ID.");
        if (!isDate(input.from) || !isDate(input.to)) return Promise.resolve("Choose the first and last day of leave.");
        if (input.to < input.from) return Promise.resolve("The end date must be on or after the start date.");
        const days = countWorkingDays(input.from, input.to);
        if (days === 0) return Promise.resolve("That range has no working days.");
        if (input.type === "annual") {
          const left = (ENTITLEMENT.annual ?? 0) - leaveDays(employee.id, "annual", s.leave, "approved");
          if (days > left) return Promise.resolve(`Only ${left} annual leave days are left.`);
        }
        if (input.status !== "pending" && input.approvedBy !== meId) return Promise.resolve("Choose who approved this request.");
        const status: LeaveStatus = input.status;
        return run(async () => {
          let saved = await api.postLeave({
            employeeId: requireNum(input.employeeId),
            leaveType: LEAVE_TYPE_TO_API[input.type],
            startDate: input.from,
            endDate: input.to,
            ...(input.reason.trim() ? { reason: input.reason.trim() } : {}),
          });
          // A request is always created pending; entering it as already decided records the decision right after.
          if (status !== "pending") {
            try {
              saved = await api.decideLeaveApi(saved.id, status === "approved" ? "approve" : "reject");
            } catch (error) {
              patch((prev) => ({ leave: upsert(prev.leave, toLeave(saved)) }));
              throw new Error(`The request was saved as pending, but the decision failed: ${api.hrErrorMessage(error)}`);
            }
          }
          patch((prev) => ({ leave: upsert(prev.leave, toLeave(saved)), people: { ...prev.people, ...peopleOf(saved.decidedBy) } }));
        });
      },

      decideLeave: (id, decision) => {
        const request = s.leave.find((l) => l.id === id);
        if (!request || request.status !== "pending") return Promise.resolve("This request has already been decided.");
        if (!canApprove) return Promise.resolve(HR_MESSAGES.forbidden);
        if (request.employeeId === meId) return Promise.resolve("You cannot approve or reject your own leave request.");
        return run(async () => {
          const saved = await api.decideLeaveApi(requireNum(id), decision === "approved" ? "approve" : "reject");
          patch((prev) => ({ leave: upsert(prev.leave, toLeave(saved)), people: { ...prev.people, ...peopleOf(saved.decidedBy) } }));
        });
      },

      addGoal: ({ employeeId, title, due, tasks }) =>
        run(async () => {
          const saved = await api.postGoal({
            employeeId: requireNum(employeeId),
            title: title.trim(),
            ...(due ? { targetDate: due } : {}),
            ...(tasks.length ? { tasks: tasks.map((t) => t.trim()).filter(Boolean) } : {}),
          });
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        }),
      setGoalProgress: (id, progress) =>
        reported(async () => {
          const saved = await api.patchGoalProgress(requireNum(id), progress);
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        }),
      toggleGoalTask: (goalId, taskId) => {
        const task = s.goals.find((g) => g.id === goalId)?.tasks.find((t) => t.id === taskId);
        if (!task) return Promise.resolve("That task no longer exists.");
        return reported(async () => {
          const saved = await api.patchGoalTask(requireNum(goalId), Number(taskId), { done: !task.done });
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        });
      },
      addGoalTask: (goalId, text) =>
        reported(async () => {
          const saved = await api.postGoalTask(requireNum(goalId), text.trim());
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        }),
      removeGoalTask: (goalId, taskId) =>
        reported(async () => {
          const saved = await api.deleteGoalTask(requireNum(goalId), Number(taskId));
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        }),
      addGoalComment: (goalId, text) =>
        reported(async () => {
          const saved = await api.postGoalComment(requireNum(goalId), text.trim());
          patch((prev) => ({ goals: upsert(prev.goals, toGoal(saved)) }));
        }),

      advanceReview: (id, score) =>
        run(async () => {
          const saved = await api.advanceReviewApi(requireNum(id), { ...(score !== undefined ? { score } : {}), reviewDate: todayIso() });
          patch((prev) => ({ reviews: upsert(prev.reviews, toReview(saved)), people: { ...prev.people, ...peopleOf(saved.reviewer, saved.approvedBy) } }));
        }),
      addReviewComment: (reviewId, text) =>
        reported(async () => {
          const saved = await api.postReviewComment(requireNum(reviewId), text.trim());
          patch((prev) => ({ reviews: upsert(prev.reviews, toReview(saved)) }));
        }),

      completeTraining: (id) =>
        reported(async () => {
          const saved = await api.patchTrainingRecord(requireNum(id), { status: "COMPLETED" });
          patch((prev) => ({ training: upsert(prev.training, toTraining(saved)) }));
        }),
      addTraining: (input) => {
        const error = validateTraining(input, s.employees);
        if (error) return Promise.resolve(error);
        return run(async () => {
          const saved = await api.postTrainingRecord({
            employeeId: requireNum(input.employeeId),
            name: input.name.trim(),
            ...(input.description.trim() ? { description: input.description.trim() } : {}),
            trainer: input.trainer.trim(),
            startDate: input.startDate,
            endDate: input.endDate,
            status: TRAINING_STATUS_TO_API[input.status],
          });
          patch((prev) => ({ training: upsert(prev.training, toTraining(saved)) }));
        });
      },
      updateTraining: (id, change) => {
        const current = s.training.find((t) => t.id === id);
        if (!current) return Promise.resolve("That training no longer exists.");
        const error = validateTraining({ ...current, ...change }, s.employees);
        if (error) return Promise.resolve(error);
        return run(async () => {
          const saved = await api.patchTrainingRecord(requireNum(id), {
            ...(change.name !== undefined ? { name: change.name.trim() } : {}),
            ...(change.description !== undefined ? { description: change.description.trim() } : {}),
            ...(change.trainer !== undefined ? { trainer: change.trainer.trim() } : {}),
            ...(change.startDate !== undefined ? { startDate: change.startDate } : {}),
            ...(change.endDate !== undefined ? { endDate: change.endDate } : {}),
            ...(change.status !== undefined ? { status: TRAINING_STATUS_TO_API[change.status] } : {}),
          });
          patch((prev) => ({ training: upsert(prev.training, toTraining(saved)) }));
        });
      },

      addPayrollRun: (input) => {
        if (!isDate(input.periodStart) || !isDate(input.periodEnd)) return Promise.resolve("Choose the pay period start and end dates.");
        if (input.periodEnd < input.periodStart) return Promise.resolve("The pay period end must be on or after its start.");
        const overlap = s.payrollRuns.find((r) => input.periodStart <= r.periodEnd && input.periodEnd >= r.periodStart);
        if (overlap) return Promise.resolve(`This period overlaps payroll run ${overlap.id}.`);
        return run(async () => {
          const saved = await api.postPayrollRun({ periodStart: input.periodStart, periodEnd: input.periodEnd });
          patch((prev) => ({ payrollRuns: upsert(prev.payrollRuns, toPayrollRun(saved)) }));
        });
      },
      setPayrollStatus: (id, next, totalPayout) => {
        if (next === "draft") return Promise.resolve("A payroll run cannot go back to draft.");
        return run(async () => {
          const saved = await api.patchPayrollRunStatus(requireNum(id), {
            status: next === "finalized" ? "FINALIZED" : "PAID",
            ...(next === "finalized" && totalPayout !== null ? { totalPayout } : {}),
          });
          patch((prev) => ({ payrollRuns: upsert(prev.payrollRuns, toPayrollRun(saved)) }));
        });
      },
    };
  }, [store, status, loadError, actionError, reload, meId, meName, apiUserId, canApprove, canSeeSalary]);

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

// Re-exported for the screens that show who did something.
export { depId, personName };
