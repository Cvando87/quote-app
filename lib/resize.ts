import { rectangleSize } from "./format";
import { distance, projectOnSegment } from "./geometry";
import type { Level, Point } from "./types";

export type LengthAnchor = "start" | "center" | "end";

export function resizeSegment(a: Point, b: Point, length: number, anchor: LengthAnchor): { a: Point; b: Point } {
  const current = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / current;
  const uy = (b.y - a.y) / current;
  const next = Math.max(1, length);
  if (anchor === "end") return { a: { x: b.x - ux * next, y: b.y - uy * next }, b: { ...b } };
  if (anchor === "center") {
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const half = next / 2;
    return {
      a: { x: mid.x - ux * half, y: mid.y - uy * half },
      b: { x: mid.x + ux * half, y: mid.y + uy * half },
    };
  }
  return { a: { ...a }, b: { x: a.x + ux * next, y: a.y + uy * next } };
}

export function moveCoincident(points: Point[], from: Point, to: Point, limit = 1.25): Point[] {
  return points.map((point) => (Math.hypot(point.x - from.x, point.y - from.y) <= limit ? { ...to } : point));
}

export function resizeRectangle(points: Point[], axis: "width" | "length", size: number, anchor: LengthAnchor): Point[] | null {
  const box = rectangleSize(points);
  if (!box) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const next = Math.max(1, size);
  if (axis === "width") {
    if (anchor === "end") minX = maxX - next;
    else if (anchor === "center") {
      const mid = (minX + maxX) / 2;
      minX = mid - next / 2;
      maxX = mid + next / 2;
    } else maxX = minX + next;
  } else if (anchor === "end") minY = maxY - next;
  else if (anchor === "center") {
    const mid = (minY + maxY) / 2;
    minY = mid - next / 2;
    maxY = mid + next / 2;
  } else maxY = minY + next;
  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
}

const JOIN = 1.25;

function near(a: Point, b: Point) {
  return distance(a, b) <= JOIN;
}

function axisOf(a: Point, b: Point): "h" | "v" | null {
  if (Math.abs(a.y - b.y) <= 0.6 && Math.abs(a.x - b.x) > 0.6) return "h";
  if (Math.abs(a.x - b.x) <= 0.6 && Math.abs(a.y - b.y) > 0.6) return "v";
  return null;
}

function onBody(a: Point, b: Point, point: Point) {
  const hit = projectOnSegment(a, b, point);
  return Boolean(hit && hit.distance <= JOIN && hit.t > 0.002 && hit.t < 0.998);
}

function shiftPoint(point: Point, dx: number, dy: number): Point {
  return { x: point.x + dx, y: point.y + dy };
}

