import { Box } from "#asciiflow/client/common";
import { AbstractDrawFunction } from "#asciiflow/client/draw/function";
import { Layer } from "#asciiflow/client/layer";
import { store, IModifierKeys } from "#asciiflow/client/store";
import { Vector } from "#asciiflow/client/vector";

export class DrawText extends AbstractDrawFunction {
  public currentPosition: Vector;
  private textLayer: Layer;
  private newLineAlignment: Vector;

  start(position: Vector) {
    this.currentPosition = position;
    this.newLineAlignment = position;
    if (!this.textLayer) {
      this.textLayer = new Layer();
    }
    store.currentCanvas.setScratchLayer(this.textLayer);
    store.currentCanvas.setSelection(new Box(position, position));
  }

  /**
   * Put the cursor inside `box`, ready to type a label: after the last line of
   * existing text if there is any, otherwise on the middle row, indented one.
   */
  startInBox(box: Box) {
    const committed = store.currentCanvas.committed;
    const left = box.left() + 1;
    const right = box.right() - 1;
    let lastText: Vector = null;
    for (let y = box.top() + 1; y <= box.bottom() - 1; y++) {
      for (let x = left; x <= right; x++) {
        const value = committed.get(new Vector(x, y));
        if (value && value !== " ") lastText = new Vector(x, y);
      }
    }
    if (lastText) {
      // Continue that line; newlines align with where its text starts.
      let x = lastText.x;
      while (x > left && committed.get(new Vector(x - 1, lastText.y)) && committed.get(new Vector(x - 1, lastText.y)) !== " ") x--;
      this.start(new Vector(x, lastText.y));
      this.currentPosition = lastText.right();
    } else {
      const indent = right - left >= 2 ? 1 : 0;
      const row = box.top() + Math.max(1, Math.floor((box.bottom() - box.top()) / 2));
      this.start(new Vector(left + indent, row));
    }
    store.currentCanvas.setSelection(new Box(this.currentPosition, this.currentPosition));
  }

  getCursor() {
    return "text";
  }

  handleKey(value: string, modifierKeys: IModifierKeys) {
    if (!this.currentPosition) {
      return;
    }
    let newLayer = new Layer();
    if (!!this.textLayer) {
      [newLayer] = newLayer.apply(this.textLayer);
    }
    this.textLayer = newLayer;

    // Handle special characters.
    if (value.startsWith("<") && value.endsWith(">")) {
      if (value === "<enter>") {
        if (modifierKeys.shift || modifierKeys.ctrl || modifierKeys.meta) {
          this.currentPosition = new Vector(
            this.newLineAlignment.x,
            this.currentPosition.y + 1
          );
        } else {
          store.currentCanvas.commitScratch();
          this.textLayer = null;
        }
      }
      if (value === "<backspace>") {
        this.currentPosition = this.currentPosition.left();
        // Write a space instead of deleting, so it overwrites committed text underneath.
        this.textLayer.set(this.currentPosition, " ");
        store.currentCanvas.setScratchLayer(this.textLayer);
      }
      if (value === "<left>") {
        this.currentPosition = this.currentPosition.left();
      }
      if (value === "<right>") {
        this.currentPosition = this.currentPosition.right();
      }
      if (value === "<up>") {
        this.currentPosition = this.currentPosition.up();
      }
      if (value === "<down>") {
        this.currentPosition = this.currentPosition.down();
      }
      store.currentCanvas.setSelection(
        new Box(this.currentPosition, this.currentPosition)
      );
      return;
    }

    // Add the new text to the layer and move to the right.
    this.textLayer.set(this.currentPosition, value);
    this.currentPosition = this.currentPosition.right();
    store.currentCanvas.setScratchLayer(this.textLayer);
    store.currentCanvas.setSelection(
      new Box(this.currentPosition, this.currentPosition)
    );
  }

  /**
   * Commit any pending text and drop the cursor. Runs on tool switch and on
   * Escape; with no cursor, single-key tool shortcuts work again.
   */
  cleanup() {
    if (!!this.textLayer) {
      store.currentCanvas.commitScratch();
      this.textLayer = null;
    }
    if (this.currentPosition) {
      this.currentPosition = null;
      store.currentCanvas.clearSelection();
    }
  }
}
