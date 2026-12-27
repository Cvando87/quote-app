import { add, distance, mul, projectOnSegment, wallLength, wallNormal, wallUnit } from "./geometry";
import { wallThickness, type Point, type Wall, type WallAssemblies, type WallKind } from "./types";

export type WallOutline = {
  aPlus: Point;
  bPlus: Point;
  bMinus: Point;
  aMinus: Point;
};

const JOIN = 0.85;
const COLINEAR = 0.08;
const PARALLEL = 0.2;

export function isExteriorWall(kind: WallKind): boolean {
  return kind === "exterior-2x6" || kind === "exterior-2x4";
}

export function isInteriorWall(kind: WallKind): boolean {
  return kind === "interior" || kind === "half";
}

export function wallOutline(wall: Wall, walls: Wall[], assemblies?: WallAssemblies | null): WallOutline | null {
  const thick = wallThickness(wall.kind, assemblies);
  if (thick < 0.4 || wallLength(wall) < 0.5) return null;
  const offset = mul(wallNormal(wall), thick / 2);
  const outline: WallOutline = {
    aPlus: add(wall.a, offset),
    bPlus: add(wall.b, offset),
    bMinus: add(wall.b, mul(offset, -1)),
    aMinus: add(wall.a, mul(offset, -1)),
  };
  applyEnd(outline, wall, "a", walls, assemblies);
  applyEnd(outline, wall, "b", walls, assemblies);
  return outline;
}

export function wallSpanOutline(
  wall: Wall,
  outline: WallOutline,
  t0: number,
  t1: number,
  assemblies?: WallAssemblies | null,
): Point[] {
  const half = wallThickness(wall.kind, assemblies) / 2;
  const normal = wallNormal(wall);
  const start = {
    x: wall.a.x + (wall.b.x - wall.a.x) * t0,
    y: wall.a.y + (wall.b.y - wall.a.y) * t0,
  };
  const end = {
    x: wall.a.x + (wall.b.x - wall.a.x) * t1,
    y: wall.a.y + (wall.b.y - wall.a.y) * t1,
  };
  const startPlus = t0 <= 0.001 ? outline.aPlus : add(start, mul(normal, half));
  const startMinus = t0 <= 0.001 ? outline.aMinus : add(start, mul(normal, -half));
  const endPlus = t1 >= 0.999 ? outline.bPlus : add(end, mul(normal, half));
  const endMinus = t1 >= 0.999 ? outline.bMinus : add(end, mul(normal, -half));
  return [startPlus, endPlus, endMinus, startMinus];
}

function applyEnd(
  outline: WallOutline,
  wall: Wall,
  end: "a" | "b",
  walls: Wall[],
  assemblies?: WallAssemblies | null,
) {
  const joint = wall[end];
  const partners = endpointPartners(wall, joint, walls);
  const hosts = bodyHosts(wall, joint, walls, assemblies);

  if (isExteriorWall(wall.kind)) {
    const exteriorPartners = partners.filter((item) => isExteriorWall(item.wall.kind));
    if (exteriorPartners.length === 1 && hosts.length === 0) {
      const other = exteriorPartners[0].wall;
      if (runsThrough(wall, other)) squareCorner(outline, wall, end, other, exteriorPartners[0].end, assemblies);
      else buttToHosts(outline, wall, end, [other], assemblies);
      return;
    }
    if (exteriorPartners.length === 0 && hosts.some((host) => isExteriorWall(host.kind))) {
      buttToHosts(outline, wall, end, hosts.filter((host) => isExteriorWall(host.kind)), assemblies);
    }
    return;
  }

  if (isInteriorWall(wall.kind)) {
    const exteriorHosts = [
      ...partners.filter((item) => isExteriorWall(item.wall.kind)).map((item) => item.wall),
      ...hosts.filter((host) => isExteriorWall(host.kind)),
    ];
    if (exteriorHosts.length > 0) buttToHosts(outline, wall, end, exteriorHosts, assemblies);
  }
}

function setEnd(outline: WallOutline, end: "a" | "b", plus: Point, minus: Point) {
  if (end === "a") {
    outline.aPlus = plus;
    outline.aMinus = minus;
    return;
  }
  outline.bPlus = plus;
  outline.bMinus = minus;
}

