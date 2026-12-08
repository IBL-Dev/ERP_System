"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { LOGIN_COPY, ROUTES } from "@/common/const";
import type { LoginErrors, LoginValues, LoginVariant } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { signIn } from "@/features/session/authApi";
import { loginErrorMessage } from "../errors";
import { validateLogin } from "../validation";

export function LoginForm({ variant = "user" }: { variant?: LoginVariant }) {
  const router = useRouter();
  const copy = LOGIN_COPY[variant];
  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [errors, setErrors] = useState<LoginErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // blocks a second submit before React re-renders
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const update = (field: keyof LoginValues) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const found = validateLogin(values);
    setErrors(found);
    setFormError(null);
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await signIn(values.email, values.password);
      router.push(ROUTES.home); // stays disabled while the page changes
    } catch (error) {
      setFormError(loginErrorMessage(error));
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-md border border-line bg-panel p-6 shadow-sm"
    >
      <h1 className="text-lg font-semibold">{copy.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">{copy.hint}</p>

      <div className={formError ? "mt-4" : undefined}>
        <Notice tone="danger">{formError}</Notice>
      </div>

      <div className="mt-6 space-y-4">
        <TextField
          ref={emailRef}
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          readOnly={submitting}
          value={values.email}
          onChange={update("email")}
          error={errors.email}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          readOnly={submitting}
          value={values.password}
          onChange={update("password")}
          error={errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="mr-1 grid h-7 w-7 place-items-center rounded text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M4 4l16 16" />}
              </svg>
            </button>
          }
        />
      </div>

      <div className="mt-6 sm:pl-[8rem]">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? copy.submitting : copy.submit}
        </Button>
      </div>
    </form>
  );
}
