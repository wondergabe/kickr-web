"use client";

import { useFormStatus } from "react-dom";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/Button";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="sm" disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}

/** The portal's sign-out control (spec A4) — a form around the logout action. */
export function SignOutButton() {
  return (
    <form action={logout}>
      <SubmitButton />
    </form>
  );
}
