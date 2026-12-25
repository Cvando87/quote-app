import { add, mul, pointAlong, wallLength, wallNormal, wallUnit } from "./geometry";
import { symbolMeta, type PlanSymbol, type Point, type SymbolKind, type Wall } from "./types";

export type Box = {
  center: Point;
  corners: Point[];
  rotation: number;
  width: number;
  depth: number;
};

const FOOTPRINT: Partial<Record<SymbolKind, { width: number; depth: number }>> = {
  toilet: { width: 20, depth: 28 },
  tub: { width: 60, depth: 32 },
  shower: { width: 36, depth: 36 },
  sink: { width: 18, depth: 16 },
  "water-heater": { width: 22, depth: 22 },
  panel: { width: 18, depth: 8 },
};

export function symbolSize(symbol: PlanSymbol): { width: number; depth: number } {
  const meta = symbolMeta(symbol.kind);
  if (meta.group === "cabinet") {
    return { width: symbol.widthIn ?? meta.widthIn ?? 36, depth: symbol.depthIn ?? meta.depthIn ?? 24 };
  }
  return FOOTPRINT[symbol.kind] ?? { width: 16, depth: 16 };
}

function cornersFrom(center: Point, along: Point, normal: Point, width: number, depth: number): Point[] {
  const hw = width / 2;
  const hd = depth / 2;
  const ax = mul(along, hw);
  const ay = mul(normal, hd);
  return [
    add(add(center, mul(ax, -1)), mul(ay, -1)),
    add(add(center, ax), mul(ay, -1)),
    add(add(center, ax), ay),
    add(add(center, mul(ax, -1)), ay),
  ];
}

export function placeSymbol(symbol: PlanSymbol, walls: Wall[]): Box {
  const size = symbolSize(symbol);
  const host = symbol.wallId ? walls.find((wall) => wall.id === symbol.wallId) : undefined;
  if (host && symbol.t !== null && wallLength(host) > 1) {
    const along = wallUnit(host);
    const normal = wallNormal(host);
    const side = symbol.side === -1 ? -1 : 1;
    const meta = symbolMeta(symbol.kind);
    const offset = meta.group === "cabinet" || FOOTPRINT[symbol.kind] ? size.depth / 2 : 20;
    const center = add(pointAlong(host, symbol.t), mul(normal, side * offset));
    const rotation = (Math.atan2(along.y, along.x) * 180) / Math.PI;
    return {
      center,
      corners: cornersFrom(center, along, mul(normal, side), size.width, size.depth),
      rotation,
      width: size.width,
      depth: size.depth,
    };
  }
  const radians = ((symbol.rotation || 0) * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  const normal = { x: -along.y, y: along.x };
  const center = { x: symbol.x, y: symbol.y };
  return {
    center,
    corners: cornersFrom(center, along, normal, size.width, size.depth),
    rotation: symbol.rotation || 0,
    width: size.width,
    depth: size.depth,
  };
}

export function polygonPoints(points: Point[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}
