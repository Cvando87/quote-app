import type { Level, Point, Wall } from "./types";

export type Face = {
  key: string;
  points: Point[];
  areaSf: number;
  centroid: Point;
};

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function mul(a: Point, scale: number): Point {
  return { x: a.x * scale, y: a.y * scale };
}

export function wallLength(wall: Pick<Wall, "a" | "b">): number {
  return distance(wall.a, wall.b);
}

export function wallUnit(wall: Pick<Wall, "a" | "b">): Point {
  const length = wallLength(wall) || 1;
  return { x: (wall.b.x - wall.a.x) / length, y: (wall.b.y - wall.a.y) / length };
}

/** Left-hand normal of A→B. With y pointing down, +1 is to the left of travel. */
export function wallNormal(wall: Pick<Wall, "a" | "b">): Point {
  const length = wallLength(wall) || 1;
  return { x: -(wall.b.y - wall.a.y) / length, y: (wall.b.x - wall.a.x) / length };
}

export function pointAlong(wall: Pick<Wall, "a" | "b">, t: number): Point {
  return {
    x: wall.a.x + (wall.b.x - wall.a.x) * t,
    y: wall.a.y + (wall.b.y - wall.a.y) * t,
  };
}

export function signedArea(points: Point[]): number {
  let sum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    sum += points[index].x * next.y - next.x * points[index].y;
  }
  return sum / 2;
}

export function centroid(points: Point[]): Point {
  let twice = 0;
  let cx = 0;
  let cy = 0;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    const cross = points[index].x * next.y - next.x * points[index].y;
    twice += cross;
    cx += (points[index].x + next.x) * cross;
    cy += (points[index].y + next.y) * cross;
  }
  if (Math.abs(twice) < 1e-6) {
    const total = points.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
    return { x: total.x / Math.max(1, points.length), y: total.y / Math.max(1, points.length) };
  }
  return { x: cx / (3 * twice), y: cy / (3 * twice) };
}

export function pointInPoly(point: Point, poly: Point[]): boolean {
  let inside = false;
  for (let index = 0, previous = poly.length - 1; index < poly.length; previous = index, index += 1) {
    const a = poly[index];
    const b = poly[previous];
    const crosses = a.y > point.y !== b.y > point.y;
    if (!crosses) continue;
    const x = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-9) + a.x;
    if (point.x < x) inside = !inside;
  }
  return inside;
}

export function projectOnSegment(a: Point, b: Point, point: Point): { t: number; point: Point; distance: number } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return null;
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / len2;
  t = Math.min(1, Math.max(0, t));
  const projected = { x: a.x + dx * t, y: a.y + dy * t };
  return { t, point: projected, distance: distance(point, projected) };
}

function snapHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

function nodeKey(point: Point): string {
  return `${snapHalf(point.x)},${snapHalf(point.y)}`;
}

function segmentIntersection(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-8) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t <= 0.004 || t >= 0.996 || u <= 0.004 || u >= 0.996) return null;
  return { x: a.x + t * rx, y: a.y + t * ry };
}

