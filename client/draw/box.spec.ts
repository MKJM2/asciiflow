// Must be first import: shims localStorage and window for Node.js.
import "#asciiflow/testing/test_setup";

import {
  DrawingId,
  store,
  ToolMode,
  useAppStore,
} from "#asciiflow/client/store/index";
import { layerToText, textToLayer } from "#asciiflow/client/text_utils";
import { Vector } from "#asciiflow/client/vector";
import { assert } from "chai";

function reset() {
  localStorage.clear();
  useAppStore.setState(
    {
      route: DrawingId.local(null),
      selectedToolMode: ToolMode.BOX,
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

describe("DrawBox snapping", () => {
  beforeEach(reset);

  it("draws a clean box when nothing is adjacent", () => {
    const tool = store.currentTool; // boxTool
    tool.start(new Vector(0, 0), {});
    tool.move(new Vector(2, 2), {});
    tool.end();
    const c = store.currentCanvas.committed;
    assert.equal(c.get(new Vector(0, 0)), "┌");
    assert.equal(c.get(new Vector(2, 0)), "┐");
    assert.equal(c.get(new Vector(0, 2)), "└");
    assert.equal(c.get(new Vector(2, 2)), "┘");
  });

  it("connects to a line that terminates on an edge", () => {
    store.currentCanvas.committed = textToLayer("\n──"); // ─ at (0,1),(1,1)
    const tool = store.currentTool;
    tool.start(new Vector(2, 0), {});
    tool.move(new Vector(4, 2), {}); // box (2,0)-(4,2); left edge at x=2
    tool.end();
    const c = store.currentCanvas.committed;
    assert.equal(c.get(new Vector(2, 1)), "┤"); // edge became a junction
    assert.equal(c.get(new Vector(1, 1)), "─"); // line still there, connected
  });
});

describe("DrawBox styles", () => {
  beforeEach(() => {
    reset();
    store.currentCanvas.committed = textToLayer("");
  });

  function drawn(style: string, shadow = "") {
    store.setBoxBorder(style as any);
    store.setBoxShadow(shadow);
    const tool = store.currentTool;
    tool.start(new Vector(0, 0), {});
    tool.move(new Vector(3, 2), {});
    tool.end();
    return layerToText(store.currentCanvas.committed);
  }

  it("draws double, heavy and rounded borders", () => {
    assert.equal(drawn("double"), "╔══╗\n║  ║\n╚══╝");
    store.currentCanvas.committed = textToLayer("");
    assert.equal(drawn("heavy"), "┏━━┓\n┃  ┃\n┗━━┛");
    store.currentCanvas.committed = textToLayer("");
    assert.equal(drawn("rounded"), "╭──╮\n│  │\n╰──╯");
  });

  it("draws a DOS-style drop shadow right and below", () => {
    assert.equal(drawn("light", "▒"), "┌──┐ \n│  │▒\n└──┘▒\n ▒▒▒▒");
  });

  it("does not let the shadow overwrite existing drawing", () => {
    store.currentCanvas.committed = textToLayer("    \n    x");
    assert.equal(drawn("light", "█"), "┌──┐ \n│  │x\n└──┘█\n ████");
  });

  it("tidies junctions in the box's own family", () => {
    // A light line ending on a double box's edge makes a double junction.
    store.currentCanvas.committed = textToLayer("\n──");
    store.setBoxBorder("double");
    const tool = store.currentTool;
    tool.start(new Vector(2, 0), {});
    tool.move(new Vector(4, 2), {});
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(2, 1)), "╣");
  });

  it("skips junction snapping when snapping is off", () => {
    store.currentCanvas.committed = textToLayer("\n──");
    store.setSnapEnabled(false);
    const tool = store.currentTool;
    tool.start(new Vector(2, 0), {});
    tool.move(new Vector(4, 2), {});
    tool.end();
    assert.equal(store.currentCanvas.committed.get(new Vector(2, 1)), "│");
  });
});
