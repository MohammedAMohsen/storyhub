import { cn } from "@/lib/cn";
import type { PointerState } from "./pointerState";

/**
 * The hand in the demonstrations — an arrow that becomes an I-beam over text.
 *
 * Drawn with a light fill and a dark outline so it stays legible on either
 * theme and on either surface without checking which one it is over. The
 * arrow is not mirrored in Arabic: a cursor is a cursor.
 *
 * Positioned by `transform` and animated by the `.demo-pointer` transition in
 * landing.css, so a trip from a word to a toolbar button is one composited
 * move with a soft landing.
 */
export function DemoPointer({ state }: { state: PointerState }) {
  const { x, y, shape, visible, clickKey, pressing, fast } = state;

  return (
    <>
      <div
        aria-hidden="true"
        className={cn("demo-pointer", fast && "demo-pointer-fast", !visible && "opacity-0")}
        style={{ transform: `translate(${x}px, ${y}px)` }}
      >
        <div className={cn(pressing && "demo-pointer-press")}>
          {shape === "arrow" ? (
            <svg width="20" height="22" viewBox="0 0 20 22" fill="none">
              <path
                d="M2.5 1.5 L2.5 17.5 L6.6 13.7 L9.4 20 L12.4 18.7 L9.7 12.6 L15.5 12.2 Z"
                fill="#f6f8f9"
                stroke="#0f1719"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              width="14"
              height="22"
              viewBox="0 0 14 22"
              fill="none"
              className="-translate-x-1/2 -translate-y-1/2"
            >
              <path
                d="M3 2 H6 M8 2 H11 M7 2 V20 M3 20 H6 M8 20 H11"
                stroke="#f6f8f9"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M3 2 H6 M8 2 H11 M7 2 V20 M3 20 H6 M8 20 H11"
                stroke="#0f1719"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </div>

      {clickKey > 0 && (
        <span
          key={clickKey}
          aria-hidden="true"
          className="demo-click-ring"
          style={{ left: x, top: y }}
        />
      )}
    </>
  );
}
