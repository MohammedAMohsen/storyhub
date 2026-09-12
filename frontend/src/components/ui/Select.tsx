import * as RadixSelect from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
}

/**
 * A native <select> renders its list with the operating system's own styling —
 * the blue highlight and system font can't be themed at all. This is the same
 * control rebuilt so the open list belongs to the app.
 */
export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  className,
  ...aria
}: SelectProps) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange}>
      <RadixSelect.Trigger
        {...aria}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-border bg-surface-subtle px-3 text-body text-ink",
          "transition-colors duration-150 hover:border-border-strong",
          "focus:bg-surface focus-visible:border-accent",
          "data-[placeholder]:text-ink-muted aria-[invalid=true]:border-danger",
          className
        )}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <RadixSelect.Icon>
          <ChevronDown size={16} aria-hidden="true" className="text-ink-muted" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          style={{ zIndex: "var(--z-dropdown)" }}
          className="max-h-72 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-border bg-surface p-1 shadow-md data-[state=open]:animate-scale-in"
        >
          <RadixSelect.Viewport>
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                className={cn(
                  "flex cursor-pointer select-none items-center gap-2 rounded-md px-3 py-2 text-body-sm outline-none transition-colors duration-150",
                  "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink",
                  "data-[state=checked]:font-semibold data-[state=checked]:text-accent-on-subtle"
                )}
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="ms-auto">
                  <Check size={15} aria-hidden="true" className="text-accent" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
