import type { Goal, HrAction, HrState } from "@/common/type";
import { approverOf, progressFromTasks } from "./utils";

/** Goals with a to-do list always take their percentage from it. */
function withProgress(goal: Goal): Goal {
  const progress = progressFromTasks(goal.tasks);
  return progress === null ? goal : { ...goal, progress };
}

const changeGoal = (state: HrState, id: string, change: (g: Goal) => Goal): HrState => ({
  ...state,
  goals: state.goals.map((g) => (g.id === id ? withProgress(change(g)) : g)),
});

export function hrReducer(state: HrState, action: HrAction): HrState {
  switch (action.type) {
    case "addEmployee":
      return { ...state, employees: [...state.employees, action.employee] };

    case "updateEmployee":
      return { ...state, employees: state.employees.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)) };

    case "saveAttendance": {
      const exists = state.attendance.some((r) => r.employeeId === action.record.employeeId && r.date === action.record.date);
      return exists
        ? {
            ...state,
            attendance: state.attendance.map((r) => (r.employeeId === action.record.employeeId && r.date === action.record.date ? action.record : r)),
          }
        : { ...state, attendance: [action.record, ...state.attendance] };
    }

    case "recordSalaryChange":
      return {
        ...state,
        employees: state.employees.map((e) =>
          e.id === action.employeeId
            ? {
                ...e,
                salaryHistory: [
                  { effective: action.effective, amount: action.amount, reason: action.reason },
                  ...e.salaryHistory,
                ].sort((a, b) => b.effective.localeCompare(a.effective)),
              }
            : e,
        ),
      };

    case "addDepartment":
      return { ...state, departments: [...state.departments, action.department] };

    case "addPosition":
      return { ...state, positions: [...state.positions, action.position] };

    case "addShift":
      return { ...state, shifts: [...state.shifts, action.shift] };

    case "saveOvertime": {
      const exists = state.overtime.some((o) => o.id === action.record.id);
      return {
        ...state,
        overtime: exists ? state.overtime.map((o) => (o.id === action.record.id ? action.record : o)) : [action.record, ...state.overtime],
      };
    }

    case "addReview":
      return { ...state, reviews: [action.review, ...state.reviews] };

    case "addPayrollRun":
      return { ...state, payrollRuns: [action.run, ...state.payrollRuns] };

    case "setPayrollStatus":
      return {
        ...state,
        payrollRuns: state.payrollRuns.map((run) =>
          run.id === action.id ? { ...run, status: action.status, totalPayout: action.totalPayout ?? run.totalPayout } : run,
        ),
      };

    case "requestLeave":
      return { ...state, leave: [action.request, ...state.leave] };

    case "decideLeave": {
      // Approval control: only the Head of HR may decide (the managing director for the Head of HR's own request), never on one's own request.
      const request = state.leave.find((l) => l.id === action.id);
      const requester = state.employees.find((e) => e.id === request?.employeeId);
      if (!request || !requester || request.status !== "pending") return state;
      if (approverOf(requester) !== action.byId || request.employeeId === action.byId) return state;
      return {
        ...state,
        leave: state.leave.map((l) => (l.id === action.id ? { ...l, status: action.decision, decidedBy: action.byId } : l)),
      };
    }

    case "addGoal":
      return { ...state, goals: [withProgress(action.goal), ...state.goals] };

    case "setGoalProgress":
      // A goal with a to-do list keeps its automatic percentage.
      return {
        ...state,
        goals: state.goals.map((g) =>
          g.id === action.id && g.tasks.length === 0 ? { ...g, progress: Math.min(100, Math.max(0, action.progress)) } : g,
        ),
      };

    case "toggleGoalTask":
      return changeGoal(state, action.goalId, (g) => ({ ...g, tasks: g.tasks.map((t) => (t.id === action.taskId ? { ...t, done: !t.done } : t)) }));

    case "addGoalTask":
      return changeGoal(state, action.goalId, (g) => ({ ...g, tasks: [...g.tasks, action.task] }));

    case "removeGoalTask":
      return changeGoal(state, action.goalId, (g) => ({ ...g, tasks: g.tasks.filter((t) => t.id !== action.taskId) }));

    case "addGoalComment":
      return changeGoal(state, action.goalId, (g) => ({ ...g, comments: [action.comment, ...g.comments] }));

    case "addReviewComment":
      return {
        ...state,
        reviews: state.reviews.map((rv) => (rv.id === action.reviewId ? { ...rv, comments: [action.comment, ...rv.comments] } : rv)),
      };

    case "addTraining":
      return { ...state, training: [action.training, ...state.training] };

    case "updateTraining":
      return { ...state, training: state.training.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)) };

    case "advanceReview":
      return {
        ...state,
        reviews: state.reviews.map((r) => {
          if (r.id !== action.id) return r;
          if (r.stage === "self-review") return { ...r, stage: "manager-review" };
          if (r.stage === "manager-review" && action.score !== undefined) {
            return { ...r, stage: "completed", score: action.score, reviewDate: action.reviewDate ?? null, approvedBy: action.approvedBy ?? null };
          }
          return r;
        }),
      };

    case "completeTraining":
      return {
        ...state,
        training: state.training.map((t) =>
          t.id === action.id && t.status !== "completed" && t.status !== "cancelled" ? { ...t, status: "completed", completedOn: action.date } : t,
        ),
      };

  }
}
