import { createContext, useContext, useState, useSyncExternalStore } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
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

/**
 * On a phone a sub-menu cannot open beside the menu, so it opens *inside*
 * it: the content is replaced by the sub-menu's page, with a back row at the
 * top — the way a phone's settings drill down. `push` shows a page, `pop`
 * returns. The state lives in the content, which Radix unmounts on close,
 * so a reopened menu always starts at the top level.
 */
const DrillContext = createContext<{
  push: (page: React.ReactNode) => void;
  pop: () => void;
} | null>(null);

/** Lives inside the Radix content, which is unmounted on close — so the
 *  page state cannot outlive the menu: reopening always starts at the top. */
function DrillFrame({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<React.ReactNode>(null);
  const drill = { push: setPage, pop: () => setPage(null) };
  return (
    <DrillContext.Provider value={drill}>
      {page ? (
        <div key="page" className="animate-fade-in">
          {page}
        </div>
      ) : (
        children
      )}
    </DrillContext.Provider>
  );
}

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
        <DrillFrame>{children}</DrillFrame>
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

/** A nested panel — used so theme and language stay one click away without
 *  spilling every option into the top level of the account menu. Wide screens
 *  only: on a phone a side panel has nowhere to open, so `MenuChoice` draws
 *  the options inside the row instead. */
export function MenuSub({
  trigger,
  children,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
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

export interface MenuChoiceOption<T extends string> {
  value: T;
  /** The full name, shown in the side panel on wide screens. */
  label: string;
  icon?: LucideIcon;
}

/**
 * One setting with a few values — the theme, the language.
 *
 * Wide screens: a side panel listing the values with the current one ticked.
 * Phones: the same row and the same list, but the list opens as a page
 * inside the menu (see `DrillContext`), with a back row above it, because a
 * side panel has nowhere to open on a narrow screen.
 */
export function MenuChoice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: React.ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: MenuChoiceOption<T>[];
}) {
  const narrow = useNarrowScreen();
  const drill = useContext(DrillContext);

  const list = (
    <DropdownMenu.RadioGroup value={value} onValueChange={(next) => onChange(next as T)}>
      {options.map(({ value: option, label: name, icon: Icon }) => (
        <DropdownMenu.RadioItem
          key={option}
          value={option}
          className={cn(
            item,
            "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink"
          )}
        >
          {Icon && <Icon size={16} aria-hidden="true" />}
          <span className="flex-1 text-start">{name}</span>
          <DropdownMenu.ItemIndicator>
            <Check size={15} aria-hidden="true" className="text-accent" />
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );

  if (narrow && drill) {
    const page = (
      <>
        <DropdownMenu.Item
          onSelect={(event) => {
            event.preventDefault();
            drill.pop();
          }}
          className={cn(item, "font-semibold text-ink data-[highlighted]:bg-surface-subtle")}
        >
          <ChevronLeft size={16} aria-hidden="true" className="rtl:rotate-180" />
          {label}
        </DropdownMenu.Item>
        <DropdownMenu.Separator className="my-1 h-px bg-border" />
        {list}
      </>
    );
    return (
      <DropdownMenu.Item
        onSelect={(event) => {
          event.preventDefault();
          drill.push(page);
        }}
        className={cn(item, "text-ink-secondary data-[highlighted]:bg-surface-subtle data-[highlighted]:text-ink")}
      >
        {label}
        <ChevronRight size={15} aria-hidden="true" className="ms-auto rtl:rotate-180" />
      </DropdownMenu.Item>
    );
  }

  return <MenuSub trigger={label}>{list}</MenuSub>;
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
