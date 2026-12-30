"use client";

import { useActionState } from "react";
import { register, type AuthState } from "@/app/(auth)/actions";
import { PolicyLink } from "@/components/auth/policy-link";
import { Field, FormMessage, SubmitButton } from "@/components/auth/form-parts";

export function RegisterForm() {
  const [state, formAction] = useActionState<AuthState, FormData>(
    register,
    null
  );

  return (
    <form action={formAction} className="space-y-5">
      <FormMessage error={state?.error} />
      {/* React 19 resets the form once the action resolves; the action echoes
          these back so a rejected sign-up doesn't cost a full retype. */}
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        placeholder="Dr. Anita Persaud"
        defaultValue={state?.values?.fullName}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        defaultValue={state?.values?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
      />
      {/* Native, not the shadcn Checkbox: that one restores its first-mount
          state on form reset, so a rejected sign-up would untick it. */}
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="agreement"
          required
          defaultChecked={state?.values?.agreement === "on"}
          className="mt-1 size-4 shrink-0 accent-primary"
        />
        <span>
          I am 18 or over and I agree to the{" "}
          <PolicyLink href="/terms">terms of use</PolicyLink>. I have read the{" "}
          <PolicyLink href="/privacy">privacy policy</PolicyLink>.
        </span>
      </label>
      {/* Never ticked for them: the privacy policy promises they must ask. */}
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="newGuides"
          defaultChecked={state?.values?.newGuides === "on"}
          className="mt-1 size-4 shrink-0 accent-primary"
        />
        <span>Email me when you publish a new exam guide (optional).</span>
      </label>
      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}
