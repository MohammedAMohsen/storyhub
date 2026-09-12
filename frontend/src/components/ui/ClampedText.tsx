import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

interface ClampedTextProps {
  children: ReactNode;
  /** Lines shown before the text is cut off. */
  lines?: 2 | 3;
  className?: string;
}

/**
 * Shows the first couple of lines and reveals the rest on request. The toggle
 * only appears when the text actually overflows, which can only be known by
 * measuring the rendered element — a long bio and a short one are the same
 * string type, and the answer depends on the font, the width and the language.
 */
export function ClampedText({ children, lines = 2, className }: ClampedTextProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      // Only meaningful while clamped; once expanded the heights always match.
      if (expanded) return;
      setOverflows(element.scrollHeight > element.clientHeight + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // Measuring the DOM is the one thing that cannot be derived while rendering,
    // so this state genuinely has to come from an effect.
     
  }, [children, expanded]);

  return (
    <div className="flex flex-col items-start gap-1">
      <p
        ref={ref}
        dir="auto"
        className={cn(!expanded && (lines === 2 ? "line-clamp-2" : "line-clamp-3"), className)}
      >
        {children}
      </p>

      {(overflows || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="text-caption font-semibold text-accent transition-colors duration-150 hover:text-accent-hover"
        >
          {expanded ? t("common.showLess") : t("common.showMore")}
        </button>
      )}
    </div>
  );
}
