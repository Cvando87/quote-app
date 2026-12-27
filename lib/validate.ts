import {
  BEAM_STYLES,
  CATEGORIES,
  DOOR_STYLES,
  LAYER_KEYS,
  MARKUP_COLORS,
  STATUSES,
  SYMBOL_KINDS,
  UNITS,
  FLOOR_MATERIALS,
  ZONE_KINDS,
  WALL_KINDS,
  defaultLayers,
  defaultWallAssemblies,
  railsFrom,
  symbolMeta,
  wallKindOf,
  type Beam,
  type BeamStyle,
  type Callout,
  type Category,
  type DoorStyle,
  type Landing,
  type LayerVisibility,
  type Level,
  type ManualDimension,
  type ManualRoom,
  type MarkupColor,
  type MarkupMark,
  type Opening,
  type PlanDocument,
  type PlanNote,
  type PlanPhoto,
  type PlanSymbol,
  type Point,
  type Post,
  type RoomLabel,
  type ScopeItem,
  type SpanArrow,
  type FloorFinish,
  type FloorMaterial,
  type StairRun,
  type Status,
  type SymbolKind,
  type Wall,
  type WallAssemblies,
  type WallKind,
  type WallLayer,
  type Zone,
  type ZoneKind,
} from "./types";

const LIMITS = {
  levels: 24,
  walls: 600,
  openings: 800,
  symbols: 800,
  labels: 200,
  rooms: 200,
  beams: 400,
  posts: 400,
  spans: 200,
  stairs: 80,
  landings: 80,
  zones: 80,
  floors: 80,
  callouts: 200,
  dimensions: 200,
  notes: 200,
  photos: 200,
  markups: 200,
  markupPoints: 400,
  images: 8,
  scope: 500,
  name: 160,
  note: 4000,
  coord: 200000,
  wallLayers: 16,
};

export class PlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanError";
  }
}

function text(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.replace(/\u0000/g, "").slice(0, max);
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function point(value: unknown): Point | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { x?: unknown; y?: unknown };
  const x = finite(record.x);
  const y = finite(record.y);
  if (x === null || y === null) return null;
  if (Math.abs(x) > LIMITS.coord || Math.abs(y) > LIMITS.coord) return null;
  return { x, y };
}

function statusOf(value: unknown): Status {
  return STATUSES.includes(value as Status) ? (value as Status) : "new";
}

function requireArray(value: unknown, label: string, max: number): unknown[] {
  if (!Array.isArray(value)) throw new PlanError(`${label} is missing.`);
  if (value.length > max) throw new PlanError(`${label} is too large.`);
  return value;
}

function wallLayer(value: unknown, index: number): WallLayer | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const thickness = finite(record.thicknessIn);
  if (thickness === null || thickness < 0 || thickness > 48) return null;
  const name = text(record.name, 80, "Layer");
  const id = text(record.id, 80) || `layer-${index + 1}`;
  return { id, name, thicknessIn: thickness };
}

function wallAssembliesOf(value: unknown): WallAssemblies {
  const defaults = defaultWallAssemblies();
  if (!value || typeof value !== "object") return defaults;
  const record = value as Record<string, unknown>;
  const next = { ...defaults };
  for (const kind of WALL_KINDS) {
    const raw = record[kind];
    if (!Array.isArray(raw)) continue;
    next[kind] = raw
      .slice(0, LIMITS.wallLayers)
      .map((item, index) => wallLayer(item, index))
      .filter((item): item is WallLayer => item !== null);
  }
  next.divider = [];
  return next;
}

function wall(value: unknown): Wall | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const a = point(record.a);
  const b = point(record.b);
  if (!id || !a || !b) return null;
  return {
    id,
    a,
    b,
    kind: wallKindOf(record.kind),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function openingKind(value: unknown): Opening["kind"] | null {
  if (value === "door" || value === "window" || value === "cased") return value;
  return null;
}

function opening(value: unknown): Opening | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const wallId = text(record.wallId, 80);
  const t = finite(record.t);
  const widthIn = finite(record.widthIn);
  if (!id || !wallId || t === null || widthIn === null) return null;
  const kind = openingKind(record.kind);
  if (!kind) return null;
  const doorStyle = DOOR_STYLES.includes(record.doorStyle as DoorStyle) ? (record.doorStyle as DoorStyle) : null;
  return {
    id,
    wallId,
    t: Math.min(1, Math.max(0, t)),
    kind,
    doorStyle: kind === "door" ? doorStyle ?? "interior" : null,
    widthIn: Math.min(480, Math.max(6, widthIn)),
    hinge: record.hinge === "end" ? "end" : "start",
    swing: record.swing === -1 ? -1 : 1,
    header: text(record.header, 80),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function beam(value: unknown): Beam | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const a = point(record.a);
  const b = point(record.b);
  if (!id || !a || !b) return null;
  const style = BEAM_STYLES.includes(record.style as BeamStyle) ? (record.style as BeamStyle) : "flush";
  return { id, a, b, style, size: text(record.size, 80, "(2) 2x10"), status: statusOf(record.status), note: text(record.note, LIMITS.note) };
}

function post(value: unknown): Post | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const x = finite(record.x);
  const y = finite(record.y);
  if (!id || x === null || y === null) return null;
  return { id, x, y, size: text(record.size, 40, "6x6"), footing: record.footing === true, status: statusOf(record.status), note: text(record.note, LIMITS.note) };
}

