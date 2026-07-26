"use client";

import { useActionState } from "react";
import { login, type CmsLoginState } from "@/app/cms/login/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";

const initialState: CmsLoginState = {};

// No "forgot password" link and no "create an account" link here — the CMS
// has a single operator account, and recovery for it is done by the owner
// through the Supabase dashboard, not self-service (see spec §5.3).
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
              placeholder="you@getkickr.com"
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
    </Card>
  );
}
