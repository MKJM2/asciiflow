import { UNICODE } from "#asciiflow/client/constants";
import { Direction } from "#asciiflow/client/direction";

/**
 * Line glyph families. Each family maps a set of connected directions (keyed
 * UDLR as "1"/"0") to its glyph. "light" is the original asciiflow set and the
 * fallback when a family lacks a glyph (rounded only has its own corners).
 */
export type BorderStyle = "light" | "rounded" | "double" | "heavy";

export const BORDER_STYLES: BorderStyle[] = ["light", "rounded", "double", "heavy"];

// prettier-ignore
const FAMILY_GLYPHS: Record<BorderStyle, Record<string, string>> = {
  //        UD    LR    DR    DL    UL    UR    DLR   ULR   UDL   UDR   UDLR
  light:   { "1100": "│", "0011": "─", "0101": "┌", "0110": "┐", "1010": "┘", "1001": "└", "0111": "┬", "1011": "┴", "1110": "┤", "1101": "├", "1111": "┼" },
  rounded: { "0101": "╭", "0110": "╮", "1010": "╯", "1001": "╰" },
  double:  { "1100": "║", "0011": "═", "0101": "╔", "0110": "╗", "1010": "╝", "1001": "╚", "0111": "╦", "1011": "╩", "1110": "╣", "1101": "╠", "1111": "╬" },
  heavy:   { "1100": "┃", "0011": "━", "0101": "┏", "0110": "┓", "1010": "┛", "1001": "┗", "0111": "┳", "1011": "┻", "1110": "┫", "1101": "┣", "1111": "╋" },
};

const DIRECTION_ORDER = [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT];

function directionKey(dirs: Iterable<Direction>): string {
  const set = new Set(dirs);
  return DIRECTION_ORDER.map((d) => (set.has(d) ? "1" : "0")).join("");
}

function keyDirections(key: string): Direction[] {
  return DIRECTION_ORDER.filter((_, i) => key[i] === "1");
}

const FAMILY_OF = new Map<string, BorderStyle>();
for (const style of BORDER_STYLES) {
  for (const glyph of Object.values(FAMILY_GLYPHS[style])) {
    if (!FAMILY_OF.has(glyph)) FAMILY_OF.set(glyph, style);
  }
}

/** The border family a glyph belongs to (light for anything else). */
export function familyOf(value: string): BorderStyle {
  return FAMILY_OF.get(value) ?? "light";
}

/** Glyph for exactly `dirs` in `style`, falling back to light; null if none. */
export function styledGlyph(
  dirs: Iterable<Direction>,
  style: BorderStyle = "light"
): string | null {
  const key = directionKey(dirs);
  return FAMILY_GLYPHS[style][key] ?? FAMILY_GLYPHS.light[key] ?? null;
}

const ARROW_GLYPHS = ["◄", "►", "▲", "▼"];

export const BOX_DRAWING_VALUES = new Set([
  ...BORDER_STYLES.flatMap((style) => Object.values(FAMILY_GLYPHS[style])),
  ...ARROW_GLYPHS,
]);

interface IBoxDrawingCharacterInfo {
  connections: Set<Direction>;
  connectables: Set<Direction>;
}

const BOX_DRAWING_INFO: { [key: string]: IBoxDrawingCharacterInfo } = {};
for (const style of BORDER_STYLES) {
  for (const [key, glyph] of Object.entries(FAMILY_GLYPHS[style])) {
    BOX_DRAWING_INFO[glyph] = {
      connections: new Set(keyDirections(key)),
      connectables: new Set(Direction.ALL),
    };
  }
}
BOX_DRAWING_INFO["◄"] = { connections: new Set([Direction.RIGHT]), connectables: new Set([Direction.RIGHT]) };
BOX_DRAWING_INFO["►"] = { connections: new Set([Direction.LEFT]), connectables: new Set([Direction.LEFT]) };
BOX_DRAWING_INFO["▲"] = { connections: new Set([Direction.DOWN]), connectables: new Set([Direction.DOWN]) };
BOX_DRAWING_INFO["▼"] = { connections: new Set([Direction.UP]), connectables: new Set([Direction.UP]) };

export function connectsDown(value: string): boolean {
  return BOX_DRAWING_INFO[value]?.connections.has(Direction.DOWN);
}

export function connectsUp(value: string): boolean {
  return BOX_DRAWING_INFO[value]?.connections.has(Direction.UP);
}

export function connectsLeft(value: string): boolean {
  return BOX_DRAWING_INFO[value]?.connections.has(Direction.LEFT);
}

export function connectsRight(value: string): boolean {
  return BOX_DRAWING_INFO[value]?.connections.has(Direction.RIGHT);
}

export function isBoxDrawing(value: string): boolean {
  return BOX_DRAWING_VALUES.has(value);
}

export function isArrow(value: string): boolean {
  return (
    value === UNICODE.arrowLeft ||
    value === UNICODE.arrowRight ||
    value === UNICODE.arrowUp ||
    value === UNICODE.arrowDown
  );
}

export function connects(value: string, direction: Direction): boolean {
  return BOX_DRAWING_INFO[value]?.connections.has(direction);
}

export function connectable(value: string, direction: Direction): boolean {
  return BOX_DRAWING_INFO[value]?.connectables.has(direction);
}

export function connections(value: string): Set<Direction> {
  return BOX_DRAWING_INFO[value]?.connections ?? new Set();
}

/**
 * The glyph connecting exactly `dirs`, or null if there isn't a clean one.
 * With `like`, the glyph is drawn from that glyph's family (so normalising a
 * double-line box keeps it double).
 */
export function connectionGlyph(dirs: Direction[], like?: string): string | null {
  if (dirs.length < 2) return null;
  return styledGlyph(dirs, like ? familyOf(like) : "light");
}

export function connect(
  value: string,
  direction: Direction | Direction[]
): string {
  if (Array.isArray(direction)) {
    return direction.reduce(
      (value, direction) => connect(value, direction),
      value
    );
  }
  if (connects(value, direction)) {
    return value;
  }
  const glyph = isArrow(value)
    ? null
    : BOX_DRAWING_INFO[value] &&
      styledGlyph([...connections(value), direction], familyOf(value));
  if (!glyph) {
    throw new Error(`Can't connect ${value} in direction ${direction}`);
  }
  return glyph;
}

export function disconnect(
  value: string,
  direction: Direction | Direction[]
): string {
  if (Array.isArray(direction)) {
    return direction.reduce(
      (value, direction) => disconnect(value, direction),
      value
    );
  }
  if (!connects(value, direction) || isArrow(value)) {
    return value;
  }
  const remaining = [...connections(value)].filter((d) => d !== direction);
  // A single remaining direction has no glyph; that has to be OK.
  return connectionGlyph(remaining, value) ?? value;
}
