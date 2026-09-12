import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

const LEVELS = [
  { key: "weak", tone: "bg-danger" },
  { key: "fair", tone: "bg-warning" },
  { key: "good", tone: "bg-accent" },
  { key: "strong", tone: "bg-success" },
] as const;

/** A length-and-variety heuristic — indicative only, never a substitute for the
 *  server-side validators Django already runs. */
function score(value: string): number {
  if (!value) return -1;
  let points = 0;
  if (value.length >= 8) points++;
  if (value.length >= 12) points++;
  if (/[^A-Za-z0-9]/.test(value)) points++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value)) points++;
  return Math.min(points, LEVELS.length - 1);
}

export function PasswordStrength({ value }: { value: string }) {
  const { t } = useTranslation();
  const level = score(value);
  if (level < 0) return null;

  const current = LEVELS[level];

  return (
    <div className="mt-2">
      <div className="flex gap-1" aria-hidden="true">
        {LEVELS.map((_, index) => (
          <span
            key={index}
            className={cn(
              "h-1 flex-1 rounded-full",
              index <= level ? current.tone : "bg-surface-muted"
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-caption text-ink-muted" aria-live="polite">
        {t(`auth.strength.${current.key}`)}
      </p>
    </div>
  );
}