/** Closed rooms formed by walls. Walls marked remove are not part of the room. */
export function findFaces(walls: Wall[]): Face[] {
  const active = walls.filter((wall) => wall.status !== "remove" && wallLength(wall) > 0.5);
  const extras = active.map(() => [] as Point[]);
  const endpoints: Point[] = [];
  for (const wall of active) endpoints.push(wall.a, wall.b);

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const hit = segmentIntersection(active[i].a, active[i].b, active[j].a, active[j].b);
      if (!hit) continue;
      extras[i].push(hit);
      extras[j].push(hit);
    }
  }

  for (let i = 0; i < active.length; i += 1) {
    for (const endpoint of endpoints) {
      const hit = projectOnSegment(active[i].a, active[i].b, endpoint);
      if (!hit || hit.distance > 0.8 || hit.t <= 0.004 || hit.t >= 0.996) continue;
      extras[i].push(endpoint);
    }
  }

  const nodes = new Map<string, Point>();
  const undirected = new Set<string>();
  const addNode = (point: Point) => {
    const key = nodeKey(point);
    if (!nodes.has(key)) nodes.set(key, { x: snapHalf(point.x), y: snapHalf(point.y) });
    return key;
  };
  const addEdge = (a: Point, b: Point) => {
    const ka = addNode(a);
    const kb = addNode(b);
    if (ka === kb) return;
    undirected.add(ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`);
  };

  for (let i = 0; i < active.length; i += 1) {
    const wall = active[i];
    const dx = wall.b.x - wall.a.x;
    const dy = wall.b.y - wall.a.y;
    const len2 = dx * dx + dy * dy || 1;
    const points = [wall.a, ...extras[i], wall.b].sort((p, q) => {
      const tp = ((p.x - wall.a.x) * dx + (p.y - wall.a.y) * dy) / len2;
      const tq = ((q.x - wall.a.x) * dx + (q.y - wall.a.y) * dy) / len2;
      return tp - tq;
    });
    for (let k = 0; k < points.length - 1; k += 1) addEdge(points[k], points[k + 1]);
  }

  const adj = new Map<string, string[]>();
  for (const id of undirected) {
    const [a, b] = id.split("|");
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)?.push(b);
    adj.get(b)?.push(a);
  }

  const used = new Set<string>();
  const cycles: { points: Point[]; signed: number }[] = [];

  for (const [startU, neighbors] of adj) {
    for (const startV of neighbors) {
      const start = `${startU}>${startV}`;
      if (used.has(start)) continue;
      const poly: Point[] = [];
      let u = startU;
      let v = startV;
      let closed = false;
      for (let guard = 0; guard < 4000; guard += 1) {
        const dir = `${u}>${v}`;
        if (poly.length > 0 && dir === start) {
          closed = true;
          break;
        }
        if (used.has(dir)) break;
        used.add(dir);
        const node = nodes.get(u);
        if (!node) break;
        poly.push(node);
        const current = nodes.get(v);
        const previous = nodes.get(u);
        if (!current || !previous) break;
        const back = Math.atan2(previous.y - current.y, previous.x - current.x);
        let best: string | null = null;
        let bestDelta = Infinity;
        for (const candidate of adj.get(v) ?? []) {
          const next = nodes.get(candidate);
          if (!next) continue;
          const angle = Math.atan2(next.y - current.y, next.x - current.x);
          let delta = angle - back;
          delta = ((delta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          if (delta < 1e-8) delta = Math.PI * 2;
          if (delta < bestDelta) {
            bestDelta = delta;
            best = candidate;
          }
        }
        if (!best) break;
        u = v;
        v = best;
      }
      if (!closed || poly.length < 3) continue;
      cycles.push({ points: poly, signed: signedArea(poly) });
    }
  }

  const minimum = 144 * 0.5;
  const positive = cycles.filter((cycle) => cycle.signed > minimum);
  const negative = cycles.filter((cycle) => cycle.signed < -minimum);
  const chosen = positive.length >= negative.length ? positive : negative;
  const faces: Face[] = [];
  const seen = new Set<string>();
  for (const cycle of chosen) {
    const center = centroid(cycle.points);
    const key = `${Math.round(center.x)},${Math.round(center.y)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push({
      key,
      points: cycle.points,
      areaSf: Math.abs(cycle.signed) / 144,
      centroid: center,
    });
  }
  return faces;
}

export function labelForFace(level: Level, face: Face) {
  let best: Level["labels"][number] | null = null;
  let bestDistance = Infinity;
  for (const label of level.labels) {
    if (!pointInPoly(label, face.points)) continue;
    const gap = distance(label, face.centroid);
    if (gap < bestDistance) {
      best = label;
      bestDistance = gap;
    }
  }
  return best;
}

export type RoomSpace = {
  id: string;
  name: string;
  points: Point[];
  areaSf: number;
  centroid: Point;
  manual: boolean;
  width: number | null;
  height: number | null;
};

export function roomSpaces(level: Level, options?: { includeOverlappingManual?: boolean }): RoomSpace[] {
  const faces = findFaces(level.walls);
  const spaces: RoomSpace[] = faces.map((face) => {
    const label = labelForFace(level, face);
    const size = axisSize(face.points);
    return {
      id: `face:${face.key}`,
      name: label?.name.trim() || "Room",
      points: face.points,
      areaSf: face.areaSf,
      centroid: face.centroid,
      manual: false,
      width: size?.width ?? null,
      height: size?.height ?? null,
    };
  });
  for (const room of level.rooms) {
    if (room.points.length < 3) continue;
    const center = centroid(room.points);
    const covered = faces.some((face) => pointInPoly(center, face.points));
    if (covered && !options?.includeOverlappingManual) continue;
    const size = axisSize(room.points);
    const area = Math.abs(signedArea(room.points)) / 144;
    if (area < 0.5) continue;
    spaces.push({
      id: `manual:${room.id}`,
      name: room.name.trim() || "Room",
      points: room.points,
      areaSf: area,
      centroid: center,
      manual: true,
      width: size?.width ?? null,
      height: size?.height ?? null,
    });
  }
  return spaces;
}

function axisSize(points: Point[]): { width: number; height: number } | null {
  if (points.length < 4) return null;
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
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 1 || height < 1) return null;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    const dx = Math.abs(next.x - points[index].x);
    const dy = Math.abs(next.y - points[index].y);
    if (dx > 0.8 && dy > 0.8) return null;
  }
  if (Math.abs(Math.abs(signedArea(points)) - width * height) > 4) return null;
  return { width, height };
}

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

