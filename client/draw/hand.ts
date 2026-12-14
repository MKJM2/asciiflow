import { AbstractDrawFunction } from "#asciiflow/client/draw/function";

/**
 * Hand tool. Dragging pans the canvas; the controller routes pointer input to
 * a pan instead of calling start/move/end, so this only supplies the cursor.
 */
export class DrawHand extends AbstractDrawFunction {
  getCursor() {
    return "grab";
  }
}
