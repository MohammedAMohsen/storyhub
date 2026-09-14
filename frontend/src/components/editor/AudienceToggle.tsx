import { Globe, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { StoryVisibility } from "@/types";

/**
 * Who may read the story: everyone, or only the writer's followers.
 *
 * A two-way switch rather than a select, because a choice of two with a
 * clear default reads faster as two labelled buttons than as a closed menu.
 * It sits in the editor's publish bar, beside the buttons that make the
 * story public — that is the moment the question "for whom?" is asked — and
 * is styled like a radio group so keyboard and screen-reader users get the
 * same two options.
 */
export function AudienceToggle({
  value,
  onChange,
}: {
  value: StoryVisibility;
  onChange: (next: StoryVisibility) => void;
}) {
  const { t } = useTranslation();
  const options: { value: StoryVisibility; icon: typeof Globe; label: string }[] = [
    { value: "Public", icon: Globe, label: t("editor.audience.everyone") },
    { value: "Followers", icon: Users, label: t("editor.audience.followers") },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={t("editor.audience.label")}
      className="inline-flex shrink-0 rounded-full border border-border bg-surface p-0.5"
    >
      {options.map(({ value: option, icon: Icon, label }) => {
        const selected = option === value;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-body-sm transition-colors duration-150",
              selected
                ? "bg-accent-subtle font-semibold text-accent-on-subtle"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
