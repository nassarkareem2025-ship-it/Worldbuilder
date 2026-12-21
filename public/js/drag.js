// Pointer dragging for things placed on a map or canvas.
const CLICK_SLACK_PX = 4;

/** Follows the pointer from a pointerdown. Calls onMove(dx, dy), then onEnd(dx, dy) if it really moved. */
export function followPointer(start, { onMove, onEnd }) {
  let moved = false;
  const delta = (event) => [event.clientX - start.clientX, event.clientY - start.clientY];
  const move = (event) => {
    const [dx, dy] = delta(event);
    moved = moved || Math.hypot(dx, dy) > CLICK_SLACK_PX;
    if (moved) onMove(dx, dy);
  };
  const up = (event) => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    if (moved) onEnd(...delta(event));
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
}
