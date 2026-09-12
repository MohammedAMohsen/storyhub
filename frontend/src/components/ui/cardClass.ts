import { cn } from "@/lib/cn";

/** The card surface as a class string, for when the card must be another element. */
export function cardClass({ interactive }: { interactive?: boolean } = {}) {
  return cn(
    "rounded-lg border border-border bg-surface",
    interactive &&
      "transition-colors duration-150 hover:border-border-strong hover:bg-surface-subtle/40"
  );
}
