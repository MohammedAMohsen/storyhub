import { useState, useSyncExternalStore } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

/** Below this width a side panel has nowhere to open. */
const NARROW = "(max-width: 639px)";

function subscribeNarrow(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false
  );
}

/**
 * modal={false} on purpose. Radix's modal dropdown locks body scroll, and with a
 * sticky header that meant opening the account menu jumped the page to the top
 * and shifted the layout by the scrollbar width. A menu is not a dialog.
 */
export function Menu({ children, ...props }: React.ComponentProps<typeof DropdownMenu.Root>) {
  return (
    <DropdownMenu.Root modal={false} {...props}>
      {children}
    </DropdownMenu.Root>
  );
}
export function MenuTrigger(props: React.ComponentProps<typeof DropdownMenu.Trigger>) {
  return <DropdownMenu.Trigger {...props} />;
}

const panel =
  "min-w-48 max-w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-surface p-1 shadow-md data-[state=open]:animate-scale-in";

const item =
  "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-3 py-2 text-body-sm outline-none transition-colors duration-150 data-[disabled]:pointer-events-none data-[disabled]:opacity-40";

export function MenuContent({
  children,
  className,
  align = "end",
}: {
  children: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={6}
        collisionPadding={8}
        // Never taller than the room below the trigger: on a phone, with the
        // sub-panels folded inline, the account menu can run past the fold.
        style={{
          zIndex: "var(--z-dropdown)",
          maxHeight: "var(--radix-dropdown-menu-content-available-height)",
        }}
        className={cn(panel, "overflow-y-auto", className)}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export function MenuItem({
  children,
  onSelect,
  disabled,
  danger,
  className,
}: {
  children: React.ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        item,
        danger
          ? "text-danger data-[highlighted]:bg-danger-subtle"
          : "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink",
        className
      )}
    >
      {children}
    </DropdownMenu.Item>
  );
}

/**
 * A nested panel — used so theme and language stay one click away without
 * spilling every option into the top level of the account menu.
 *
 * On a narrow screen there is no side for the panel to open on: Radix flips
 * it to whichever side has more room, and on a phone neither has enough, so
 * the options ran off the edge in both text directions. Below `sm` the row
 * stays a row — same icon, same label — and tapping it unfolds the options
 * *beneath it, inside the menu*, the way a phone menu expands. The menu is
 * kept open by preventing the select; it closes when an option is chosen.
 */
export function MenuSub({
  trigger,
  children,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
  const narrow = useNarrowScreen();
  const [unfolded, setUnfolded] = useState(false);

  if (narrow) {
    return (
      <>
        <DropdownMenu.Item
          aria-expanded={unfolded}
          onSelect={(event) => {
            event.preventDefault();
            setUnfolded((open) => !open);
          }}
          className={cn(
            item,
            "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink",
            unfolded && "text-ink"
          )}
        >
          {trigger}
          {unfolded ? (
            <ChevronDown size={15} aria-hidden="true" className="ms-auto" />
          ) : (
            <ChevronRight size={15} aria-hidden="true" className="ms-auto rtl:rotate-180" />
          )}
        </DropdownMenu.Item>
        {unfolded && (
          <div className="mb-1 ms-4 border-s border-border ps-1">{children}</div>
        )}
      </>
    );
  }

  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger
        className={cn(
          item,
          "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink data-[state=open]:bg-surface-subtle"
        )}
      >
        {trigger}
        <ChevronRight size={15} aria-hidden="true" className="ms-auto rtl:rotate-180" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent
          sideOffset={4}
          collisionPadding={8}
          style={{ zIndex: "var(--z-dropdown)" }}
          className={cn(panel, "min-w-40")}
        >
          {children}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu.Label className="px-3 py-1.5 text-caption text-ink-muted">
      {children}
    </DropdownMenu.Label>
  );
}