function span(value: unknown): SpanArrow | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const x = finite(record.x);
  const y = finite(record.y);
  const rotation = finite(record.rotation);
  const lengthIn = finite(record.lengthIn);
  if (!id || x === null || y === null || rotation === null || lengthIn === null) return null;
  return {
    id,
    x,
    y,
    rotation,
    lengthIn: Math.min(2400, Math.max(12, lengthIn)),
    callout: text(record.callout, 80, '2x10 @ 16" OC'),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function stair(value: unknown): StairRun | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const x = finite(record.x);
  const y = finite(record.y);
  const widthIn = finite(record.widthIn);
  const lengthIn = finite(record.lengthIn);
  const rotation = finite(record.rotation);
  const treads = finite(record.treads);
  if (!id || x === null || y === null || widthIn === null || lengthIn === null || rotation === null || treads === null) return null;
  return {
    id,
    x,
    y,
    widthIn: Math.min(240, Math.max(24, widthIn)),
    lengthIn: Math.min(480, Math.max(24, lengthIn)),
    rotation,
    treads: Math.min(40, Math.max(2, Math.round(treads))),
    direction: record.direction === "down" ? "down" : "up",
    rails: railsFrom(record.rails, record.handrail, "both"),
    riseNote: text(record.riseNote, 80),
    runNote: text(record.runNote, 80),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function landing(value: unknown): Landing | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const x = finite(record.x);
  const y = finite(record.y);
  const widthIn = finite(record.widthIn);
  const depthIn = finite(record.depthIn);
  const rotation = finite(record.rotation);
  if (!id || x === null || y === null || widthIn === null || depthIn === null || rotation === null) return null;
  return {
    id,
    x,
    y,
    widthIn: Math.min(480, Math.max(12, widthIn)),
    depthIn: Math.min(480, Math.max(12, depthIn)),
    rotation,
    rails: railsFrom(record.rails, record.handrail, "none"),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function floorFinish(value: unknown): FloorFinish | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const points = Array.isArray(record.points) ? record.points.map(point).filter((item): item is Point => item !== null) : [];
  if (!id || points.length < 3) return null;
  const material = FLOOR_MATERIALS.includes(record.material as FloorMaterial) ? (record.material as FloorMaterial) : "hardwood";
  const grain = finite(record.grain);
  return {
    id,
    points: points.slice(0, 24),
    material,
    grain: grain ?? 0,
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function zone(value: unknown): Zone | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const points = Array.isArray(record.points) ? record.points.map(point).filter((item): item is Point => item !== null) : [];
  if (!id || points.length < 3) return null;
  const kind = ZONE_KINDS.includes(record.kind as ZoneKind) ? (record.kind as ZoneKind) : "deck";
  const boardAngle = finite(record.boardAngle);
  return {
    id,
    kind,
    points: points.slice(0, 8),
    boardAngle: boardAngle ?? 0,
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function callout(value: unknown): Callout | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const x = finite(record.x);
  const y = finite(record.y);
  if (!id || x === null || y === null) return null;
  return { id, x, y, label: text(record.label, 40, "HD"), status: statusOf(record.status), note: text(record.note, LIMITS.note) };
}

function dimension(value: unknown): ManualDimension | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const a = point(record.a);
  const b = point(record.b);
  const offset = finite(record.offset);
  if (!id || !a || !b || offset === null) return null;
  return { id, a, b, offset: Math.min(240, Math.max(-240, offset)) };
}

function note(value: unknown): PlanNote | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const n = finite(record.n);
  const x = finite(record.x);
  const y = finite(record.y);
  const tipX = finite(record.tipX);
  const tipY = finite(record.tipY);
  if (!id || n === null || x === null || y === null || tipX === null || tipY === null) return null;
  const trade = CATEGORIES.includes(record.trade as Category) ? (record.trade as Category) : "";
  return {
    id,
    n: Math.min(999, Math.max(1, Math.round(n))),
    x,
    y,
    tipX,
    tipY,
    title: text(record.title, 80),
    body: text(record.body, LIMITS.note),
    trade,
  };
}

function photo(value: unknown): PlanPhoto | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const n = finite(record.n);
  const x = finite(record.x);
  const y = finite(record.y);
  const rotation = finite(record.rotation);
  if (!id || n === null || x === null || y === null || rotation === null) return null;
  const imageIds = Array.isArray(record.imageIds)
    ? record.imageIds.filter((item): item is string => typeof item === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(item)).slice(0, LIMITS.images)
    : [];
  return {
    id,
    n: Math.min(999, Math.max(1, Math.round(n))),
    x,
    y,
    rotation,
    caption: text(record.caption, LIMITS.note),
    imageIds,
  };
}

function layersOf(value: unknown): LayerVisibility {
  const layers = defaultLayers();
  if (!value || typeof value !== "object") return layers;
  const record = value as Record<string, unknown>;
  for (const key of LAYER_KEYS) {
    if (typeof record[key] === "boolean") layers[key] = record[key] as boolean;
  }
  return layers;
}

function symbol(value: unknown): PlanSymbol | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const kind = SYMBOL_KINDS.includes(record.kind as SymbolKind) ? (record.kind as SymbolKind) : null;
  const at = point({ x: record.x, y: record.y });
  if (!id || !kind || !at) return null;
  const meta = symbolMeta(kind);
  const width = finite(record.widthIn);
  const depth = finite(record.depthIn);
  const rotation = finite(record.rotation) ?? 0;
  const t = finite(record.t);
  return {
    id,
    kind,
    x: at.x,
    y: at.y,
    rotation,
    wallId: text(record.wallId, 80) || null,
    t: t === null ? null : Math.min(1, Math.max(0, t)),
    side: record.side === -1 ? -1 : 1,
    widthIn: meta.widthIn === null ? null : Math.min(240, Math.max(6, width ?? meta.widthIn)),
    depthIn: meta.depthIn === null ? null : Math.min(96, Math.max(6, depth ?? meta.depthIn)),
    status: statusOf(record.status),
    note: text(record.note, LIMITS.note),
  };
}

