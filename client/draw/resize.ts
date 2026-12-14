import { BorderStyle, familyOf } from "#asciiflow/client/characters";
import { Box } from "#asciiflow/client/common";
import { drawBox, SHADE_CHARACTERS } from "#asciiflow/client/draw/box";
import { Layer, LayerView } from "#asciiflow/client/layer";
import { snap } from "#asciiflow/client/snap";
import { Vector } from "#asciiflow/client/vector";

/** Which sides of the box follow the pointer. */
export interface ResizeHandle {
  left: boolean;
  right: boolean;
  top: boolean;
  bottom: boolean;
}

/**
 * The resize handle at `position` on `box`'s border: corners move two sides
 * and edges one. Null if the position isn't on the border.
 */
export function resizeHandleAt(box: Box, position: Vector): ResizeHandle | null {
  const handle = {
    left: position.x === box.left(),
    right: position.x === box.right(),
    top: position.y === box.top(),
    bottom: position.y === box.bottom(),
  };
  const onX = handle.left || handle.right;
  const onY = handle.top || handle.bottom;
  const insideX = position.x >= box.left() && position.x <= box.right();
  const insideY = position.y >= box.top() && position.y <= box.bottom();
  if (!(onX && insideY) && !(onY && insideX)) {
    return null;
  }
  return handle;
}

export function isCornerHandle(handle: ResizeHandle) {
  return (handle.left || handle.right) && (handle.top || handle.bottom);
}

export function resizeCursor(handle: ResizeHandle) {
  if (isCornerHandle(handle)) {
    return (handle.left && handle.top) || (handle.right && handle.bottom)
      ? "nwse-resize"
      : "nesw-resize";
  }
  return handle.left || handle.right ? "ew-resize" : "ns-resize";
}

/**
 * Resize a box by dragging a corner or an edge. The box keeps its border
 * style and drop shadow; text inside stays where it is; lines that still touch
 * the new border are re-joined by snapping.
 */
export class BoxResize {
  private readonly shadow: string;
  private readonly style: BorderStyle;

  constructor(
    private readonly committed: Layer,
    private readonly box: Box,
    private readonly handle: ResizeHandle,
    private readonly grabbed: Vector,
    private readonly snapEnabled: boolean
  ) {
    this.style = familyOf(committed.get(box.topLeft()));
    const shadowProbe = committed.get(
      new Vector(box.right() + 1, box.bottom())
    );
    this.shadow = SHADE_CHARACTERS.has(shadowProbe) ? shadowProbe : "";
  }

  /** The resized box for a pointer at `position`. Never collapses or flips. */
  resized(position: Vector): Box {
    const d = position.subtract(this.grabbed);
    let left = this.box.left();
    let right = this.box.right();
    let top = this.box.top();
    let bottom = this.box.bottom();
    if (this.handle.left) left = Math.min(left + d.x, right - 1);
    if (this.handle.right) right = Math.max(right + d.x, left + 1);
    if (this.handle.top) top = Math.min(top + d.y, bottom - 1);
    if (this.handle.bottom) bottom = Math.max(bottom + d.y, top + 1);
    return new Box(new Vector(left, top), new Vector(right, bottom));
  }

  /** Scratch layer that turns the old box into the resized one. */
  layerFor(position: Vector): Layer {
    const layer = new Layer();
    const old = this.box;
    // Erase the old border...
    for (let x = old.left(); x <= old.right(); x++) {
      layer.set(new Vector(x, old.top()), "");
      layer.set(new Vector(x, old.bottom()), "");
    }
    for (let y = old.top(); y <= old.bottom(); y++) {
      layer.set(new Vector(old.left(), y), "");
      layer.set(new Vector(old.right(), y), "");
    }
    // ...and its shadow.
    if (this.shadow) {
      for (let y = old.top() + 1; y <= old.bottom() + 1; y++) {
        this.eraseShadow(layer, new Vector(old.right() + 1, y));
      }
      for (let x = old.left() + 1; x <= old.right(); x++) {
        this.eraseShadow(layer, new Vector(x, old.bottom() + 1));
      }
    }

    const base = new LayerView([this.committed, layer]);
    const box = drawBox(this.resized(position), this.style, this.shadow, base);
    layer.setFrom(box);
    if (this.snapEnabled) {
      // Snap against the canvas minus the old box, so we join real lines
      // rather than the border we just erased.
      const [withoutOld] = this.committed.apply(eraseOnly(layer, box));
      layer.setFrom(snap(box, withoutOld));
    }
    return layer;
  }

  private eraseShadow(layer: Layer, p: Vector) {
    if (this.committed.get(p) === this.shadow) {
      layer.set(p, "");
    }
  }
}

/** The erase cells of `layer` that `drawn` doesn't overwrite. */
function eraseOnly(layer: Layer, drawn: Layer) {
  const out = new Layer();
  for (const key of layer.keys()) {
    if (layer.get(key) === "" && !drawn.has(key)) {
      out.set(key, "");
    }
  }
  return out;
}