function endsOf(x: number, y: number, rotation: number, lengthIn: number): Point[] {
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  return [
    { x: x - along.x * lengthIn / 2, y: y - along.y * lengthIn / 2 },
    { x: x + along.x * lengthIn / 2, y: y + along.y * lengthIn / 2 },
  ];
}

function boxOf(x: number, y: number, width: number, depth: number, rotation: number): Point[] {
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  const normal = { x: -along.y, y: along.x };
  return [
    { x, y },
    { x: x + along.x * width, y: y + along.y * width },
    { x: x + along.x * width + normal.x * depth, y: y + along.y * width + normal.y * depth },
    { x: x + normal.x * depth, y: y + normal.y * depth },
  ];
}

export function levelBounds(level: Level): Bounds | null {
  const points: Point[] = [];
  for (const wall of level.walls) points.push(wall.a, wall.b);
  for (const room of level.rooms) points.push(...room.points);
  for (const symbol of level.symbols) points.push({ x: symbol.x, y: symbol.y });
  for (const beam of level.beams) points.push(beam.a, beam.b);
  for (const post of level.posts) points.push({ x: post.x, y: post.y });
  for (const span of level.spans) points.push(...endsOf(span.x, span.y, span.rotation, span.lengthIn));
  for (const stair of level.stairs) points.push(...boxOf(stair.x, stair.y, stair.widthIn, stair.lengthIn, stair.rotation));
  for (const landing of level.landings) points.push(...boxOf(landing.x, landing.y, landing.widthIn, landing.depthIn, landing.rotation));
  for (const zone of level.zones) points.push(...zone.points);
  for (const floor of level.floors ?? []) points.push(...floor.points);
  for (const note of level.notes) points.push({ x: note.x, y: note.y }, { x: note.tipX, y: note.tipY });
  for (const photo of level.photos) points.push({ x: photo.x, y: photo.y });
  for (const callout of level.callouts) points.push({ x: callout.x, y: callout.y });
  for (const mark of level.markups ?? []) points.push(...mark.points);
  if (points.length === 0) return null;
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
  if (maxX - minX < 12) {
    minX -= 12;
    maxX += 12;
  }
  if (maxY - minY < 12) {
    minY -= 12;
    maxY += 12;
  }
  return { minX, minY, maxX, maxY };
}

export type ViewBox = { x: number; y: number; w: number; h: number };

export function fitView(bounds: Bounds, aspect: number, pad = 0.12): ViewBox {
  const contentW = Math.max(12, bounds.maxX - bounds.minX);
  const contentH = Math.max(12, bounds.maxY - bounds.minY);
  let w = contentW * (1 + pad * 2);
  let h = contentH * (1 + pad * 2);
  const safeAspect = aspect > 0.2 ? aspect : 1;
  if (w / h < safeAspect) w = h * safeAspect;
  else h = w / safeAspect;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export function defaultView(aspect: number): ViewBox {
  const w = 36 * 12;
  const h = w / (aspect > 0.2 ? aspect : 1.4);
  return { x: -36, y: -36, w, h };
}

export function gridSnap(point: Point, snapInches: number): Point {
  if (!(snapInches > 0)) return { x: point.x, y: point.y };
  return {
    x: Math.round(point.x / snapInches) * snapInches,
    y: Math.round(point.y / snapInches) * snapInches,
  };
}

export function clampOpeningT(wall: Wall, t: number, widthIn: number): number {
  const length = wallLength(wall);
  if (length <= 1) return 0.5;
  const half = Math.min(0.49, widthIn / 2 / length);
  return Math.min(1 - half, Math.max(half, t));
}
