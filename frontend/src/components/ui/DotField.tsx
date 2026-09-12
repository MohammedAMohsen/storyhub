import { useEffect, useRef } from "react";

const SPACING = 20;
// The reach and the pull were both raised by half. At the old figures the
// effect lived in a hand-sized circle and read as a curiosity; at these it is
// something the whole plane visibly does when you move across it.
const INFLUENCE = 230;
const MAX_PULL = 30;
const EASE = 0.12;
const BASE_RADIUS = 1.35;
const NEAR_RADIUS = 3.1;
// Resting dots a touch brighter, so the field is a surface rather than a
// void with a trick in it.
const BASE_ALPHA = 0.3;
const NEAR_ALPHA = 1;
const REST_COLOR = "228, 235, 237";
// Falls back to the panel accent's value if the token cannot be read.
const NEAR_COLOR_FALLBACK = "76, 199, 204";

/** "r, g, b" from the `--c-panel-accent` token, so the canvas and the CSS
    around it can never drift apart. */
function nearColour(element: Element): string {
  const raw = getComputedStyle(element).getPropertyValue("--c-panel-accent").trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw)?.[1];
  if (!hex) return NEAR_COLOR_FALLBACK;
  const n = parseInt(hex, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

interface Dot {
  /** Home position — the dot always eases back to it. */
  ox: number;
  oy: number;
  x: number;
  y: number;
}

/** An expanding ring left behind by a click. */
interface Ripple {
  x: number;
  y: number;
  radius: number;
}

const RIPPLE_SPEED = 4.2;
const RIPPLE_MAX = 260;

/**
 * The magnetic dot field from v1: dots within reach of the pointer are drawn
 * toward it, most strongly the nearest, and brighten as they gather. A click
 * sends two rings spreading outward. The loop parks itself once the pointer
 * leaves and everything has settled, so an idle sign-in page costs nothing.
 */
export function DotField({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const near = nearColour(parent);

    let dots: Dot[] = [];
    let ripples: Ripple[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let running = false;
    const pointer = { x: -9999, y: -9999, inside: false };

    function build() {
      const rect = parent!.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(ratio, 0, 0, ratio, 0, 0);

      dots = [];
      // Inset by half a step so the grid reads as a field, not a tiled edge.
      for (let y = SPACING / 2; y < height; y += SPACING) {
        for (let x = SPACING / 2; x < width; x += SPACING) {
          dots.push({ ox: x, oy: y, x, y });
        }
      }
    }

    function paint() {
      context!.clearRect(0, 0, width, height);

      for (const dot of dots) {
        let targetX = dot.ox;
        let targetY = dot.oy;
        let nearness = 0;

        if (pointer.inside) {
          const dx = pointer.x - dot.ox;
          const dy = pointer.y - dot.oy;
          const distance = Math.hypot(dx, dy);
          if (distance < INFLUENCE && distance > 0.001) {
            // Squared falloff: the pull collapses quickly with distance, so the
            // cluster stays tight around the cursor instead of shifting the grid.
            nearness = (1 - distance / INFLUENCE) ** 2;
            targetX = dot.ox + (dx / distance) * MAX_PULL * nearness;
            targetY = dot.oy + (dy / distance) * MAX_PULL * nearness;
          }
        }

        dot.x += (targetX - dot.x) * EASE;
        dot.y += (targetY - dot.y) * EASE;

        const radius = BASE_RADIUS + (NEAR_RADIUS - BASE_RADIUS) * nearness;
        const alpha = BASE_ALPHA + (NEAR_ALPHA - BASE_ALPHA) * nearness;
        const colour = nearness > 0.3 ? near : REST_COLOR;

        context!.beginPath();
        context!.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
        context!.fillStyle = `rgba(${colour}, ${alpha})`;
        context!.fill();
      }

      // Rings spreading from a click: they widen, thin out and fade.
      for (const ripple of ripples) {
        if (ripple.radius <= 0) continue;
        const progress = ripple.radius / RIPPLE_MAX;
        context!.beginPath();
        context!.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        context!.strokeStyle = `rgba(${near}, ${(1 - progress) * 0.5})`;
        context!.lineWidth = Math.max(0.5, 1.6 * (1 - progress));
        context!.stroke();
      }
    }

    function advanceRipples() {
      if (ripples.length === 0) return;
      for (const ripple of ripples) ripple.radius += RIPPLE_SPEED;
      ripples = ripples.filter((ripple) => ripple.radius < RIPPLE_MAX);
    }

    function settled() {
      if (pointer.inside || ripples.length > 0) return false;
      return dots.every(
        (dot) => Math.abs(dot.x - dot.ox) < 0.05 && Math.abs(dot.y - dot.oy) < 0.05
      );
    }

    function loop() {
      advanceRipples();
      paint();
      if (settled()) {
        running = false;
        frame = 0;
        ripples = [];
        // Snap the last sub-pixel drift away so the resting grid is exact.
        for (const dot of dots) {
          dot.x = dot.ox;
          dot.y = dot.oy;
        }
        paint();
        return;
      }
      frame = requestAnimationFrame(loop);
    }

    function wake() {
      if (running || reduced) return;
      running = true;
      frame = requestAnimationFrame(loop);
    }

    function onPointerMove(event: PointerEvent) {
      const rect = parent!.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.inside = true;
      wake();
    }

    function onPointerLeave() {
      pointer.inside = false;
      wake();
    }

    function onPointerDown(event: PointerEvent) {
      const rect = parent!.getBoundingClientRect();
      // Two rings a little apart read as a pulse rather than a single circle.
      ripples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, radius: 0 });
      ripples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, radius: -26 });
      wake();
    }

    const observer = new ResizeObserver(() => {
      build();
      paint();
    });

    build();
    paint();
    observer.observe(parent);

    if (!reduced) {
      parent.addEventListener("pointermove", onPointerMove);
      parent.addEventListener("pointerleave", onPointerLeave);
      parent.addEventListener("pointerdown", onPointerDown);
    }

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      parent.removeEventListener("pointermove", onPointerMove);
      parent.removeEventListener("pointerleave", onPointerLeave);
      parent.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
