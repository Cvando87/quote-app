import { mergeSuggestions, suggestScope } from "./scope";
import { defaultWallAssemblies, type Level, type Opening, type PlanDocument, type PlanSymbol, type Wall } from "./types";

function wall(id: string, x1: number, y1: number, x2: number, y2: number, kind: Wall["kind"], status: Wall["status"], note = ""): Wall {
  return { id, a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, kind, status, note };
}

function opening(
  id: string,
  wallId: string,
  t: number,
  kind: Opening["kind"],
  widthIn: number,
  status: Opening["status"],
  extra: Partial<Opening> = {},
): Opening {
  return {
    id,
    wallId,
    t,
    kind,
    doorStyle: kind === "door" ? extra.doorStyle ?? "interior" : null,
    widthIn,
    hinge: extra.hinge ?? "start",
    swing: extra.swing ?? 1,
    header: extra.header ?? "",
    status,
    note: extra.note ?? "",
  };
}

function placed(
  id: string,
  kind: PlanSymbol["kind"],
  x: number,
  y: number,
  status: PlanSymbol["status"],
  extra: Partial<PlanSymbol> = {},
): PlanSymbol {
  return {
    id,
    kind,
    x,
    y,
    rotation: extra.rotation ?? 0,
    wallId: extra.wallId ?? null,
    t: extra.t ?? null,
    side: extra.side ?? 1,
    widthIn: extra.widthIn ?? null,
    depthIn: extra.depthIn ?? null,
    status,
    note: extra.note ?? "",
  };
}

