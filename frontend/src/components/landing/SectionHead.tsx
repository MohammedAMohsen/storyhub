import { cn } from "@/lib/cn";
import { Reveal } from "./Reveal";

/**
 * Every section opens the same way, which is what makes the page feel written
 * rather than assembled: an eyebrow, a heading, one sentence, and a hairline
 * that fades out at both ends. The three lines arrive 80ms apart — far enough
 * to read as a sequence, close enough not to read as a queue.
 */
export function SectionHead({
  eyebrow,
  title,
  body,
  className,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto max-w-[46ch] text-center", className)}>
      <Reveal>
        <span className="inline-flex items-center gap-2 text-label uppercase tracking-[0.18em] text-accent">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          {eyebrow}
        </span>
      </Reveal>

      <Reveal delay={80}>
        <h2 className="mt-4 font-display text-h1 text-balance text-ink">
          {title}
        </h2>
      </Reveal>

      {body && (
        <Reveal delay={160}>
          <p className="mt-4 text-body leading-relaxed text-pretty text-ink-muted">
            {body}
          </p>
        </Reveal>
      )}

      <Reveal delay={220}>
        <hr className="soft-rule mx-auto mt-8 w-40" />
      </Reveal>
    </div>
  );
}
