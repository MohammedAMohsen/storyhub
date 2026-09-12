import { useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

interface TagsInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTagLength?: number;
  /** How many tags the field will accept. Mirrors the API's own cap. */
  maxTags?: number;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

/**
 * Tags live inside the field rather than in a list underneath it, so the
 * control reads as one object and the chips stay next to what created them.
 */
export function TagsInput({
  value,
  onChange,
  placeholder,
  maxTagLength = 30,
  maxTags = 10,
  id,
  ...aria
}: TagsInputProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const full = value.length >= maxTags;

  function commit() {
    const tag = draft.trim().toLowerCase();
    if (!tag) return;
    // The API refuses more than `maxTags`, and it refuses them at submit time —
    // after the whole story has been written. Stopping at the eleventh tag here
    // turns a lost draft into a full field.
    if (full) {
      setDraft("");
      return;
    }
    if (!value.includes(tag)) onChange([...value, tag.slice(0, maxTagLength)]);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commit();
      return;
    }
    // Backspace on an empty field removes the last chip, as every tag field does.
    if (event.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2 py-1.5",
        "transition-colors duration-150 hover:border-border-strong",
        "focus-within:border-accent focus-within:bg-surface"
      )}
    >
      {value.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full bg-accent-subtle px-2 py-0.5 text-caption text-accent-on-subtle"
        >
          <bdi>#{tag}</bdi>
          <button
            type="button"
            aria-label={`${t("common.delete")} ${tag}`}
            onClick={(event) => {
              event.stopPropagation();
              onChange(value.filter((item) => item !== tag));
            }}
            className="-me-0.5 rounded-full p-0.5 transition-colors duration-150 hover:text-danger"
          >
            <X size={11} aria-hidden="true" />
          </button>
        </span>
      ))}

      {/* Kept mounted when full rather than removed: it stays focusable, so
          Backspace can still take the last tag back off. */}
      <input
        {...aria}
        id={id}
        ref={inputRef}
        value={draft}
        readOnly={full}
        maxLength={maxTagLength}
        placeholder={value.length === 0 ? placeholder : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commit}
        className="min-w-[10ch] flex-1 bg-transparent text-body-sm text-ink placeholder:text-ink-muted"
      />
    </div>
  );
}