function mainSheet(): Level {
  return {
    id: "main",
    name: "Structure / Framing",
    sheet: "floor",
    order: 0,
    visible: true,
    stack: "house",
    walls: [
      wall("w-n", 0, 0, 216, 0, "exterior-2x6", "existing"),
      wall("w-e", 216, 0, 216, 168, "exterior-2x6", "existing"),
      wall("w-s", 0, 168, 216, 168, "exterior-2x6", "existing"),
      wall("w-w", 0, 0, 0, 168, "exterior-2x6", "existing"),
      wall("w-v", 144, 0, 144, 168, "interior", "existing", "Existing plumbing wall"),
      wall("w-h", 144, 96, 216, 96, "interior", "new", "New wall to close the bath"),
      wall("w-pen", 36, 84, 108, 84, "interior", "remove", "Peninsula half-wall"),
    ],
    openings: [
      opening("o-win-sink", "w-n", 78 / 216, "window", 60, "new", { note: "Replace the window over the sink" }),
      opening("o-win-west", "w-w", 42 / 168, "window", 36, "existing"),
      opening("o-win-bath", "w-e", 36 / 168, "window", 36, "existing"),
      opening("o-entry", "w-s", 72 / 216, "door", 36, "existing", {
        doorStyle: "exterior",
        swing: -1,
        hinge: "start",
        note: "Existing entry, swings into the kitchen",
      }),
      opening("o-bath", "w-v", 56 / 168, "door", 32, "new", {
        doorStyle: "interior",
        swing: -1,
        hinge: "start",
      }),
      opening("o-laundry", "w-v", 148 / 168, "door", 30, "new", {
        doorStyle: "pocket",
        swing: -1,
        note: "Pocket into the laundry",
      }),
    ],
    symbols: [
      placed("s-base-n", "cabinet-base", 75, 0, "new", {
        wallId: "w-n",
        t: 75 / 216,
        side: 1,
        widthIn: 126,
        depthIn: 24,
        note: "Includes the sink base",
      }),
      placed("s-up-l", "cabinet-upper", 30, 0, "new", { wallId: "w-n", t: 30 / 216, side: 1, widthIn: 36, depthIn: 12 }),
      placed("s-up-r", "cabinet-upper", 123, 0, "new", { wallId: "w-n", t: 123 / 216, side: 1, widthIn: 30, depthIn: 12 }),
      placed("s-base-w", "cabinet-base", 0, 114, "new", { wallId: "w-w", t: 114 / 168, side: -1, widthIn: 84, depthIn: 24 }),
      placed("s-tall", "cabinet-tall", 144, 116, "new", { wallId: "w-v", t: 116 / 168, side: 1, widthIn: 24, depthIn: 24 }),
      placed("s-vanity", "cabinet-vanity", 186, 96, "new", { wallId: "w-h", t: (186 - 144) / 72, side: -1, widthIn: 36, depthIn: 21 }),
      placed("s-ksink", "sink", 78, 0, "relocate", { wallId: "w-n", t: 78 / 216, side: 1, note: "Relocate supply to the new sink base" }),
      placed("s-supply", "supply", 96, 0, "relocate", { wallId: "w-n", t: 96 / 216, side: 1 }),
      placed("s-drain", "drain", 84, 0, "relocate", { wallId: "w-n", t: 84 / 216, side: 1 }),
      placed("s-toilet", "toilet", 144, 22, "new", { wallId: "w-v", t: 22 / 168, side: -1 }),
      placed("s-shower", "shower", 196, 22, "new", { note: "36 x 36 corner shower" }),
      placed("s-vsink", "sink", 186, 96, "new", { wallId: "w-h", t: (186 - 144) / 72, side: -1 }),
      placed("s-washer", "washer-box", 216, 130, "new", { wallId: "w-e", t: 130 / 168, side: 1 }),
      placed("s-wh", "water-heater", 168, 146, "existing"),
      placed("s-bib", "hose-bib", 36, 168, "existing", { wallId: "w-s", t: 36 / 216, side: 1 }),
      placed("s-gfci", "gfci", 24, 0, "new", { wallId: "w-n", t: 24 / 216, side: 1, note: "Within 6 ft of the sink" }),
      placed("s-out-w", "outlet", 0, 90, "new", { wallId: "w-w", t: 90 / 168, side: -1 }),
      placed("s-out-s", "outlet", 30, 168, "new", { wallId: "w-s", t: 30 / 216, side: -1 }),
      placed("s-out-v", "outlet", 144, 150, "new", { wallId: "w-v", t: 150 / 168, side: 1 }),
      placed("s-out-e", "outlet", 216, 110, "new", { wallId: "w-e", t: 110 / 168, side: 1 }),
      placed("s-sw-entry", "switch", 100, 168, "new", { wallId: "w-s", t: 100 / 216, side: -1 }),
      placed("s-sw-bath", "switch", 144, 78, "new", { wallId: "w-v", t: 78 / 168, side: -1 }),
      placed("s-3way", "switch-3way", 120, 168, "new", { wallId: "w-s", t: 120 / 216, side: -1 }),
      placed("s-r1", "recessed", 40, 50, "new"),
      placed("s-r2", "recessed", 100, 50, "new"),
      placed("s-r3", "recessed", 40, 120, "new"),
      placed("s-r4", "recessed", 100, 120, "new"),
      placed("s-bath-light", "light", 180, 72, "new"),
      placed("s-fan", "fan", 180, 48, "new"),
      placed("s-smoke", "smoke", 72, 40, "new"),
      placed("s-panel", "panel", 200, 168, "existing", { wallId: "w-s", t: 200 / 216, side: -1 }),
    ],
    labels: [
      { id: "lab-kitchen", name: "Kitchen", x: 72, y: 120 },
      { id: "lab-bath", name: "Bath", x: 180, y: 48 },
      { id: "lab-laundry", name: "Laundry", x: 180, y: 132 },
    ],
    rooms: [],
    beams: [
      {
        id: "b-flush",
        a: { x: 36, y: 84 },
        b: { x: 108, y: 84 },
        style: "flush",
        size: "(2) 2x10",
        status: "new",
        note: "Replaces the peninsula. Bears on the posts.",
      },
    ],
    posts: [
      { id: "p-a", x: 36, y: 84, size: "4x4", footing: false, status: "new", note: "" },
      { id: "p-b", x: 108, y: 84, size: "4x4", footing: false, status: "new", note: "" },
    ],
    spans: [
      {
        id: "j-kitchen",
        x: 72,
        y: 48,
        rotation: 90,
        lengthIn: 96,
        callout: '2x10 @ 16" OC',
        status: "existing",
        note: "Existing ceiling joists, north-south.",
      },
    ],
    stairs: [
      {
        id: "s-stair",
        x: 84,
        y: 168,
        widthIn: 36,
        lengthIn: 72,
        rotation: 0,
        treads: 6,
        direction: "down",
        rails: "both",
        riseNote: "7-3/4 in rise",
        runNote: "10 in run",
        status: "new",
        note: "Down to the patio.",
      },
    ],
    landings: [
      { id: "s-land", x: 78, y: 240, widthIn: 48, depthIn: 36, rotation: 0, rails: "both", status: "new", note: "" },
    ],
    zones: [],
    floors: [],
    callouts: [{ id: "c-bearing", x: 108, y: 70, label: "Bearing", status: "new", note: "Post bears on the existing floor." }],
    dimensions: [],
    notes: [
      {
        id: "n1",
        n: 1,
        x: 48,
        y: 36,
        tipX: 78,
        tipY: 12,
        title: "Sink wall",
        body: "Replace the window. Relocate the supply and drain into the new sink base.",
        trade: "Plumbing",
      },
      {
        id: "n2",
        n: 2,
        x: 72,
        y: 118,
        tipX: 72,
        tipY: 90,
        title: "Peninsula",
        body: "Remove the half-wall. Set a flush beam and a post at each end.",
        trade: "Framing",
      },
    ],
    markups: [],
    photos: [
      {
        id: "pic1",
        n: 1,
        x: 40,
        y: 56,
        rotation: -90,
        caption: "Existing sink wall, looking north.",
        imageIds: ["demo-sink-photo"],
      },
    ],
  };
}

