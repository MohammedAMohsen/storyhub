import type { ElementType, HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { cardClass } from "./cardClass";

interface CardProps extends HTMLAttributes<HTMLElement> {
  interactive?: boolean;
  as?: ElementType;
}

export function Card({ className, interactive, as: Tag = "div", ...props }: CardProps) {
  return <Tag className={cn(cardClass({ interactive }), className)} {...props} />;
}
