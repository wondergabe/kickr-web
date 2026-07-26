"use client";

import { useFormStatus } from "react-dom";
import { logout } from "@/app/cms/login/actions";
import { Button } from "@/components/ui/Button";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="sm" disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}

// The CMS's own sign-out control — a form around the CMS's logout action, not
// the portal's. The portal's SignOutButton (src/app/admin/SignOutButton.tsx)
// redirects to /login; this one redirects to /cms/login, so signing out of
// the CMS never lands the operator on the portal's door.
export function SignOutButton() {
  return (
    <form action={logout}>
      <SubmitButton />
    </form>
  );
}
