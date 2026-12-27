export const STATUSES = ["new", "existing", "remodel", "remove", "relocate"] as const;
export type Status = (typeof STATUSES)[number];

export const CATEGORIES = [
  "Demo",
  "Framing",
  "Plumbing",
  "Electrical",
  "HVAC",
  "Drywall",
  "Windows & Doors",
  "Cabinets",
  "Countertops",
  "Tile",
  "Flooring",
  "Trim",
  "Paint",
  "Decking",
  "Exterior",
  "Cleanup",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const UNITS = ["ea", "LF", "SF", "hr", "lot"] as const;
export type Unit = (typeof UNITS)[number];

export const DOOR_STYLES = ["interior", "exterior", "sliding", "pocket", "bifold", "garage"] as const;
export type DoorStyle = (typeof DOOR_STYLES)[number];

export const SYMBOL_KINDS = [
  "cabinet-base",
  "cabinet-upper",
  "cabinet-tall",
  "cabinet-island",
  "cabinet-vanity",
  "sink",
  "toilet",
  "tub",
  "shower",
  "water-heater",
  "hose-bib",
  "washer-box",
  "supply",
  "drain",
  "outlet",
  "gfci",
  "outlet-220",
  "switch",
  "switch-3way",
  "light",
  "recessed",
  "fan",
  "panel",
  "smoke",
] as const;
export type SymbolKind = (typeof SYMBOL_KINDS)[number];

export type SymbolGroup = "cabinet" | "plumbing" | "electrical";

export type Point = { x: number; y: number };

export const WALL_KINDS = [
  "exterior-2x6",
  "exterior-2x4",
  "interior",
  "half",
  "foundation",
  "retaining",
  "railing",
  "divider",
] as const;
export type WallKind = (typeof WALL_KINDS)[number];

export const BEAM_STYLES = ["flush", "drop", "lvl", "ridge"] as const;
export type BeamStyle = (typeof BEAM_STYLES)[number];

export const ZONE_KINDS = ["deck", "porch", "slab"] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];

export const LAYER_KEYS = [
  "walls",
  "structure",
  "dimensions",
  "openings",
  "cabinets",
  "plumbing",
  "electrical",
  "labels",
  "notes",
] as const;
export type LayerKey = (typeof LAYER_KEYS)[number];
export type LayerVisibility = Record<LayerKey, boolean>;

export const WALL_LABELS: Record<WallKind, string> = {
  "exterior-2x6": "Exterior 2×6",
  "exterior-2x4": "Exterior 2×4",
  interior: "Interior 2×4",
  half: "Half / pony wall",
  foundation: "Foundation",
  retaining: "Retaining wall",
  railing: "Deck railing",
  divider: "Room divider",
};

export type WallLayer = {
  id: string;
  name: string;
  thicknessIn: number;
};

export type WallAssemblies = Record<WallKind, WallLayer[]>;

export const WALL_LAYER_PRESETS: { name: string; thicknessIn: number }[] = [
  { name: '1/2" drywall', thicknessIn: 0.5 },
  { name: '5/8" drywall', thicknessIn: 0.625 },
  { name: "2×4 stud", thicknessIn: 3.5 },
  { name: "2×6 stud", thicknessIn: 5.5 },
  { name: '7/16" OSB', thicknessIn: 0.4375 },
  { name: '1/2" OSB', thicknessIn: 0.5 },
  { name: "Siding", thicknessIn: 0.75 },
  { name: '1" foam', thicknessIn: 1 },
  { name: "Brick veneer", thicknessIn: 3.625 },
];

export const BEAM_LABELS: Record<BeamStyle, string> = {
  flush: "Flush beam",
  drop: "Drop beam",
  lvl: "LVL / header",
  ridge: "Ridge beam",
};

export function defaultLayers(): LayerVisibility {
  return {
    walls: true,
    structure: true,
    dimensions: true,
    openings: true,
    cabinets: true,
    plumbing: true,
    electrical: true,
    labels: true,
    notes: true,
  };
}

export function wallKindOf(value: unknown): WallKind {
  if (value === "exterior") return "exterior-2x6";
  return WALL_KINDS.includes(value as WallKind) ? (value as WallKind) : "interior";
}

function layer(id: string, name: string, thicknessIn: number): WallLayer {
  return { id, name, thicknessIn };
}

