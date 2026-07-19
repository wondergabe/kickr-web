"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  requestPasswordReset,
  type ForgotPasswordState,
} from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";

const initialState: ForgotPasswordState = {};

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordReset,
    initialState,
  );

  if (state.sent) {
    return (
      <Card as="div" className="p-6 text-center sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight">Check your inbox</h2>
        <p className="mt-2 text-muted">
          If that email has an account, we&rsquo;ve sent a link to reset your
          password. It expires shortly, so use it soon.
        </p>
        <Button href="/login" variant="secondary" size="md" className="mt-6">
          Back to sign in
        </Button>
      </Card>
    );
  }

  return (
    <Card as="div" className="p-6 sm:p-8">
      <form action={formAction}>
        <Field label="Email" required>
          <Input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@venue.com"
          />
        </Field>

        {state.error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending} className="mt-6 w-full">
          {pending ? "Sending…" : "Send reset link"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