function finishesSheet(): Level {
  return {
    id: "finishes",
    name: "Flooring & Finishes",
    sheet: "floor",
    order: 1,
    visible: true,
    stack: "house",
    walls: [],
    openings: [],
    symbols: [],
    labels: [
      { id: "lab-f-kitchen", name: "Kitchen", x: 72, y: 84 },
      { id: "lab-f-bath", name: "Bath", x: 180, y: 48 },
      { id: "lab-f-laundry", name: "Laundry", x: 180, y: 132 },
    ],
    rooms: [],
    beams: [],
    posts: [],
    spans: [],
    stairs: [],
    landings: [],
    zones: [],
    floors: [
      {
        id: "f-hardwood",
        points: [
          { x: 6, y: 6 },
          { x: 138, y: 6 },
          { x: 138, y: 162 },
          { x: 6, y: 162 },
        ],
        material: "hardwood",
        grain: 0,
        status: "new",
        note: "white oak",
      },
      {
        id: "f-tile",
        points: [
          { x: 150, y: 6 },
          { x: 210, y: 6 },
          { x: 210, y: 90 },
          { x: 150, y: 90 },
        ],
        material: "tile",
        grain: 0,
        status: "new",
        note: "12×24 porcelain",
      },
      {
        id: "f-lvp",
        points: [
          { x: 150, y: 102 },
          { x: 210, y: 102 },
          { x: 210, y: 162 },
          { x: 150, y: 162 },
        ],
        material: "lvp",
        grain: 90,
        status: "new",
        note: "",
      },
      {
        id: "f-paver",
        points: [
          { x: 48, y: 180 },
          { x: 156, y: 180 },
          { x: 156, y: 234 },
          { x: 48, y: 234 },
        ],
        material: "paver",
        grain: 0,
        status: "new",
        note: "Patio stone at the stair",
      },
    ],
    callouts: [],
    dimensions: [],
    notes: [],
    photos: [],
    markups: [],
  };
}

function deckSheet(): Level {
  return {
    id: "deck",
    name: "Deck / Exterior",
    sheet: "deck",
    order: 0,
    visible: true,
    stack: "deck",
    walls: [
      wall("d-n", 0, 0, 144, 0, "railing", "new"),
      wall("d-e", 144, 0, 144, 120, "railing", "new"),
      wall("d-s", 0, 120, 144, 120, "railing", "new"),
      wall("d-w", 0, 0, 0, 120, "railing", "new"),
    ],
    openings: [
      opening("d-slider", "d-n", 0.5, "door", 72, "new", {
        doorStyle: "sliding",
        note: "Slider from the house",
      }),
    ],
    symbols: [placed("d-bib", "hose-bib", 144, 24, "existing", { wallId: "d-e", t: 24 / 120, side: 1 })],
    labels: [{ id: "lab-deck", name: "Deck", x: 72, y: 60 }],
    rooms: [],
    beams: [],
    posts: [{ id: "d-post", x: 12, y: 108, size: "6x6 PT", footing: true, status: "new", note: "Corner post on a footing." }],
    spans: [
      {
        id: "d-joist",
        x: 72,
        y: 48,
        rotation: 90,
        lengthIn: 72,
        callout: '2x8 @ 16" OC',
        status: "new",
        note: "",
      },
    ],
    stairs: [
      {
        id: "d-stair",
        x: 6,
        y: 120,
        widthIn: 36,
        lengthIn: 72,
        rotation: 0,
        treads: 6,
        direction: "up",
        rails: "both",
        riseNote: "7 in rise",
        runNote: "11 in run",
        status: "new",
        note: "Up to the deck.",
      },
    ],
    landings: [
      { id: "d-land", x: 0, y: 192, widthIn: 48, depthIn: 36, rotation: 0, rails: "both", status: "new", note: "" },
    ],
    zones: [
      {
        id: "d-zone",
        kind: "deck",
        points: [
          { x: 0, y: 0 },
          { x: 144, y: 0 },
          { x: 144, y: 120 },
          { x: 0, y: 120 },
        ],
        boardAngle: 0,
        status: "new",
        note: "Boards run east-west.",
      },
    ],
    floors: [],
    callouts: [{ id: "d-ledger", x: 72, y: 8, label: "Ledger", status: "new", note: "Ledger at the house." }],
    dimensions: [],
    notes: [],
    photos: [],
    markups: [],
  };
}

