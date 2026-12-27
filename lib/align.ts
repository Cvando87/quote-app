import { rotatedBox, wallRibbon } from "./cad";
import { distance, pointAlong, wallLength, wallNormal, wallUnit } from "./geometry";
import { placeSymbol } from "./placement";
import { wallThickness, type Level, type Opening, type Point, type Wall, type WallAssemblies } from "./types";

export type AlignKind = "wall" | "window" | "door" | "opening" | "object";

export type AlignRef = {
  x: number;
  y: number;
  kind: AlignKind;
  role: "end" | "mid" | "edge" | "center" | "face";
  label: string;
};

export type AlignGuide = {
  axis: "x" | "y" | "line";
  from: Point;
  to: Point;
  mark: Point;
  label: string;
};

export type AlignOptions = {
  tolerance: number;
  magnet: boolean;
  lockX?: number | null;
  lockY?: number | null;
  skipDiagonal?: boolean;
};

export type AlignResult = {
  point: Point;
  guides: AlignGuide[];
  alignedX: boolean;
  alignedY: boolean;
};

const KIND_RANK: Record<AlignKind, number> = {
  window: 5,
  door: 5,
  opening: 4,
  wall: 3,
  object: 2,
};

const ROLE_RANK: Record<AlignRef["role"], number> = {
  edge: 5,
  end: 4,
  center: 3,
  mid: 3,
  face: 2,
};

export function alignTolerance(pixelsPerInch: number, coarse: boolean): number {
  const px = coarse ? 22 : 14;
  return Math.max(3, px / Math.max(pixelsPerInch, 0.2));
}

export function collectAlignRefs(level: Level, ignore: Point | null = null, assemblies?: WallAssemblies | null): AlignRef[] {
  const refs: AlignRef[] = [];
  const push = (point: Point, kind: AlignKind, role: AlignRef["role"], label: string) => {
    if (ignore && distance(point, ignore) < 0.45) return;
    refs.push({ x: point.x, y: point.y, kind, role, label });
  };

  for (const wall of level.walls) {
    push(wall.a, "wall", "end", "Aligned: Wall");
    push(wall.b, "wall", "end", "Aligned: Wall");
    push(pointAlong(wall, 0.5), "wall", "mid", "Aligned: Wall mid");
    const ribbon = wallRibbon(wall, assemblies, level.walls);
    if (ribbon) {
      for (const corner of ribbon) push(corner, "wall", "face", "Aligned: Wall edge");
    }
  }

  for (const opening of level.openings) {
    const wall = level.walls.find((item) => item.id === opening.wallId);
    if (!wall || wallLength(wall) < 1) continue;
    addOpeningRefs(opening, wall, push, assemblies);
  }

  for (const symbol of level.symbols) {
    const box = placeSymbol(symbol, level.walls);
    addBoxRefs(box.corners, box.center, objectLabel(symbol.kind), push);
  }

  for (const beam of level.beams) {
    push(beam.a, "object", "end", "Aligned: Beam");
    push(beam.b, "object", "end", "Aligned: Beam");
    push({ x: (beam.a.x + beam.b.x) / 2, y: (beam.a.y + beam.b.y) / 2 }, "object", "mid", "Aligned: Beam");
  }

  for (const post of level.posts) {
    push({ x: post.x, y: post.y }, "object", "center", "Aligned: Post");
  }

  for (const stair of level.stairs) {
    const corners = rotatedBox({ x: stair.x, y: stair.y }, stair.widthIn, stair.lengthIn, stair.rotation);
    addBoxRefs(corners, boxCenter(corners), "Aligned: Stair", push);
  }

  for (const landing of level.landings) {
    const corners = rotatedBox({ x: landing.x, y: landing.y }, landing.widthIn, landing.depthIn, landing.rotation);
    addBoxRefs(corners, boxCenter(corners), "Aligned: Landing", push);
  }

  for (const room of level.rooms) addPolyRefs(room.points, "Aligned: Room", push);
  for (const zone of level.zones) addPolyRefs(zone.points, "Aligned: Edge", push);
  for (const floor of level.floors ?? []) addPolyRefs(floor.points, "Aligned: Edge", push);

  return refs;
}

export function inferAlignment(raw: Point, refs: AlignRef[], walls: Wall[], options: AlignOptions): AlignResult {
  const point = { x: raw.x, y: raw.y };
  if (options.lockX != null) point.x = options.lockX;
  if (options.lockY != null) point.y = options.lockY;

  const guides: AlignGuide[] = [];
  let alignedX = options.lockX != null;
  let alignedY = options.lockY != null;

  if (!options.skipDiagonal) {
    if (options.lockX == null) {
      const match = bestAxis(refs, "x", point.x, point.y, options.tolerance);
      if (match) {
        if (options.magnet) point.x = match.x;
        alignedX = options.magnet;
        guides.push(guideFor("x", match, point));
      }
    }
    if (options.lockY == null) {
      const match = bestAxis(refs, "y", point.y, point.x, options.tolerance);
      if (match) {
        if (options.magnet) point.y = match.y;
        alignedY = options.magnet;
        guides.push(guideFor("y", match, point));
      }
    }
  }

  if (!alignedX && !alignedY) {
    const extension = nearestExtension(walls, options.magnet ? point : raw, options.tolerance);
    if (extension) {
      if (options.magnet) {
        point.x = extension.point.x;
        point.y = extension.point.y;
      }
      guides.push({
        axis: "line",
        from: extension.from,
        to: options.magnet ? point : extension.point,
        mark: extension.from,
        label: "Aligned: Wall",
      });
      return { point, guides, alignedX: options.magnet, alignedY: options.magnet };
    }
  }

  return { point, guides, alignedX, alignedY };
}

