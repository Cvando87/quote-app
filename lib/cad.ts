import { add, mul, pointAlong, wallLength, wallNormal, wallUnit } from "./geometry";
import { formatInches } from "./format";
import { wallThickness, type ManualDimension, type Point, type Wall, type WallAssemblies } from "./types";
import { wallOutline } from "./wall-join";

export function wallRibbon(wall: Wall, assemblies?: WallAssemblies | null, walls?: Wall[] | null): Point[] | null {
  if (walls) {
    const outline = wallOutline(wall, walls, assemblies);
    return outline ? [outline.aPlus, outline.bPlus, outline.bMinus, outline.aMinus] : null;
  }
  const thick = wallThickness(wall.kind, assemblies);
  if (thick < 0.4 || wallLength(wall) < 0.5) return null;
  const offset = mul(wallNormal(wall), thick / 2);
  return [add(wall.a, offset), add(wall.b, offset), add(wall.b, mul(offset, -1)), add(wall.a, mul(offset, -1))];
}

export type DimRun = {
  id: string;
  wallId: string | null;
  a: Point;
  b: Point;
  from: Point;
  to: Point;
  label: string;
};

export function dimensionRun(id: string, wallId: string | null, from: Point, to: Point, offset: number): DimRun | null {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 6) return null;
  const normal = wallNormal({ a: from, b: to });
  const shift = mul(normal, offset);
  return {
    id,
    wallId,
    from,
    to,
    a: add(from, shift),
    b: add(to, shift),
    label: formatInches(length),
  };
}

export function autoDimension(wall: Wall, outside: 1 | -1): DimRun | null {
  if (wall.kind === "divider" || wallLength(wall) < 12) return null;
  const gap = wall.kind === "interior" || wall.kind === "half" ? 18 : 30;
  return dimensionRun(wall.id, wall.id, wall.a, wall.b, outside * gap);
}

export function manualDimension(item: ManualDimension): DimRun | null {
  return dimensionRun(item.id, null, item.a, item.b, item.offset || 18);
}

export function rotatedBox(origin: Point, width: number, depth: number, rotation: number): Point[] {
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  const normal = { x: -along.y, y: along.x };
  return [
    origin,
    add(origin, mul(along, width)),
    add(add(origin, mul(along, width)), mul(normal, depth)),
    add(origin, mul(normal, depth)),
  ];
}

export function spanEnds(x: number, y: number, rotation: number, lengthIn: number): { a: Point; b: Point } {
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  const origin = { x, y };
  return { a: add(origin, mul(along, -lengthIn / 2)), b: add(origin, mul(along, lengthIn / 2)) };
}

export function pointOnRun(run: DimRun, t: number): Point {
  return pointAlong({ a: run.a, b: run.b }, t);
}

export function tick(at: Point, along: Point): { x1: number; y1: number; x2: number; y2: number } {
  const slash = { x: along.x - along.y, y: along.x + along.y };
  const len = Math.hypot(slash.x, slash.y) || 1;
  const unit = { x: (slash.x / len) * 3.2, y: (slash.y / len) * 3.2 };
  return { x1: at.x - unit.x, y1: at.y - unit.y, x2: at.x + unit.x, y2: at.y + unit.y };
}

export { wallUnit };