function endpointPartners(wall: Wall, joint: Point, walls: Wall[]): Array<{ wall: Wall; end: "a" | "b" }> {
  const found: Array<{ wall: Wall; end: "a" | "b" }> = [];
  for (const other of walls) {
    if (other.id === wall.id) continue;
    if (distance(other.a, joint) <= JOIN) found.push({ wall: other, end: "a" });
    else if (distance(other.b, joint) <= JOIN) found.push({ wall: other, end: "b" });
  }
  return found;
}

function bodyHosts(wall: Wall, joint: Point, walls: Wall[], assemblies?: WallAssemblies | null): Wall[] {
  const hosts: Wall[] = [];
  for (const other of walls) {
    if (other.id === wall.id) continue;
    if (distance(other.a, joint) <= JOIN || distance(other.b, joint) <= JOIN) continue;
    const projected = projectOnSegment(other.a, other.b, joint);
    if (!projected || projected.t < 0.02 || projected.t > 0.98) continue;
    const reach = wallThickness(other.kind, assemblies) / 2 + JOIN;
    if (projected.distance <= reach) hosts.push(other);
  }
  return hosts;
}

function awayUnit(wall: Wall, end: "a" | "b"): Point {
  const unit = wallUnit(wall);
  return end === "a" ? unit : mul(unit, -1);
}

function runsThrough(wall: Wall, other: Wall): boolean {
  const wallVert = Math.abs(wallUnit(wall).y);
  const otherVert = Math.abs(wallUnit(other).y);
  if (Math.abs(wallVert - otherVert) > 0.15) return wallVert > otherVert;
  const wallLen = wallLength(wall);
  const otherLen = wallLength(other);
  if (Math.abs(wallLen - otherLen) > 0.5) return wallLen > otherLen;
  return wall.id < other.id;
}

function squareCorner(
  outline: WallOutline,
  wall: Wall,
  end: "a" | "b",
  other: Wall,
  otherEnd: "a" | "b",
  assemblies?: WallAssemblies | null,
) {
  const wallAway = awayUnit(wall, end);
  const otherAway = awayUnit(other, otherEnd);
  const cross = wallAway.x * otherAway.y - wallAway.y * otherAway.x;
  if (Math.abs(cross) < COLINEAR) return;

  const otherHalf = wallThickness(other.kind, assemblies) / 2;
  const shift = mul(wallAway, -otherHalf);
  if (end === "a") {
    outline.aPlus = add(outline.aPlus, shift);
    outline.aMinus = add(outline.aMinus, shift);
    return;
  }
  outline.bPlus = add(outline.bPlus, shift);
  outline.bMinus = add(outline.bMinus, shift);
}

function buttToHosts(
  outline: WallOutline,
  wall: Wall,
  end: "a" | "b",
  hosts: Wall[],
  assemblies?: WallAssemblies | null,
) {
  const joint = wall[end];
  const away = awayUnit(wall, end);
  let travel = 0;
  for (const host of hosts) {
    const step = travelToFace(joint, away, host, assemblies);
    if (step > travel) travel = step;
  }
  if (travel <= 0.05) return;
  const length = wallLength(wall);
  if (travel >= length - 1) return;

  const half = wallThickness(wall.kind, assemblies) / 2;
  const normal = wallNormal(wall);
  const start = add(joint, mul(away, travel));
  setEnd(outline, end, add(start, mul(normal, half)), add(start, mul(normal, -half)));
}

function travelToFace(joint: Point, away: Point, host: Wall, assemblies?: WallAssemblies | null): number {
  const projected = projectOnSegment(host.a, host.b, joint);
  if (!projected) return 0;
  const normal = wallNormal(host);
  const side = away.x * normal.x + away.y * normal.y;
  if (Math.abs(side) < PARALLEL) return 0;
  const half = wallThickness(host.kind, assemblies) / 2;
  const signed = (joint.x - projected.point.x) * normal.x + (joint.y - projected.point.y) * normal.y;
  const face = Math.sign(side) * half;
  const step = (face - signed) / side;
  return step > 0 ? step : 0;
}

