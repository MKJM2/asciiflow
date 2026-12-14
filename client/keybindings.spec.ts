// Must be first import: shims localStorage and window for Node.js.
import "#asciiflow/testing/test_setup";

import { connect, disconnect } from "#asciiflow/client/characters";
import { Direction } from "#asciiflow/client/direction";
import {
  SHORTCUT_SECTIONS,
  TOOLS,
  toolForDigitCode,
  toolForKey,
} from "#asciiflow/client/keybindings";
import { ToolMode } from "#asciiflow/client/store/index";
import { assert } from "chai";

describe("keybindings", () => {
  it("uses Excalidraw/tldraw letters", () => {
    assert.equal(toolForKey("v").mode, ToolMode.SELECT);
    assert.equal(toolForKey("h").mode, ToolMode.HAND);
    assert.equal(toolForKey("r").mode, ToolMode.BOX);
    assert.equal(toolForKey("a").mode, ToolMode.ARROWS);
    assert.equal(toolForKey("l").mode, ToolMode.LINES);
    assert.equal(toolForKey("p").mode, ToolMode.FREEFORM);
    assert.equal(toolForKey("d").mode, ToolMode.FREEFORM);
    assert.equal(toolForKey("t").mode, ToolMode.TEXT);
    assert.equal(toolForKey("e").mode, ToolMode.ERASE);
  });

  it("is case-sensitive so shift+letter stays free for the brush", () => {
    assert.isUndefined(toolForKey("R"));
    assert.isUndefined(toolForKey("x"));
  });

  it("maps digits and alt+digit codes to the same tools", () => {
    for (const tool of TOOLS.filter((t) => t.digit)) {
      assert.equal(toolForKey(tool.digit), tool);
      assert.equal(toolForDigitCode(`Digit${tool.digit}`), tool);
    }
  });

  it("has no duplicate bare keys", () => {
    const keys = TOOLS.flatMap((t) => [t.key, ...(t.aliases ?? []), t.digit].filter(Boolean));
    assert.equal(new Set(keys).size, keys.length);
  });

  it("lists every tool in the shortcut sheet", () => {
    const tools = SHORTCUT_SECTIONS.find((s) => s.title === "tools");
    assert.equal(tools.rows.length, TOOLS.length);
  });
});

describe("border families", () => {
  it("connects within a family", () => {
    assert.equal(connect("═", Direction.DOWN), "╦");
    assert.equal(connect("╔", Direction.UP), "╠");
    assert.equal(connect("━", Direction.UP), "┻");
    assert.equal(disconnect("╬", Direction.UP), "╦");
  });

  it("falls back to light glyphs for rounded junctions", () => {
    assert.equal(connect("╭", Direction.UP), "├");
  });

  it("keeps the original light behaviour", () => {
    assert.equal(connect("─", Direction.UP), "┴");
    assert.equal(connect("┌", Direction.LEFT), "┬");
    assert.equal(disconnect("┼", Direction.LEFT), "├");
    assert.equal(disconnect("┌", Direction.DOWN), "┌");
    assert.throws(() => connect("►", Direction.RIGHT));
  });
});