function label(value: unknown): RoomLabel | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const at = point({ x: record.x, y: record.y });
  if (!id || !at) return null;
  return { id, name: text(record.name, 80, "Room"), x: at.x, y: at.y };
}

function room(value: unknown): ManualRoom | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  if (!id || !Array.isArray(record.points) || record.points.length > 8) return null;
  const points = record.points.map(point).filter((item): item is Point => item !== null);
  if (points.length < 3) return null;
  return { id, name: text(record.name, 80, "Room"), points };
}

function scopeItem(value: unknown): ScopeItem | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  const quantity = finite(record.quantity);
  if (!id || quantity === null) return null;
  const category = CATEGORIES.includes(record.category as ScopeItem["category"])
    ? (record.category as ScopeItem["category"])
    : "Other";
  const unit = UNITS.includes(record.unit as ScopeItem["unit"]) ? (record.unit as ScopeItem["unit"]) : "ea";
  return {
    id,
    origin: record.origin === "manual" ? "manual" : "suggested",
    suggestionKey: text(record.suggestionKey, 180) || null,
    category,
    description: text(record.description, 240, "Scope item"),
    quantity: Math.min(100000, Math.max(0, quantity)),
    unit,
    location: text(record.location, 160),
    notes: text(record.notes, LIMITS.note),
    done: record.done === true,
    levelId: text(record.levelId, 80) || null,
    status: STATUSES.includes(record.status as Status) ? (record.status as Status) : null,
  };
}

function markup(value: unknown): MarkupMark | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  if (!id || !Array.isArray(record.points)) return null;
  const points = record.points.slice(0, LIMITS.markupPoints).map(point).filter((item): item is Point => item !== null);
  const shape = record.shape === "box" ? "box" : "freehand";
  if (shape === "box" ? points.length < 4 : points.length < 2) return null;
  const color = MARKUP_COLORS.includes(record.color as MarkupColor) ? (record.color as MarkupColor) : "yellow";
  const width = finite(record.width);
  return {
    id,
    kind: record.kind === "pen" ? "pen" : "highlight",
    shape,
    color,
    width: width !== null && width > 0 && width <= 24 ? width : record.kind === "pen" ? 2.5 : 10,
    points: shape === "box" ? points.slice(0, 4) : points,
    note: text(record.note, 240),
  };
}

