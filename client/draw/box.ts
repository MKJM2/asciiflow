import { Box } from "#asciiflow/client/common";
import { BorderStyle, styledGlyph } from "#asciiflow/client/characters";
import { Direction } from "#asciiflow/client/direction";
import { AbstractDrawFunction } from "#asciiflow/client/draw/function";
import { Layer } from "#asciiflow/client/layer";
import { snap } from "#asciiflow/client/snap";
import { store } from "#asciiflow/client/store";
import { Vector } from "#asciiflow/client/vector";

export class DrawBox extends AbstractDrawFunction {
  private startPosition: Vector;

  start(position: Vector) {
    this.startPosition = position;
  }

  move(position: Vector) {
    const layer = drawBox(
      new Box(this.startPosition, position),
      store.boxBorder,
      store.boxShadow,
      store.currentCanvas.committed
    );

    // Connect the box to any adjacent lines/boxes (and tidy the junctions),
    // the same way the line tool snaps.
    if (store.snapEnabled) {
      layer.setFrom(snap(layer, store.currentCanvas.committed));
    }

    store.currentCanvas.setScratchLayer(layer);
  }

  end() {
    store.currentCanvas.commitScratch();
  }

  getCursor() {
    return "crosshair";
  }
}

const { UP, DOWN, LEFT, RIGHT } = Direction;

/** Shade characters a shadow may be drawn with (and may overwrite). */
export const SHADE_CHARACTERS = new Set(["░", "▒", "▓", "█"]);

/**
 * Draw a box in the given border style, optionally with a DOS-style drop
 * shadow one cell right and down. The shadow never overwrites existing
 * drawing on `committed` (other than older shadow).
 */
export function drawBox(
  box: Box,
  style: BorderStyle,
  shadow: string,
  committed?: { get(position: Vector): string }
): Layer {
  const layer = new Layer();
  const g = (...dirs: Direction[]) => styledGlyph(dirs, style);

  if (box.right() != box.left()) {
    for (let x = box.left(); x <= box.right(); x++) {
      layer.set(new Vector(x, box.top()), g(LEFT, RIGHT));
      layer.set(new Vector(x, box.bottom()), g(LEFT, RIGHT));
    }
  }
  if (box.top() != box.bottom()) {
    for (let y = box.top(); y <= box.bottom(); y++) {
      layer.set(new Vector(box.left(), y), g(UP, DOWN));
      layer.set(new Vector(box.right(), y), g(UP, DOWN));
    }
  }

  const isRealBox = box.left() != box.right() && box.top() != box.bottom();
  if (isRealBox) {
    layer.set(box.topLeft(), g(DOWN, RIGHT));
    layer.set(box.topRight(), g(DOWN, LEFT));
    layer.set(box.bottomRight(), g(UP, LEFT));
    layer.set(box.bottomLeft(), g(UP, RIGHT));
  }

  if (isRealBox && shadow) {
    const free = (p: Vector) => {
      const value = committed?.get(p);
      return !value || value === " " || SHADE_CHARACTERS.has(value);
    };
    for (let y = box.top() + 1; y <= box.bottom() + 1; y++) {
      const p = new Vector(box.right() + 1, y);
      if (free(p)) layer.set(p, shadow);
    }
    for (let x = box.left() + 1; x <= box.right(); x++) {
      const p = new Vector(x, box.bottom() + 1);
      if (free(p)) layer.set(p, shadow);
    }
  }
  return layer;
}