/** Default makeups whose totals match the original drawn thicknesses. */
export function defaultWallAssemblies(): WallAssemblies {
  return {
    "exterior-2x6": [
      layer("ext6-drywall", '1/2" drywall', 0.5),
      layer("ext6-stud", "2×6 stud", 5.5),
      layer("ext6-osb", '1/2" OSB', 0.5),
    ],
    "exterior-2x4": [
      layer("ext4-drywall", '1/2" drywall', 0.5),
      layer("ext4-stud", "2×4 stud", 3.5),
      layer("ext4-osb", '1/2" OSB', 0.5),
    ],
    interior: [
      layer("int-drywall-a", '1/2" drywall', 0.5),
      layer("int-stud", "2×4 stud", 3.5),
      layer("int-drywall-b", '1/2" drywall', 0.5),
    ],
    half: [layer("half-stud", "2×4 stud", 3.5)],
    foundation: [layer("found-concrete", '8" concrete', 8)],
    retaining: [layer("retain-wall", '12" wall', 12)],
    railing: [layer("rail-body", "Deck railing", 2.5)],
    divider: [],
  };
}

export function assemblyThickness(layers: WallLayer[]): number {
  return layers.reduce((sum, item) => sum + (Number.isFinite(item.thicknessIn) ? Math.max(0, item.thicknessIn) : 0), 0);
}

/** Finished thickness in inches, centerline to each face. Dividers have no thickness. */
export function wallThickness(kind: WallKind, assemblies?: WallAssemblies | null): number {
  const layers = assemblies?.[kind];
  if (kind !== "divider" && layers && layers.length > 0) return assemblyThickness(layers);
  switch (kind) {
    case "exterior-2x6":
      return 6.5;
    case "exterior-2x4":
      return 4.5;
    case "interior":
      return 4.5;
    case "half":
      return 3.5;
    case "foundation":
      return 8;
    case "retaining":
      return 12;
    case "railing":
      return 2.5;
    case "divider":
      return 0;
  }
}

export type Wall = {
  id: string;
  a: Point;
  b: Point;
  kind: WallKind;
  status: Status;
  note: string;
};

export type Opening = {
  id: string;
  wallId: string;
  /** Center of the opening, 0 at point A and 1 at point B. */
  t: number;
  kind: "window" | "door" | "cased";
  doorStyle: DoorStyle | null;
  widthIn: number;
  hinge: "start" | "end";
  /** +1 follows the left-hand normal of A→B. -1 is the other side. */
  swing: 1 | -1;
  /** Header or beam callout for a cased opening, such as (2) 2x10. */
  header: string;
  status: Status;
  note: string;
};

export type Beam = {
  id: string;
  a: Point;
  b: Point;
  style: BeamStyle;
  size: string;
  status: Status;
  note: string;
};

export type Post = {
  id: string;
  x: number;
  y: number;
  size: string;
  footing: boolean;
  status: Status;
  note: string;
};

export type SpanArrow = {
  id: string;
  x: number;
  y: number;
  rotation: number;
  lengthIn: number;
  callout: string;
  status: Status;
  note: string;
};

export const RAIL_SIDES = ["none", "left", "right", "both"] as const;
export type RailSide = (typeof RAIL_SIDES)[number];

export function railsFrom(value: unknown, legacyHandrail: unknown, fallback: RailSide): RailSide {
  if (value === "left" || value === "right" || value === "both" || value === "none") return value;
  if (legacyHandrail === false) return "none";
  if (legacyHandrail === true) return "both";
  return fallback;
}

export type StairRun = {
  id: string;
  x: number;
  y: number;
  widthIn: number;
  lengthIn: number;
  rotation: number;
  treads: number;
  direction: "up" | "down";
  rails: RailSide;
  riseNote: string;
  runNote: string;
  status: Status;
  note: string;
};

export type Landing = {
  id: string;
  x: number;
  y: number;
  widthIn: number;
  depthIn: number;
  rotation: number;
  rails: RailSide;
  status: Status;
  note: string;
};

export const FLOOR_MATERIALS = ["tile", "carpet", "hardwood", "lvp", "concrete", "paver"] as const;
export type FloorMaterial = (typeof FLOOR_MATERIALS)[number];

export const FLOOR_LABELS: Record<FloorMaterial, string> = {
  tile: "Tile",
  carpet: "Carpet",
  hardwood: "Hardwood",
  lvp: "LVP",
  concrete: "Concrete",
  paver: "Patio stone",
};

export const LAYER_PRESETS = [
  "Structure / Framing",
  "Flooring & Finishes",
  "Plumbing & Electrical",
  "Roofing",
  "Second Floor",
  "Deck / Exterior",
] as const;

export type FloorFinish = {
  id: string;
  points: Point[];
  material: FloorMaterial;
  /** Plank or paver direction, degrees. */
  grain: number;
  status: Status;
  note: string;
};

export type Zone = {
  id: string;
  kind: ZoneKind;
  points: Point[];
  /** Decking or slab joint direction, degrees. */
  boardAngle: number;
  status: Status;
  note: string;
};

