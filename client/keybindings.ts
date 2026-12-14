/**
 * Single source of truth for keyboard shortcuts. The controller dispatches
 * from these tables and the toolbar, hint line and shortcut sheet render from
 * them, so what the UI advertises is what the keyboard does.
 *
 * Letters follow Excalidraw / tldraw: v select, h hand, r box, a arrow,
 * l line, p (or d) draw, t text, e erase. Digits 1-7 pick tools in toolbar
 * order; alt+digit still works for muscle memory from older asciiflow.
 */
import { ToolMode } from "#asciiflow/client/store";

export interface ToolBinding {
  mode: ToolMode;
  label: string;
  testId: string;
  /** Primary key, shown in the toolbar. Lowercase, matched case-sensitively. */
  key: string;
  /** Extra keys that also select the tool (not shown in the toolbar). */
  aliases?: string[];
  /** Digit shortcut, if any. */
  digit?: string;
  color: string;
  /** What to tell the user while this tool is active. `[x]` renders as a key. */
  hint: string;
}

export const TOOLS: ToolBinding[] = [
  {
    mode: ToolMode.HAND,
    label: "hand",
    testId: "tool-hand",
    key: "h",
    color: "var(--color-text)",
    hint: "drag to pan · [scroll] pans · [mod+scroll] zooms",
  },
  {
    mode: ToolMode.SELECT,
    label: "select",
    testId: "tool-select---move",
    key: "v",
    digit: "1",
    color: "var(--color-success)",
    hint: "drag to select or move · drag a corner to resize · [enter] type into a box · [del] erase",
  },
  {
    mode: ToolMode.BOX,
    label: "box",
    testId: "tool-boxes",
    key: "r",
    aliases: ["b"],
    digit: "2",
    color: "var(--color-cyan)",
    hint: "drag corner to corner · double-click a box to type in it",
  },
  {
    mode: ToolMode.ARROWS,
    label: "arrow",
    testId: "tool-arrow",
    key: "a",
    digit: "3",
    color: "var(--color-purple)",
    hint: "drag start to end · [shift] flips the bend · [s] toggles snapping",
  },
  {
    mode: ToolMode.LINES,
    label: "line",
    testId: "tool-line",
    key: "l",
    digit: "4",
    color: "var(--color-accent)",
    hint: "drag start to end · [shift] flips the bend · [s] toggles snapping",
  },
  {
    mode: ToolMode.FREEFORM,
    label: "draw",
    testId: "tool-freeform",
    key: "p",
    aliases: ["d"],
    digit: "5",
    color: "var(--color-orange)",
    hint: "drag to draw · any non-tool key sets the brush",
  },
  {
    mode: ToolMode.TEXT,
    label: "text",
    testId: "tool-text",
    key: "t",
    digit: "6",
    color: "var(--color-warning)",
    hint: "click, then type · [enter] commit · [shift+enter] newline · [esc] done",
  },
  {
    mode: ToolMode.ERASE,
    label: "erase",
    testId: "tool-erase",
    key: "e",
    digit: "7",
    color: "var(--color-danger)",
    hint: "drag a rectangle to erase it",
  },
];

/** Tool for a bare (unmodified) key press, by `KeyboardEvent.key`. */
export function toolForKey(key: string): ToolBinding | undefined {
  return TOOLS.find(
    (t) => t.key === key || t.aliases?.includes(key) || t.digit === key
  );
}

/** Tool for alt+digit, by `KeyboardEvent.code` (alt changes `key` on macOS). */
export function toolForDigitCode(code: string): ToolBinding | undefined {
  const match = /^(?:Digit|Numpad)(\d)$/.exec(code);
  return match ? TOOLS.find((t) => t.digit === match[1]) : undefined;
}

export function toolFor(mode: ToolMode): ToolBinding | undefined {
  return TOOLS.find((t) => t.mode === mode);
}

// ---------------------------------------------------------------------------
// Shortcut sheet
// ---------------------------------------------------------------------------

/**
 * A row in the shortcut sheet. `keys` lists alternatives; each alternative is
 * a chord written like "mod+shift+z". "mod" renders as cmd or ctrl.
 */
export interface ShortcutRow {
  keys: string[];
  action: string;
}

export interface ShortcutSection {
  title: string;
  rows: ShortcutRow[];
}

export const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    title: "tools",
    rows: TOOLS.map((t) => ({
      keys: [t.key, ...(t.digit ? [t.digit] : [])],
      action: t.label,
    })),
  },
  {
    title: "edit",
    rows: [
      { keys: ["mod+z"], action: "undo" },
      { keys: ["mod+shift+z", "mod+y"], action: "redo" },
      { keys: ["mod+c", "mod+x", "mod+v"], action: "copy / cut / paste" },
      { keys: ["del", "backspace"], action: "erase selection" },
      { keys: ["enter"], action: "type into selected box" },
      { keys: ["dblclick"], action: "type into box" },
      { keys: ["esc"], action: "stop typing / deselect" },
      { keys: ["s"], action: "toggle snapping" },
      { keys: ["shift+s"], action: "cycle box shadow" },
      { keys: ["shift+b"], action: "cycle box border" },
    ],
  },
  {
    title: "view",
    rows: [
      { keys: ["space+drag", "middle-drag"], action: "pan" },
      { keys: ["scroll"], action: "pan" },
      { keys: ["mod+scroll"], action: "zoom" },
      { keys: ["mod+=", "mod+-"], action: "zoom in / out" },
      { keys: ["mod+0"], action: "reset zoom" },
      { keys: ["shift+1"], action: "recenter" },
      { keys: ["mod+'"], action: "toggle grid" },
      { keys: ["alt+shift+d"], action: "toggle dark mode" },
      { keys: ["?"], action: "this sheet" },
    ],
  },
];

export function isMac() {
  return (
    typeof navigator !== "undefined" &&
    navigator.platform.toLowerCase().startsWith("mac")
  );
}

/** Render a chord for display: "mod+z" → "cmd+z" on macOS, "ctrl+z" elsewhere. */
export function displayChord(chord: string) {
  return chord.replace(/\bmod\b/g, isMac() ? "cmd" : "ctrl");
}
