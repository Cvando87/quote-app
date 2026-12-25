import { autoDimension, manualDimension, rotatedBox, spanEnds } from "./cad";
import { distance, findFaces, pointInPoly, projectOnSegment, wallLength } from "./geometry";
import { placeSymbol } from "./placement";
import type { Hit } from "./selection";
import type { Level, Point, Wall } from "./types";

export function hitTest(level: Level, point: Point, tolerance: number, endpoints: boolean): Hit | null {
  if (endpoints) {
    let bestWall: Wall | null = null;
    let bestEnd: "a" | "b" = "a";
    let best = tolerance;
    for (const wall of level.walls) {
      for (const end of ["a", "b"] as const) {
        const gap = distance(point, wall[end]);
        if (gap < best) {
          best = gap;
          bestWall = wall;
          bestEnd = end;
        }
      }
    }
    if (bestWall) return { type: "endpoint", wallId: bestWall.id, end: bestEnd };
  }

  const pin = Math.max(tolerance, 10);
  for (const note of [...level.notes].reverse()) {
    if (distance(point, { x: note.x, y: note.y }) <= pin) return { type: "note", id: note.id };
  }
  for (const photo of [...level.photos].reverse()) {
    if (distance(point, { x: photo.x, y: photo.y }) <= pin) return { type: "photo", id: photo.id };
  }
  for (const mark of [...(level.markups ?? [])].reverse()) {
    if (mark.shape === "box" && mark.points.length >= 4 && pointInPoly(point, mark.points)) {
      return { type: "markup", id: mark.id };
    }
    const reach = Math.max(tolerance, (mark.kind === "highlight" ? Math.max(8, mark.width) : Math.max(0.8, mark.width)) / 2 + 2);
    for (let index = 1; index < mark.points.length; index += 1) {
      if (nearLine(mark.points[index - 1], mark.points[index], point, reach)) return { type: "markup", id: mark.id };
    }
  }

  let symbolHit: Hit | null = null;
  let symbolDistance = Infinity;
  for (const symbol of level.symbols) {
    const box = placeSymbol(symbol, level.walls);
    const reach = Math.max(tolerance, Math.hypot(box.width, box.depth) / 2);
    const gap = distance(point, box.center);
    if (gap <= reach && gap < symbolDistance) {
      symbolDistance = gap;
      symbolHit = { type: "symbol", id: symbol.id };
    }
  }
  if (symbolHit) return symbolHit;

  for (const opening of level.openings) {
    const wall = level.walls.find((item) => item.id === opening.wallId);
    if (!wall) continue;
    const length = wallLength(wall);
    if (length < 1) continue;
    const projected = projectOnSegment(wall.a, wall.b, point);
    if (!projected || projected.distance > tolerance + 4) continue;
    const half = opening.widthIn / 2 / length;
    if (Math.abs(projected.t - opening.t) <= half + 0.02) return { type: "opening", id: opening.id };
  }

  for (const post of [...level.posts].reverse()) {
    if (distance(point, { x: post.x, y: post.y }) <= Math.max(tolerance, 8)) return { type: "post", id: post.id };
  }
  for (const callout of [...level.callouts].reverse()) {
    if (distance(point, { x: callout.x, y: callout.y }) <= Math.max(tolerance, 8)) return { type: "callout", id: callout.id };
  }
  for (const beam of [...level.beams].reverse()) {
    if (nearLine(beam.a, beam.b, point, tolerance)) return { type: "beam", id: beam.id };
  }
  for (const stair of [...level.stairs].reverse()) {
    if (pointInPoly(point, rotatedBox({ x: stair.x, y: stair.y }, stair.widthIn, stair.lengthIn, stair.rotation))) {
      return { type: "stair", id: stair.id };
    }
  }
  for (const landing of [...level.landings].reverse()) {
    if (pointInPoly(point, rotatedBox({ x: landing.x, y: landing.y }, landing.widthIn, landing.depthIn, landing.rotation))) {
      return { type: "landing", id: landing.id };
    }
  }
  for (const span of [...level.spans].reverse()) {
    const ends = spanEnds(span.x, span.y, span.rotation, span.lengthIn);
    if (nearLine(ends.a, ends.b, point, tolerance)) return { type: "span", id: span.id };
  }
  for (const item of [...level.dimensions].reverse()) {
    const run = manualDimension(item);
    if (run && nearLine(run.a, run.b, point, tolerance)) return { type: "dimension", id: item.id };
  }
  for (const wall of level.walls) {
    const run = autoDimension(wall, 1);
    const other = autoDimension(wall, -1);
    if ((run && nearLine(run.a, run.b, point, tolerance)) || (other && nearLine(other.a, other.b, point, tolerance))) {
      return { type: "wall", id: wall.id };
    }
  }

  let wallHit: Wall | null = null;
  let wallDistance = tolerance + 4;
  for (const wall of level.walls) {
    const projected = projectOnSegment(wall.a, wall.b, point);
    if (!projected || projected.distance >= wallDistance) continue;
    wallDistance = projected.distance;
    wallHit = wall;
  }
  if (wallHit) return { type: "wall", id: wallHit.id };

  for (const floor of [...(level.floors ?? [])].reverse()) {
    if (pointInPoly(point, floor.points)) return { type: "floor", id: floor.id };
  }
  for (const zone of [...level.zones].reverse()) {
    if (pointInPoly(point, zone.points)) return { type: "zone", id: zone.id };
  }
  for (const room of level.rooms) {
    if (pointInPoly(point, room.points)) return { type: "manual-room", id: room.id };
  }
  for (const face of findFaces(level.walls)) {
    if (pointInPoly(point, face.points)) return { type: "face", x: point.x, y: point.y };
  }
  return null;
}

function nearLine(a: Point, b: Point, point: Point, tolerance: number): boolean {
  const projected = projectOnSegment(a, b, point);
  return Boolean(projected && projected.distance <= tolerance);
}

export function nearestWall(level: Level, point: Point, maxDistance: number) {
  let best: { wall: Wall; t: number; distance: number; point: Point } | null = null;
  for (const wall of level.walls) {
    if (wall.status === "remove") continue;
    const projected = projectOnSegment(wall.a, wall.b, point);
    if (!projected || projected.distance > maxDistance) continue;
    if (!best || projected.distance < best.distance) {
      best = { wall, t: projected.t, distance: projected.distance, point: projected.point };
    }
  }
  return best;
}

export function sideOfWall(wall: Wall, point: Point): 1 | -1 {
  const cross = (wall.b.x - wall.a.x) * (point.y - wall.a.y) - (wall.b.y - wall.a.y) * (point.x - wall.a.x);
  return cross >= 0 ? 1 : -1;
}