export const MARKUP_COLORS = ["yellow", "red", "orange", "blue", "green"] as const;
export type MarkupColor = (typeof MARKUP_COLORS)[number];

export const MARKUP_SWATCH: Record<MarkupColor, { label: string; ink: string; wash: string }> = {
  yellow: { label: "Yellow", ink: "#8a6a08", wash: "#f0d56a" },
  red: { label: "Red / issue", ink: "#9b2c2c", wash: "#e7a09a" },
  orange: { label: "Orange / remodel", ink: "#a85a12", wash: "#f0c48a" },
  blue: { label: "Blue / existing", ink: "#1d4e89", wash: "#9ebcde" },
  green: { label: "Green", ink: "#246246", wash: "#9dccb0" },
};

export type MarkupMark = {
  id: string;
  kind: "highlight" | "pen";
  shape: "freehand" | "box";
  color: MarkupColor;
  /** Stroke width in inches. Box highlights ignore it. */
  width: number;
  points: Point[];
  note: string;
};

export type Callout = {
  id: string;
  x: number;
  y: number;
  label: string;
  status: Status;
  note: string;
};

export type ManualDimension = {
  id: string;
  a: Point;
  b: Point;
  /** Signed offset along the left-hand normal, in inches. */
  offset: number;
};

export type PlanNote = {
  id: string;
  n: number;
  x: number;
  y: number;
  tipX: number;
  tipY: number;
  title: string;
  body: string;
  trade: Category | "";
};

export type PlanPhoto = {
  id: string;
  n: number;
  x: number;
  y: number;
  /** Degrees. 0 faces east, -90 faces north (up the sheet). */
  rotation: number;
  caption: string;
  imageIds: string[];
};

export type PlanSymbol = {
  id: string;
  kind: SymbolKind;
  x: number;
  y: number;
  rotation: number;
  wallId: string | null;
  t: number | null;
  side: 1 | -1;
  widthIn: number | null;
  depthIn: number | null;
  status: Status;
  note: string;
};

export type RoomLabel = {
  id: string;
  name: string;
  x: number;
  y: number;
};

export type ManualRoom = {
  id: string;
  name: string;
  points: Point[];
};

export type Level = {
  id: string;
  name: string;
  sheet: "floor" | "deck";
  /** Draw order. Lower layers sit underneath and can ghost through. */
  order: number;
  visible: boolean;
  /** Layers that share a stack ghost over one another. Separate stacks do not. */
  stack: string;
  walls: Wall[];
  openings: Opening[];
  symbols: PlanSymbol[];
  labels: RoomLabel[];
  rooms: ManualRoom[];
  beams: Beam[];
  posts: Post[];
  spans: SpanArrow[];
  stairs: StairRun[];
  landings: Landing[];
  zones: Zone[];
  floors: FloorFinish[];
  callouts: Callout[];
  dimensions: ManualDimension[];
  notes: PlanNote[];
  photos: PlanPhoto[];
  markups: MarkupMark[];
};

export type ScopeItem = {
  id: string;
  origin: "suggested" | "manual";
  suggestionKey: string | null;
  category: Category;
  description: string;
  quantity: number;
  unit: Unit;
  location: string;
  notes: string;
  done: boolean;
  /** Sheet this line was counted from. Null on lines written before layers. */
  levelId: string | null;
  /** Construction status for suggested lines. Null on older manual lines. */
  status?: Status | null;
};

export type PlanDocument = {
  version: 1;
  feetPerSquare: number;
  snapInches: number;
  activeLevelId: string;
  levels: Level[];
  scope: ScopeItem[];
  layers: LayerVisibility;
  /** Faint drawing of lower layers in the active stack. */
  underlay: boolean;
  /** Makeup of each wall type. Layer totals set the drawn thickness. */
  wallAssemblies: WallAssemblies;
};

export type ProjectRecord = {
  id: string;
  name: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  jobAddress: string;
  jobDate: string;
  notes: string;
  document: PlanDocument;
  revision: number;
  createdByName: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
};

export type StatusTone = {
  id: Status;
  label: string;
  ink: string;
  wash: string;
};

export const FIELD_STATUSES = ["existing", "new", "remodel", "remove"] as const;

export const STATUS_TONES: StatusTone[] = [
  { id: "new", label: "New", ink: "#1d4e89", wash: "#d7e4f4" },
  { id: "existing", label: "Existing", ink: "#5e584f", wash: "#e4dfd4" },
  { id: "remodel", label: "Remodel", ink: "#c56a12", wash: "#f6e2c4" },
  { id: "remove", label: "Demo", ink: "#9b2c2c", wash: "#f3d4d1" },
  { id: "relocate", label: "Relocate", ink: "#1a5678", wash: "#d5e7f3" },
];