export const DEMO_PROJECT_ID = "demo-henderson";

export function demoDocument(): PlanDocument {
  const draft: PlanDocument = {
    version: 1,
    feetPerSquare: 1,
    snapInches: 6,
    activeLevelId: "main",
    levels: [mainSheet(), finishesSheet(), deckSheet()],
    underlay: true,
    scope: [],
    layers: {
      walls: true,
      structure: true,
      dimensions: true,
      openings: true,
      cabinets: true,
      plumbing: true,
      electrical: true,
      labels: true,
      notes: true,
    },
    wallAssemblies: defaultWallAssemblies(),
  };
  const suggested = suggestScope(draft);
  const demo = suggested.find((line) => line.suggestionKey === "wall:main:interior:remove");
  if (demo) {
    demo.done = true;
    demo.notes = "Peninsula half-wall. Haul it off.";
  }
  const manual = [
    {
      id: "scope-tile",
      origin: "manual" as const,
      suggestionKey: null,
      category: "Tile" as const,
      description: "Shower walls, cement board and tile to the ceiling",
      quantity: 70,
      unit: "SF" as const,
      location: "Bath · Structure / Framing",
      notes: "Include the niche.",
      done: false,
      levelId: "main",
    },
    {
      id: "scope-counters",
      origin: "manual" as const,
      suggestionKey: null,
      category: "Countertops" as const,
      description: "Kitchen counters, template after cabinets",
      quantity: 14,
      unit: "LF" as const,
      location: "Kitchen · Structure / Framing",
      notes: "",
      done: false,
      levelId: "main",
    },
    {
      id: "scope-paint",
      origin: "manual" as const,
      suggestionKey: null,
      category: "Paint" as const,
      description: "Walls and ceilings",
      quantity: 1,
      unit: "lot" as const,
      location: "Kitchen, bath, laundry",
      notes: "",
      done: false,
      levelId: "main",
    },
    {
      id: "scope-clean",
      origin: "manual" as const,
      suggestionKey: null,
      category: "Cleanup" as const,
      description: "Final clean",
      quantity: 1,
      unit: "lot" as const,
      location: "Structure / Framing",
      notes: "",
      done: false,
      levelId: "main",
    },
  ];
  draft.scope = mergeSuggestions(manual, suggested);
  // Keep the hand-written lines ahead of the generated ones? merge keeps existing order
  // then appends new keys. Manual was passed as existing, so they stay first.
  // Chris will want framing near the top. Put suggestions first, then manual.
  const suggestedIds = new Set(suggested.map((line) => line.suggestionKey));
  const generated = draft.scope.filter((line) => line.suggestionKey && suggestedIds.has(line.suggestionKey));
  const written = draft.scope.filter((line) => !line.suggestionKey);
  draft.scope = [...generated, ...written];
  return draft;
}

export const DEMO_META = {
  id: DEMO_PROJECT_ID,
  name: "Henderson kitchen & bath",
  clientName: "Henderson",
  clientPhone: "",
  clientEmail: "",
  jobAddress: "418 Maple Ridge Dr, Wayland, MI",
  jobDate: "2026-12-10",
  notes:
    "Sample walkthrough for a kitchen and bath remodel, plus a rear deck. Duplicate this project, or start a new one, for a real job.",
};
