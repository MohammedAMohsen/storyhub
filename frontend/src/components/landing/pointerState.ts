/** The state that drives `DemoPointer`. Kept out of the component file so that
    file exports components only and keeps fast refresh. */
type PointerShape = "arrow" | "beam";

export interface PointerState {
  /** Stage-relative coordinates of the hotspot — the arrow's tip, or the
      centre of the I-beam. */
  x: number;
  y: number;
  shape: PointerShape;
  visible: boolean;
  /** Bumped on every click; the ring re-plays on change. */
  clickKey: number;
  /** True for the few frames around a press, for the squeeze animation. */
  pressing: boolean;
  /** Short easing, for keeping up with a selection being dragged out. */
  fast?: boolean;
}

export const POINTER_HIDDEN: PointerState = {
  x: 0,
  y: 0,
  shape: "arrow",
  visible: false,
  clickKey: 0,
  pressing: false,
};