function level(value: unknown): Level {
  if (!value || typeof value !== "object") throw new PlanError("A sheet is missing.");
  const record = value as Record<string, unknown>;
  const id = text(record.id, 80);
  if (!id) throw new PlanError("A sheet is missing an id.");
  const order = finite(record.order);
  const sheet = record.sheet === "deck" ? "deck" : "floor";
  return {
    id,
    name: text(record.name, 80, "Sheet"),
    sheet,
    order: order ?? Number.NaN,
    visible: record.visible !== false,
    stack: text(record.stack, 40) || (sheet === "deck" ? "deck" : "plan"),
    walls: requireArray(record.walls ?? [], "Walls", LIMITS.walls).map(wall).filter((item): item is Wall => item !== null),
    openings: requireArray(record.openings ?? [], "Openings", LIMITS.openings)
      .map(opening)
      .filter((item): item is Opening => item !== null),
    symbols: requireArray(record.symbols ?? [], "Symbols", LIMITS.symbols)
      .map(symbol)
      .filter((item): item is PlanSymbol => item !== null),
    labels: requireArray(record.labels ?? [], "Labels", LIMITS.labels)
      .map(label)
      .filter((item): item is RoomLabel => item !== null),
    rooms: requireArray(record.rooms ?? [], "Rooms", LIMITS.rooms)
      .map(room)
      .filter((item): item is ManualRoom => item !== null),
    beams: requireArray(record.beams ?? [], "Beams", LIMITS.beams).map(beam).filter((item): item is Beam => item !== null),
    posts: requireArray(record.posts ?? [], "Posts", LIMITS.posts).map(post).filter((item): item is Post => item !== null),
    spans: requireArray(record.spans ?? [], "Spans", LIMITS.spans).map(span).filter((item): item is SpanArrow => item !== null),
    stairs: requireArray(record.stairs ?? [], "Stairs", LIMITS.stairs).map(stair).filter((item): item is StairRun => item !== null),
    landings: requireArray(record.landings ?? [], "Landings", LIMITS.landings).map(landing).filter((item): item is Landing => item !== null),
    zones: requireArray(record.zones ?? [], "Zones", LIMITS.zones).map(zone).filter((item): item is Zone => item !== null),
    floors: requireArray(record.floors ?? [], "Floors", LIMITS.floors).map(floorFinish).filter((item): item is FloorFinish => item !== null),
    callouts: requireArray(record.callouts ?? [], "Callouts", LIMITS.callouts).map(callout).filter((item): item is Callout => item !== null),
    dimensions: requireArray(record.dimensions ?? [], "Dimensions", LIMITS.dimensions)
      .map(dimension)
      .filter((item): item is ManualDimension => item !== null),
    notes: requireArray(record.notes ?? [], "Notes", LIMITS.notes).map(note).filter((item): item is PlanNote => item !== null),
    photos: requireArray(record.photos ?? [], "Photos", LIMITS.photos).map(photo).filter((item): item is PlanPhoto => item !== null),
    markups: requireArray(record.markups ?? [], "Markups", LIMITS.markups).map(markup).filter((item): item is MarkupMark => item !== null),
  };
}

export function normalizeDocument(value: unknown): PlanDocument {
  if (!value || typeof value !== "object") throw new PlanError("The plan file is empty.");
  const record = value as Record<string, unknown>;
  const levels = requireArray(record.levels, "Sheets", LIMITS.levels).map(level);
  if (levels.length === 0) throw new PlanError("Add at least one sheet.");
  levels.forEach((item, index) => {
    if (!Number.isFinite(item.order)) item.order = index;
  });
  const ids = new Set(levels.map((item) => item.id));
  if (ids.size !== levels.length) throw new PlanError("Two sheets share an id.");
  const active = text(record.activeLevelId, 80);
  const feet = finite(record.feetPerSquare);
  const snap = finite(record.snapInches);
  return {
    version: 1,
    feetPerSquare: feet !== null && feet >= 0.25 && feet <= 20 ? feet : 1,
    snapInches: snap !== null && snap >= 1 && snap <= 48 ? snap : 6,
    activeLevelId: ids.has(active) ? active : levels[0].id,
    levels,
    scope: requireArray(record.scope ?? [], "Scope", LIMITS.scope)
      .map(scopeItem)
      .filter((item): item is ScopeItem => item !== null),
    layers: layersOf(record.layers),
    underlay: record.underlay !== false,
    wallAssemblies: wallAssembliesOf(record.wallAssemblies),
  };
}

export function normalizeProjectFields(value: unknown): {
  name: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  jobAddress: string;
  jobDate: string;
  notes: string;
} {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const date = text(record.jobDate, 10);
  const clientName = text(record.clientName, LIMITS.name);
  return {
    name: text(record.name, LIMITS.name, clientName || "New project"),
    clientName,
    clientPhone: text(record.clientPhone, 40),
    clientEmail: text(record.clientEmail, 160),
    jobAddress: text(record.jobAddress, 240),
    jobDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    notes: text(record.notes, LIMITS.note),
  };
}
