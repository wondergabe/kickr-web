/*
 * Password policy for manager sign-up. Kept in one pure module so the live
 * checklist in the form and the server-side guard in the action enforce exactly
 * the same rules — and so it matches the Supabase project's password requirement
 * ("Lowercase, uppercase letters, digits and symbols"). If they ever drift, the
 * user hits a Supabase `weak_password` error instead of our friendly message.
 */

export const PASSWORD_MIN_LENGTH = 8;

export interface PasswordRule {
  /** Shown in the live checklist. */
  label: string;
  /** Short noun phrase used to compose the "your password needs …" message. */
  missing: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    missing: `at least ${PASSWORD_MIN_LENGTH} characters`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH,
  },
  {
    label: "An uppercase letter",
    missing: "an uppercase letter",
    test: (p) => /[A-Z]/.test(p),
  },
  {
    label: "A lowercase letter",
    missing: "a lowercase letter",
    test: (p) => /[a-z]/.test(p),
  },
  { label: "A number", missing: "a number", test: (p) => /[0-9]/.test(p) },
  {
    label: "A symbol",
    missing: "a symbol",
    // Anything that isn't a letter or digit — matches Supabase's symbol class.
    test: (p) => /[^A-Za-z0-9]/.test(p),
  },
];

/**
 * Returns a friendly, actionable message naming everything the password is still
 * missing, or `null` if it satisfies every rule.
 */
export function describePasswordProblem(password: string): string | null {
  const missing = PASSWORD_RULES.filter((r) => !r.test(password)).map(
    (r) => r.missing,
  );
  if (missing.length === 0) return null;

  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;
  return `Your password needs ${list}.`;
}
