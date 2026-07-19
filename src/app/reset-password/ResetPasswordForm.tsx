"use client";

import { useActionState, useState } from "react";
import { updatePassword, type ResetPasswordState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { PasswordChecklist } from "@/app/signup/PasswordChecklist";

const initialState: ResetPasswordState = {};

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(
    updatePassword,
    initialState,
  );
  const [password, setPassword] = useState("");

  return (
    <Card as="div" className="p-6 sm:p-8">
      <form action={formAction}>
        <div className="grid gap-4">
          <Field label="New password" required>
            <Input
              name="password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby="password-rules"
            />
            <div id="password-rules">
              <PasswordChecklist password={password} />
            </div>
          </Field>
          <Field label="Confirm new password" required>
            <Input
              name="confirm"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Re-enter your new password"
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

        <Button type="submit" size="lg" disabled={pending} className="mt-6 w-full">
          {pending ? "Saving…" : "Set new password"}
        </Button>
      </form>
    </Card>
  );
}
