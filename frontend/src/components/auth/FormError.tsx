import { AlertCircle } from "lucide-react";

/** Announced to screen readers the moment a submission fails. */
export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-subtle px-3 py-2.5 text-body-sm text-danger"
    >
      <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}