function addOpeningRefs(
  opening: Opening,
  wall: Wall,
  push: (point: Point, kind: AlignKind, role: AlignRef["role"], label: string) => void,
  assemblies?: WallAssemblies | null,
) {
  const length = wallLength(wall);
  const half = opening.widthIn / 2 / length;
  const t0 = Math.max(0, opening.t - half);
  const t1 = Math.min(1, opening.t + half);
  const jamb0 = pointAlong(wall, t0);
  const jamb1 = pointAlong(wall, t1);
  const center = pointAlong(wall, opening.t);
  const kind: AlignKind = opening.kind === "window" ? "window" : opening.kind === "door" ? "door" : "opening";
  const edge = kind === "window" ? "Aligned: Window edge" : kind === "door" ? "Aligned: Door edge" : "Aligned: Opening edge";
  const mid = kind === "window" ? "Aligned: Window center" : kind === "door" ? "Aligned: Door center" : "Aligned: Opening center";
  push(jamb0, kind, "edge", edge);
  push(jamb1, kind, "edge", edge);
  push(center, kind, "center", mid);

  const normal = wallNormal(wall);
  const face = Math.max(wallThickness(wall.kind, assemblies) / 2, 1.2);
  for (const jamb of [jamb0, jamb1]) {
    push({ x: jamb.x + normal.x * face, y: jamb.y + normal.y * face }, kind, "edge", edge);
    push({ x: jamb.x - normal.x * face, y: jamb.y - normal.y * face }, kind, "edge", edge);
  }
}

function addBoxRefs(
  corners: Point[],
  center: Point,
  label: string,
  push: (point: Point, kind: AlignKind, role: AlignRef["role"], label: string) => void,
) {
  for (const corner of corners) push(corner, "object", "edge", label);
  push(center, "object", "center", label);
  if (corners.length === 0) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of corners) {
    minX = Math.min(minX, corner.x);
    minY = Math.min(minY, corner.y);
    maxX = Math.max(maxX, corner.x);
    maxY = Math.max(maxY, corner.y);
  }
  push({ x: minX, y: (minY + maxY) / 2 }, "object", "edge", label);
  push({ x: maxX, y: (minY + maxY) / 2 }, "object", "edge", label);
  push({ x: (minX + maxX) / 2, y: minY }, "object", "edge", label);
  push({ x: (minX + maxX) / 2, y: maxY }, "object", "edge", label);
}

function addPolyRefs(
  points: Point[],
  label: string,
  push: (point: Point, kind: AlignKind, role: AlignRef["role"], label: string) => void,
) {
  if (points.length === 0) return;
  for (const point of points) push(point, "object", "edge", label);
  addBoxRefs(points, boxCenter(points), label, push);
}

function bestAxis(refs: AlignRef[], axis: "x" | "y", value: number, other: number, tolerance: number): AlignRef | null {
  let best: AlignRef | null = null;
  let bestGap = tolerance;
  let bestNear = Infinity;
  let bestRank = -1;
  for (const ref of refs) {
    const gap = Math.abs((axis === "x" ? ref.x : ref.y) - value);
    if (gap > tolerance) continue;
    const near = Math.abs((axis === "x" ? ref.y : ref.x) - other);
    const rank = KIND_RANK[ref.kind] * 10 + ROLE_RANK[ref.role];
    const closerGap = gap < bestGap - 1.25;
    const similarGap = Math.abs(gap - bestGap) <= 1.25;
    if (!best || closerGap || (similarGap && (rank > bestRank || (rank === bestRank && (gap < bestGap - 0.08 || (Math.abs(gap - bestGap) <= 0.08 && near < bestNear)))))) {
      best = ref;
      bestGap = gap;
      bestNear = near;
      bestRank = rank;
    }
  }
  return best;
}

function guideFor(axis: "x" | "y", ref: AlignRef, point: Point): AlignGuide {
  const mark = { x: ref.x, y: ref.y };
  const to = axis === "x" ? { x: ref.x, y: point.y } : { x: point.x, y: ref.y };
  return { axis, from: mark, to, mark, label: ref.label };
}

function nearestExtension(walls: Wall[], point: Point, tolerance: number): { point: Point; from: Point } | null {
  let best: { point: Point; from: Point; distance: number } | null = null;
  for (const wall of walls) {
    const projected = projectOnLine(wall.a, wall.b, point);
    if (!projected || projected.distance > tolerance) continue;
    if (projected.t >= -0.02 && projected.t <= 1.02) continue;
    const from = projected.t < 0 ? wall.a : wall.b;
    if (!best || projected.distance < best.distance) {
      best = { point: projected.point, from, distance: projected.distance };
    }
  }
  return best;
}

function projectOnLine(a: Point, b: Point, point: Point): { t: number; point: Point; distance: number } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return null;
  const t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / len2;
  const projected = { x: a.x + dx * t, y: a.y + dy * t };
  return { t, point: projected, distance: distance(point, projected) };
}

function boxCenter(points: Point[]): Point {
  const total = points.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
  return { x: total.x / Math.max(1, points.length), y: total.y / Math.max(1, points.length) };
}

function objectLabel(kind: string): string {
  if (kind.startsWith("cabinet")) return "Aligned: Cabinet";
  if (kind === "stair") return "Aligned: Stair";
  return "Aligned: Fixture";
}

export function openingJambs(wall: Wall, opening: Opening): { start: Point; end: Point; center: Point } | null {
  const length = wallLength(wall);
  if (length < 1) return null;
  const unit = wallUnit(wall);
  const center = pointAlong(wall, opening.t);
  const half = opening.widthIn / 2;
  return {
    start: { x: center.x - unit.x * half, y: center.y - unit.y * half },
    end: { x: center.x + unit.x * half, y: center.y + unit.y * half },
    center,
  };
}
