"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, type LoginState } from "@/app/login/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";

const initialState: LoginState = {};

export function LoginForm({ returnTo }: { returnTo: string }) {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <Card as="div" className="p-6 sm:p-8">
      <form action={formAction}>
        <input type="hidden" name="returnTo" value={returnTo} />
        <div className="grid gap-4">
          <Field label="Email" required>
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
              autoComplete="current-password"
              placeholder="Your password"
            />
          </Field>
          <div className="-mt-2 text-right">
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {state.error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {state.error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="mt-6 w-full"
        >
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        New here?{" "}
        <Link
          href="/signup"
          className="font-medium text-brand-600 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </Card>
  );
}
