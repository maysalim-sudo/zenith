// Where a menu goes: at the mouse, or turned round when it wouldn't fit. Pure, so tests run it.

interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}

/** Room kept to the window's edges. */
export const EDGE = 8;

const inside = (at: number, size: number, room: number) => Math.max(EDGE, Math.min(at, room - EDGE - size));
const turned = (at: number, size: number, room: number) => (at + size <= room - EDGE ? inside(at, size, room) : at - size >= EDGE ? at - size : inside(at, size, room));

export const place = (at: Point, size: Size, win: Size): Point => ({ x: turned(at.x, size.width, win.width), y: turned(at.y, size.height, win.height) });

/** A submenu, beside the row it belongs to (its corner and width in the window). */
export function beside(row: Point & { width: number }, size: Size, win: Size): Point {
  const right = row.x + row.width - 4;
  return { x: right + size.width <= win.width - EDGE ? right : inside(row.x - size.width + 4, size.width, win.width), y: inside(row.y - 6, size.height, win.height) };
}