function shiftCoincident(level: Level, moves: Array<{ from: Point; to: Point }>, skipWallId?: string, skipBeamId?: string) {
  const queue = moves.filter((move) => distance(move.from, move.to) >= 0.01).map((move) => ({ from: { ...move.from }, to: { ...move.to } }));
  const seen = new Set<string>();
  while (queue.length > 0) {
    const move = queue.shift();
    if (!move) break;
    const key = `${move.from.x.toFixed(2)},${move.from.y.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const dx = move.to.x - move.from.x;
    const dy = move.to.y - move.from.y;
    const stretch = (segment: { a: Point; b: Point }, translate: boolean) => {
      const touchA = near(segment.a, move.from);
      const touchB = near(segment.b, move.from);
      const body = !touchA && !touchB && onBody(segment.a, segment.b, move.from);
      if (!touchA && !touchB && !body) return;
      const axis = axisOf(segment.a, segment.b);
      const perpendicular = (axis === "h" && Math.abs(dx) < 0.05 && Math.abs(dy) > 0.05) || (axis === "v" && Math.abs(dy) < 0.05 && Math.abs(dx) > 0.05);
      if (translate && perpendicular) {
        const riders: Point[] = [];
        for (const wall of level.walls) {
          if (wall.id === skipWallId) continue;
          for (const end of [wall.a, wall.b]) {
            if (onBody(segment.a, segment.b, end)) riders.push({ ...end });
          }
        }
        for (const beam of level.beams) {
          if (beam.id === skipBeamId) continue;
          for (const end of [beam.a, beam.b]) {
            if (onBody(segment.a, segment.b, end)) riders.push({ ...end });
          }
        }
        const fromA = { ...segment.a };
        const fromB = { ...segment.b };
        segment.a = shiftPoint(segment.a, dx, dy);
        segment.b = shiftPoint(segment.b, dx, dy);
        queue.push({ from: fromA, to: { ...segment.a } }, { from: fromB, to: { ...segment.b } });
        for (const rider of riders) queue.push({ from: rider, to: shiftPoint(rider, dx, dy) });
        return;
      }
      if (touchA && !near(segment.a, move.to)) {
        const from = { ...segment.a };
        segment.a = { ...move.to };
        queue.push({ from, to: { ...segment.a } });
      }
      if (touchB && !near(segment.b, move.to)) {
        const from = { ...segment.b };
        segment.b = { ...move.to };
        queue.push({ from, to: { ...segment.b } });
      }
    };
    for (const wall of level.walls) {
      if (wall.id === skipWallId) continue;
      stretch(wall, true);
    }
    for (const beam of level.beams) {
      if (beam.id === skipBeamId) continue;
      stretch(beam, true);
    }
    for (const post of level.posts) {
      if (near(post, move.from)) {
        post.x = move.to.x;
        post.y = move.to.y;
      }
    }
  }
}

export function resizeWall(level: Level, id: string, inches: number, anchor: LengthAnchor) {
  const wall = level.walls.find((item) => item.id === id);
  if (!wall) return;
  const oldA = { ...wall.a };
  const oldB = { ...wall.b };
  const next = resizeSegment(wall.a, wall.b, inches, anchor);
  wall.a = next.a;
  wall.b = next.b;
  shiftCoincident(level, [{ from: oldA, to: next.a }, { from: oldB, to: next.b }], id);
}

export function resizeBeam(level: Level, id: string, inches: number, anchor: LengthAnchor) {
  const beam = level.beams.find((item) => item.id === id);
  if (!beam) return;
  const oldA = { ...beam.a };
  const oldB = { ...beam.b };
  const next = resizeSegment(beam.a, beam.b, inches, anchor);
  beam.a = next.a;
  beam.b = next.b;
  shiftCoincident(level, [{ from: oldA, to: next.a }, { from: oldB, to: next.b }], undefined, id);
}

export function resizeStair(level: Level, id: string, axis: "width" | "length", inches: number, anchor: LengthAnchor) {
  const stair = level.stairs.find((item) => item.id === id);
  if (!stair) return;
  const next = Math.max(1, inches);
  if (axis === "length") {
    const origin = resizeRotatedDepth({ x: stair.x, y: stair.y }, stair.lengthIn, stair.rotation, next, anchor);
    stair.x = origin.x;
    stair.y = origin.y;
    stair.lengthIn = next;
    return;
  }
  const radians = (stair.rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  if (anchor === "end") {
    stair.x += along.x * (stair.widthIn - next);
    stair.y += along.y * (stair.widthIn - next);
  } else if (anchor === "center") {
    stair.x += along.x * ((stair.widthIn - next) / 2);
    stair.y += along.y * ((stair.widthIn - next) / 2);
  }
  stair.widthIn = next;
}

export function resizeRotatedDepth(
  origin: Point,
  depth: number,
  rotation: number,
  nextDepth: number,
  anchor: LengthAnchor,
): Point {
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  const normal = { x: -along.y, y: along.x };
  const next = Math.max(1, nextDepth);
  if (anchor === "start") return { ...origin };
  if (anchor === "end") {
    return {
      x: origin.x + normal.x * (depth - next),
      y: origin.y + normal.y * (depth - next),
    };
  }
  return {
    x: origin.x + normal.x * ((depth - next) / 2),
    y: origin.y + normal.y * ((depth - next) / 2),
  };
}
