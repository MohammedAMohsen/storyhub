import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const shared =
  [
  "w-full rounded-md border border-border bg-surface-subtle px-3 text-body text-ink",
  "placeholder:text-ink-muted transition-colors duration-150 hover:border-border-strong",
  // The one focus indicator; base.css removes the outline that used to sit on top of it.
  "focus:bg-surface focus-visible:border-accent",
  "aria-[invalid=true]:border-danger disabled:opacity-50",
].join(" ");

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(shared, "h-10", className)} {...props} />;
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(shared, "resize-y py-2.5", className)} {...props} />;
  }
);
