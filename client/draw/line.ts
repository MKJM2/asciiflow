import {
  connect,
  connectable,
  connects,
  disconnect,
} from "#asciiflow/client/characters";
import { Box } from "#asciiflow/client/common";
import { UNICODE } from "#asciiflow/client/constants";
import { findBox } from "#asciiflow/client/draw/entity";
import { Direction } from "#asciiflow/client/direction";
import { AbstractDrawFunction } from "#asciiflow/client/draw/function";
import { line } from "#asciiflow/client/draw/utils";
import { Layer, LayerView } from "#asciiflow/client/layer";
import { cellContext } from "#asciiflow/client/render_layer";
import { snap } from "#asciiflow/client/snap";
import { IModifierKeys, store } from "#asciiflow/client/store";
import { Vector } from "#asciiflow/client/vector";

export class DrawLine extends AbstractDrawFunction {
  private startPosition: Vector;
  private endPosition: Vector;

  constructor(private isArrow: boolean) {
    super();
  }

  start(position: Vector, modifierKeys: IModifierKeys) {
    this.startPosition = position;
    this.endPosition = position;
    this.draw(modifierKeys);
  }

  move(position: Vector, modifierKeys: IModifierKeys) {
    this.endPosition = position;
    this.draw(modifierKeys);
  }

  draw(modifierKeys: IModifierKeys) {
    if (!this.startPosition || !this.endPosition) {
      return;
    }
    const layer = new Layer();
    const userEnd = this.endPosition;
    const attach = this.isArrow && store.snapEnabled
      ? snapArrowEnd(store.currentCanvas.committed, this.startPosition, userEnd)
      : null;
    if (attach) {
      this.endPosition = attach.end;
    }
    // Try to infer line orientation.
    const characters = UNICODE;
    const startContext = cellContext(
      this.startPosition,
      store.currentCanvas.committed
    );
    const endContext = cellContext(
      this.endPosition,
      store.currentCanvas.committed
    );

    const horizontalStart =
      (startContext.up && startContext.down) ||
      (startContext.leftup && startContext.leftdown) ||
      (startContext.rightup && startContext.rightdown);

    const verticalEnd =
      (endContext.left && endContext.right) ||
      (endContext.leftup && endContext.rightup) ||
      (endContext.leftdown && endContext.rightdown);

    const horizontalFirst = attach
      ? attach.horizontalFirst
      : (horizontalStart || verticalEnd) !==
        (modifierKeys.ctrl || modifierKeys.shift);

    layer.setFrom(line(this.startPosition, this.endPosition, horizontalFirst));

    if (this.isArrow) {
      layer.set(
        this.endPosition,
        (() => {
          if (this.endPosition.x === this.startPosition.x) {
            return this.endPosition.y < this.startPosition.y
              ? characters.arrowUp
              : characters.arrowDown;
          }
          if (this.endPosition.y === this.startPosition.y) {
            return this.endPosition.x < this.startPosition.x
              ? characters.arrowLeft
              : characters.arrowRight;
          }
          if (horizontalFirst) {
            return this.endPosition.y < this.startPosition.y
              ? characters.arrowUp
              : characters.arrowDown;
          } else {
            return this.endPosition.x > this.startPosition.x
              ? characters.arrowRight
              : characters.arrowLeft;
          }
        })()
      );
    }
    // Start or end characters may not just be lines, if adjacent cells have any incoming connections
    // then we connect to them, and then remove any unnecessary connections (if possible).
    const combined = new LayerView([store.currentCanvas.committed, layer]);
    for (const position of this.isArrow
      ? [this.startPosition]
      : [this.startPosition, this.endPosition]) {
      const incomingConnections = Direction.ALL.filter(
        (direction) =>
          connects(
            combined.get(position.add(direction)),
            direction.opposite()
          ) && connectable(layer.get(position), direction)
      );
      layer.set(position, connect(layer.get(position), incomingConnections));
      layer.set(
        position,
        disconnect(
          layer.get(position),
          Direction.ALL.filter(
            (direction) => !incomingConnections.includes(direction)
          )
        )
      );
    }

    if (store.snapEnabled) {
      layer.setFrom(snap(layer, store.currentCanvas.committed));
    }

    store.currentCanvas.setScratchLayer(layer);
    // Keep the raw pointer position so the next move re-evaluates the snap.
    this.endPosition = userEnd;
  }

  end() {
    store.currentCanvas.commitScratch();
    this.startPosition = null;
    this.endPosition = null;
  }

  handleKey(_: string, modifierKeys: IModifierKeys) {
    this.draw(modifierKeys);
  }

  getCursor() {
    return "crosshair";
  }
}

/**
 * Arrow autosnap: if the arrow would end on or inside a box, end it just
 * outside the box edge facing the start, with the last segment perpendicular
 * to that edge so the head points into the box. Returns null when there's no
 * box under the end, or when the start is inside the same box.
 */
export function snapArrowEnd(
  committed: Layer,
  start: Vector,
  end: Vector
): { end: Vector; horizontalFirst: boolean; box: Box } | null {
  const box = findBox(committed, end);
  if (!box || box.contains(start)) {
    return null;
  }
  const clamp = (v: number, lo: number, hi: number) =>
    hi < lo ? Math.round((lo + hi) / 2) : Math.max(lo, Math.min(hi, v));
  const y = clamp(end.y, box.top() + 1, box.bottom() - 1);
  const x = clamp(end.x, box.left() + 1, box.right() - 1);
  if (start.x < box.left()) {
    return { end: new Vector(box.left() - 1, y), horizontalFirst: false, box };
  }
  if (start.x > box.right()) {
    return { end: new Vector(box.right() + 1, y), horizontalFirst: false, box };
  }
  if (start.y < box.top()) {
    return { end: new Vector(x, box.top() - 1), horizontalFirst: true, box };
  }
  return { end: new Vector(x, box.bottom() + 1), horizontalFirst: true, box };
}
