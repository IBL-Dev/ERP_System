"use client";

import { useState, type FormEvent } from "react";
import { PANEL_CLASS, REVIEW_META, REVIEW_STAGES, SCORE_MAX, SCORE_MIN } from "@/common/const";
import type { Review } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatDate, todayIso } from "@/lib/date";
import { useHr } from "../HrProvider";
import { fullName } from "../utils";
import { CommentThread } from "./CommentThread";
import { EmployeeIdLookup } from "./EmployeeIdLookup";
import { EmployeeLink } from "./EmployeeLink";

/** Whole number from 0 to 100, or null when the text is not a valid score. */
const parseScore = (text: string): number | null => {
  const n = Number(text);
  return text.trim() !== "" && Number.isInteger(n) && n >= SCORE_MIN && n <= SCORE_MAX ? n : null;
};

function ReviewAction({ review }: { review: Review }) {
  const { advanceReview } = useHr();
  const [score, setScore] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (review.stage === "self-review") {
    return (
      <div>
        <Button size="sm" variant="secondary" onClick={async () => setError(await advanceReview(review.id))}>Submit self-review</Button>
        {error ? <p role="alert" className="mt-1 text-xs text-danger">{error}</p> : null}
      </div>
    );
  }
  if (review.stage === "manager-review") {
    const complete = async () => {
      const value = parseScore(score);
      if (value === null) return setError(`Enter a whole score from ${SCORE_MIN} to ${SCORE_MAX}.`);
      setError(await advanceReview(review.id, value));
    };
    return (
      <div>
        <div className="flex items-center gap-2">
          <label htmlFor={`score-${review.id}`} className="sr-only">Score</label>
          <Input
            id={`score-${review.id}`}
            type="number"
            min={SCORE_MIN}
            max={SCORE_MAX}
            step={1}
            controlSize="sm"
            fullWidth={false}
            placeholder={`Score (${SCORE_MIN}-${SCORE_MAX})`}
            value={score}
            onChange={(e) => setScore(e.target.value)}
            invalid={Boolean(error)}
            className="w-36 tabular-nums"
          />
          <Button size="sm" onClick={complete}>Complete review</Button>
        </div>
        {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
      </div>
    );
  }
  return <span className="text-sm text-ink-muted">Review complete</span>;
}

function ReviewCard({ review }: { review: Review }) {
  const { addReviewComment } = useHr();
  return (
    <Panel className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <EmployeeLink id={review.employeeId} showTitle />
          <p className="mt-1 text-xs text-ink-muted">
            {review.cycle}. Reviewer: <EmployeeLinkInline id={review.reviewerId} />
            {review.reviewDate && <> · Reviewed {formatDate(review.reviewDate)}</>}
            {review.approvedBy && <> · Approved by <EmployeeLinkInline id={review.approvedBy} /></>}
          </p>
        </div>
        <div className="text-right">
          <StatusBadge meta={REVIEW_META[review.stage]} />
          {review.score !== null && <p className="mt-1 text-sm font-medium">Score {review.score} of {SCORE_MAX}</p>}
        </div>
      </div>

      <ReviewAction review={review} />

      <div>
        <h4 className="mb-2 text-sm font-semibold">Comments</h4>
        <CommentThread
          label={`review ${review.id}`}
          comments={review.comments}
          onAdd={(text) => addReviewComment(review.id, text)}
          placeholder="Write a comment on this review"
        />
      </div>
    </Panel>
  );
}

function EmployeeLinkInline({ id }: { id: string }) {
  const { employeesById } = useHr();
  return <>{employeesById[id] ? fullName(employeesById[id]) : id}</>;
}

function NewReviewForm({ onSaved, onCancel }: { onSaved: (message: string) => void; onCancel: () => void }) {
  const { employeesById, addReview, meId, meName, canApprove } = useHr();
  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState("");
  const [score, setScore] = useState("");
  const [comment, setComment] = useState("");
  const [reviewDate, setReviewDate] = useState(todayIso());
  const [approvedBy, setApprovedBy] = useState("");
  const [errors, setErrors] = useState<{ employee?: string; period?: string; score?: string; date?: string; approver?: string }>({});

  const subject = employeesById[employeeId.trim().toUpperCase()];
  const approverOptions = canApprove && subject && subject.id !== meId ? [{ value: meId, label: meName }] : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!employeeId.trim()) found.employee = "Enter the employee ID.";
    else if (!subject) found.employee = "No employee has this ID.";
    if (!period.trim()) found.period = "Enter the review period, such as H2 2026.";
    const value = parseScore(score);
    if (value === null) found.score = `Enter a whole score from ${SCORE_MIN} to ${SCORE_MAX}.`;
    if (!reviewDate) found.date = "Choose the review date.";
    else if (reviewDate > todayIso()) found.date = "The review date cannot be in the future.";
    if (!approvedBy) found.approver = "Choose who approved this review.";
    setErrors(found);
    if (Object.keys(found).length || !subject || value === null) return;

    const message = await addReview({ employeeId: subject.id, period, score: value, comment, reviewDate, approvedBy });
    if (message) return setErrors({ employee: message });
    onSaved(`Review saved for ${fullName(subject)}.`);
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">Record performance review</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <EmployeeIdLookup idPrefix="rv-emp" value={employeeId} onChange={(v) => { setEmployeeId(v); setApprovedBy(""); }} error={errors.employee} />
        <Field label="Review period" htmlFor="rv-period" error={errors.period}>
          <Input id="rv-period" value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="H2 2026" invalid={Boolean(errors.period)} />
        </Field>
        <Field label={`Score (${SCORE_MIN}-${SCORE_MAX})`} htmlFor="rv-score" error={errors.score}>
          <Input id="rv-score" type="number" min={SCORE_MIN} max={SCORE_MAX} step={1} value={score} onChange={(e) => setScore(e.target.value)} invalid={Boolean(errors.score)} className="tabular-nums" />
        </Field>
        <Field label="Review date" htmlFor="rv-date" error={errors.date}>
          <Input id="rv-date" type="date" max={todayIso()} value={reviewDate} onChange={(e) => setReviewDate(e.target.value)} invalid={Boolean(errors.date)} />
        </Field>
        <Field label="Approved by" htmlFor="rv-approver" error={errors.approver}>
          <Select id="rv-approver" value={approvedBy} options={[{ value: "", label: "Choose approver" }, ...approverOptions]} onChange={setApprovedBy} />
        </Field>
        <div className="sm:col-span-2 xl:col-span-3">
          <Field label="Comment" htmlFor="rv-comment">
            <Input id="rv-comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Save review</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function ReviewsView() {
  const { reviews } = useHr();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title="Performance reviews"
        code="HR06"
        description={`Each review moves from the employee's self-review to the manager's score (${SCORE_MIN} to ${SCORE_MAX}). The Head of HR approves reviews. Add comments at any stage to record feedback.`}
        actions={!adding && <Button onClick={() => { setNotice(null); setAdding(true); }}>Record review</Button>}
      />

      <Notice>{notice}</Notice>
      {adding && (
        <NewReviewForm
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setNotice(message);
            setAdding(false);
          }}
        />
      )}

      <StatGrid columns={3}>
        {REVIEW_STAGES.map((stage) => (
          <StatTile key={stage} label={REVIEW_META[stage].label} value={reviews.filter((r) => r.stage === stage).length} />
        ))}
      </StatGrid>

      {reviews.length === 0 ? (
        <p className="text-sm text-ink-muted">No reviews in this cycle.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </div>
      )}
    </>
  );
}
