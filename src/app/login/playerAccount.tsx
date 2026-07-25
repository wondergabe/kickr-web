import Link from "next/link";
import { APP_STORE_URL } from "@/lib/appLinks";

/**
 * Shown when correct credentials belong to an account with no facility side
 * (see `lib/auth/portalAccess.ts`). Shared by the sign-in form and by the
 * password-reset bounce, so the wording and the two ways out stay identical.
 */
export const PLAYER_ACCOUNT_MESSAGE =
  "This is a kickr player account. Players use the app — the portal is for facility managers.";

export function PlayerAccountNotice() {
  return (
    <div
      role="alert"
      className="rounded-lg border border-border bg-foreground/[0.03] px-4 py-3 text-sm"
    >
      <p>{PLAYER_ACCOUNT_MESSAGE}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
        <a
          href={APP_STORE_URL}
          className="font-medium text-brand-600 hover:underline"
        >
          Get the kickr app
        </a>
        <span aria-hidden="true">·</span>
        <Link
          href="/facilities"
          className="font-medium text-brand-600 hover:underline"
        >
          Run a facility? List it here
        </Link>
      </p>
    </div>
  );
}
