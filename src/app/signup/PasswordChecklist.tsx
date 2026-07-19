import { PASSWORD_RULES } from "./password";

/** Live checklist that turns each password rule green as it's satisfied. */
export function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li
            key={rule.label}
            className={
              met
                ? "flex items-center gap-1.5 text-xs text-brand-600"
                : "flex items-center gap-1.5 text-xs text-secondary"
            }
          >
            <span aria-hidden="true" className="w-3 shrink-0 text-center">
              {met ? "✓" : "•"}
            </span>
            {rule.label}
          </li>
        );
      })}
    </ul>
  );
}