export function statusDash(status: Status): string | undefined {
  return status === "remove" ? "7 4" : undefined;
}

export function statusTone(status: Status): StatusTone {
  return STATUS_TONES.find((tone) => tone.id === status) ?? STATUS_TONES[0];
}

export type SymbolMeta = {
  kind: SymbolKind;
  label: string;
  short: string;
  group: SymbolGroup;
  /** Prefer a free point instead of sticking to the nearest wall. */
  floats: boolean;
  widthIn: number | null;
  depthIn: number | null;
};

export const SYMBOL_CATALOG: SymbolMeta[] = [
  { kind: "cabinet-base", label: "Base cabinet", short: "Base", group: "cabinet", floats: false, widthIn: 36, depthIn: 24 },
  { kind: "cabinet-upper", label: "Upper cabinet", short: "Upper", group: "cabinet", floats: false, widthIn: 30, depthIn: 12 },
  { kind: "cabinet-tall", label: "Tall / pantry", short: "Tall", group: "cabinet", floats: false, widthIn: 24, depthIn: 24 },
  { kind: "cabinet-island", label: "Island", short: "Island", group: "cabinet", floats: true, widthIn: 48, depthIn: 36 },
  { kind: "cabinet-vanity", label: "Vanity", short: "Vanity", group: "cabinet", floats: false, widthIn: 36, depthIn: 21 },
  { kind: "sink", label: "Sink", short: "Sink", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "toilet", label: "Toilet", short: "WC", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "tub", label: "Tub", short: "Tub", group: "plumbing", floats: true, widthIn: null, depthIn: null },
  { kind: "shower", label: "Shower", short: "Shower", group: "plumbing", floats: true, widthIn: null, depthIn: null },
  { kind: "water-heater", label: "Water heater", short: "WH", group: "plumbing", floats: true, widthIn: null, depthIn: null },
  { kind: "hose-bib", label: "Hose bib", short: "HB", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "washer-box", label: "Washer box", short: "WB", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "supply", label: "Supply", short: "Sup", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "drain", label: "Drain", short: "Dr", group: "plumbing", floats: false, widthIn: null, depthIn: null },
  { kind: "outlet", label: "Outlet", short: "Out", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "gfci", label: "GFCI outlet", short: "GFCI", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "outlet-220", label: "220V outlet", short: "220", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "switch", label: "Switch", short: "Sw", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "switch-3way", label: "3-way switch", short: "3-way", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "light", label: "Light", short: "Lt", group: "electrical", floats: true, widthIn: null, depthIn: null },
  { kind: "recessed", label: "Recessed light", short: "Rec", group: "electrical", floats: true, widthIn: null, depthIn: null },
  { kind: "fan", label: "Fan", short: "Fan", group: "electrical", floats: true, widthIn: null, depthIn: null },
  { kind: "panel", label: "Panel", short: "Pnl", group: "electrical", floats: false, widthIn: null, depthIn: null },
  { kind: "smoke", label: "Smoke / CO", short: "SD", group: "electrical", floats: true, widthIn: null, depthIn: null },
];

export function symbolMeta(kind: SymbolKind): SymbolMeta {
  return SYMBOL_CATALOG.find((item) => item.kind === kind) ?? SYMBOL_CATALOG[0];
}

export const DOOR_LABELS: Record<DoorStyle, string> = {
  interior: "Interior door",
  exterior: "Exterior door",
  sliding: "Sliding door",
  pocket: "Pocket door",
  bifold: "Bifold door",
  garage: "Garage door",
};

export const DOOR_DEFAULT_WIDTH: Record<DoorStyle, number> = {
  interior: 32,
  exterior: 36,
  sliding: 72,
  pocket: 30,
  bifold: 48,
  garage: 96,
};

export function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function blankLevel(name: string, sheet: Level["sheet"] = "floor", stack = "plan", order = 0): Level {
  return {
    id: uid("sheet"),
    name,
    sheet,
    order,
    visible: true,
    stack,
    walls: [],
    openings: [],
    symbols: [],
    labels: [],
    rooms: [],
    beams: [],
    posts: [],
    spans: [],
    stairs: [],
    landings: [],
    zones: [],
    floors: [],
    callouts: [],
    dimensions: [],
    notes: [],
    photos: [],
    markups: [],
  };
}

export function blankDocument(): PlanDocument {
  const level = blankLevel("Main");
  return {
    version: 1,
    feetPerSquare: 1,
    snapInches: 6,
    activeLevelId: level.id,
    levels: [level],
    scope: [],
    layers: defaultLayers(),
    underlay: true,
    wallAssemblies: defaultWallAssemblies(),
  };
}
