"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { signup, type SignUpState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { PasswordChecklist } from "./PasswordChecklist";

const initialState: SignUpState = {};

export function SignUpForm({ returnTo }: { returnTo: string }) {
  const [state, formAction, pending] = useActionState(signup, initialState);
  const [password, setPassword] = useState("");

  if (state.confirmEmail) {
    return (
      <Card as="div" className="p-6 text-center sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight">
          Check your inbox
        </h2>
        <p className="mt-2 text-muted">
          We sent a confirmation link to{" "}
          <span className="font-medium text-foreground">
            {state.confirmEmail}
          </span>
          . Click it to activate your account, then sign in.
        </p>
        <Button href="/login" variant="secondary" size="md" className="mt-6">
          Go to sign in
        </Button>
      </Card>
    );
  }

  return (
    <Card as="div" className="p-6 sm:p-8">
      <form action={formAction}>
        <input type="hidden" name="returnTo" value={returnTo} />
        <div className="grid gap-4">
          <Field label="Work email" required>
            <Input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@venue.com"
            />
          </Field>
          <Field label="Password" required>
            <Input
              name="password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby="password-rules"
            />
            <div id="password-rules">
              <PasswordChecklist password={password} />
            </div>
          </Field>
        </div>

        {state.error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending} className="mt-6 w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
