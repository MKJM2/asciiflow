// Must be first import: shims localStorage and window for Node.js.
import "#asciiflow/testing/test_setup";

import {
  DrawingId,
  store,
  ToolMode,
  useAppStore,
} from "#asciiflow/client/store/index";
import { textToLayer } from "#asciiflow/client/text_utils";
import { Vector } from "#asciiflow/client/vector";
import { assert } from "chai";

function reset() {
  localStorage.clear();
  useAppStore.setState(
    {
      route: DrawingId.local(null),
      selectedToolMode: ToolMode.LINES,
      freeformCharacter: "x",
      altPressed: false,
      currentCursor: "default",
      modifierKeys: {},
      unicode: true,
      controlsOpen: true,
      fileControlsOpen: true,
      editControlsOpen: true,
      helpControlsOpen: true,
      exportConfig: {},
      localDrawingIds: [],
      darkMode: false,
      showHints: true,
      snapEnabled: true,
      boxBorder: "light",
      boxShadow: "",
      panel: null,
      canvasVersion: 0,
    },
    true
  );
}

describe("DrawLine onto an existing line", () => {
  beforeEach(reset);

  it("forms a T when a vertical line ends on a horizontal line", () => {
    store.currentCanvas.committed = textToLayer("───"); // (0..2, 0)
    const tool = store.currentTool; // lineTool
    tool.start(new Vector(1, -2), {});
    tool.move(new Vector(1, 0), {}); // draw down onto the middle
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(1, 0)), "┴");
  });

  it("forms a T when a horizontal line ends on a vertical line", () => {
    store.currentCanvas.committed = textToLayer(["│", "│", "│"].join("\n")); // (0, 0..2)
    const tool = store.currentTool;
    tool.start(new Vector(-2, 1), {});
    tool.move(new Vector(0, 1), {}); // draw right onto the middle
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(0, 1)), "┤");
  });
});

describe("Arrow autosnap", () => {
  beforeEach(() => {
    reset();
    store.setToolMode(ToolMode.ARROWS);
  });

  // Box spanning (4,0)-(8,4).
  const BOX = ["    ┌───┐", "    │   │", "    │   │", "    │   │", "    └───┘"].join("\n");

  it("ends an arrow dropped inside a box just outside the facing edge", () => {
    store.currentCanvas.committed = textToLayer(BOX);
    const tool = store.currentTool;
    tool.start(new Vector(0, 0), {});
    tool.move(new Vector(6, 2), {}); // dropped in the middle of the box
    tool.end();
    const c = store.currentCanvas.committed;
    assert.equal(c.get(new Vector(3, 2)), "►"); // head touches the left edge
    assert.equal(c.get(new Vector(4, 2)), "│"); // border untouched
    assert.equal(c.get(new Vector(6, 2)), undefined); // nothing inside
  });

  it("enters from the top when coming from above", () => {
    store.currentCanvas.committed = textToLayer("\n\n\n" + BOX);
    const tool = store.currentTool;
    tool.start(new Vector(6, 0), {});
    tool.move(new Vector(6, 5), {});
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(6, 2)), "▼");
    assert.equal(store.currentCanvas.committed.get(new Vector(6, 3)), "─");
  });

  it("is disabled by the snap toggle", () => {
    store.currentCanvas.committed = textToLayer(BOX);
    store.setSnapEnabled(false);
    const tool = store.currentTool;
    tool.start(new Vector(0, 2), {});
    tool.move(new Vector(6, 2), {});
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(6, 2)), "►");
  });
});
