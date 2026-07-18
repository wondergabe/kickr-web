import { cn } from "@/lib/cn";

const control =
  "w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground " +
  "placeholder:text-muted/70 outline-none transition " +
  "focus:border-brand focus:ring-2 focus:ring-brand/30 " +
  "disabled:opacity-60";

/**
 * A labelled form control. Wraps label + input/textarea so spacing and the
 * required-asterisk convention live in one place.
 */
export function Field({
  label,
  required = false,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-medium">
        {label}
        {required && <span className="text-brand"> *</span>}
      </span>
      {children}
    </label>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, className)} {...props} />;
}
