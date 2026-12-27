import { distance, pointAlong, projectOnSegment, wallLength } from "./geometry";
import { wallThickness, type Point, type Wall, type WallAssemblies } from "./types";

export type WallCenterSnap = {
  point: Point;
  kind: "mid" | "center";
};

const MID_REACH = 6;
const BODY_PAD = 3;

export function snapToWallCenter(
  point: Point,
  walls: Wall[],
  options: {
    anchor: Point | null;
    ignore?: Point | null;
    reach: number;
    assemblies?: WallAssemblies | null;
    ortho?: boolean;
  },
): WallCenterSnap | null {
  let best: (WallCenterSnap & { gap: number }) | null = null;

  for (const wall of walls) {
    if (wall.status === "remove") continue;
    if (options.ignore && (distance(wall.a, options.ignore) < 0.5 || distance(wall.b, options.ignore) < 0.5)) continue;
    if (wallLength(wall) < 1) continue;

    const reach = Math.max(options.reach, wallThickness(wall.kind, options.assemblies) / 2 + BODY_PAD);
    const hit = centerHit(point, wall, options.anchor, Boolean(options.ortho), reach);
    if (!hit) continue;
    if (options.anchor && distance(hit, options.anchor) <= 12) continue;

    const mid = pointAlong(wall, 0.5);
    const toMid = distance(hit, mid);
    const holdLine = Boolean(options.ortho && options.anchor);
    const kind = toMid <= MID_REACH && (!holdLine || toMid <= 0.6) ? "mid" : "center";
    const snapped = kind === "mid" ? mid : hit;
    const gap = distance(point, snapped);
    if (gap > reach + MID_REACH) continue;
    if (!best || gap < best.gap - 0.05 || (Math.abs(gap - best.gap) <= 0.05 && kind === "mid" && best.kind !== "mid")) {
      best = { point: snapped, kind, gap };
    }
  }

  return best ? { point: best.point, kind: best.kind } : null;
}

function centerHit(point: Point, wall: Wall, anchor: Point | null, ortho: boolean, reach: number): Point | null {
  if (ortho && anchor) {
    const crossed = intersectDraw(anchor, point, wall.a, wall.b, reach);
    if (crossed) return crossed;
  }
  const projected = projectOnSegment(wall.a, wall.b, point);
  if (!projected || projected.t <= 0.02 || projected.t >= 0.98) return null;
  if (projected.distance > reach) return null;
  return projected.point;
}

function intersectDraw(anchor: Point, point: Point, a: Point, b: Point, reach: number): Point | null {
  const rx = point.x - anchor.x;
  const ry = point.y - anchor.y;
  const sx = b.x - a.x;
  const sy = b.y - a.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-8) return null;
  const qx = a.x - anchor.x;
  const qy = a.y - anchor.y;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * ry - qy * rx) / denom;
  if (u <= 0.02 || u >= 0.98) return null;
  const length = Math.hypot(rx, ry);
  if (length < 0.5) return null;
  if (t < 0.02 || t > 1 + reach / length) return null;
  const hit = { x: anchor.x + rx * t, y: anchor.y + ry * t };
  if (distance(point, hit) > reach) return null;
  return hit;
}
