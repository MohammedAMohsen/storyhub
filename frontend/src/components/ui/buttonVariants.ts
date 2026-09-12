import { cva, type VariantProps } from "class-variance-authority";

/**
 * Kept out of Button.tsx so that file exports components only — a module mixing
 * components with plain values loses fast refresh for everything inside it.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        // A deep brand fill with white text, in both themes. The bright accent
        // is for text and marks, where it needs to contrast with a background;
        // as a large fill it reads neon, and ink reads as a black slab.
        primary: "bg-accent-solid text-on-accent-solid hover:brightness-110",
        secondary:
          "bg-surface text-ink border border-border hover:border-border-strong hover:bg-surface-subtle",
        ghost: "text-ink-secondary hover:bg-surface-subtle hover:text-ink",
        danger: "bg-danger text-danger-contrast hover:opacity-90",
        link: "text-accent underline underline-offset-4 hover:text-accent-hover",
      },
      size: {
        sm: "h-8 px-3 text-label",
        md: "h-10 px-4 text-label",
        lg: "h-12 px-6 text-body font-semibold",
      },
      shape: { square: "rounded-md", pill: "rounded-full" },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md", shape: "square" },
  }
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
