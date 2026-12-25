import { add, findFaces, labelForFace, mul, pointAlong, pointInPoly, roomSpaces, signedArea, wallLength, wallNormal, type Face } from "./geometry";
import { formatInches, formatQuantity } from "./format";
import {
  BEAM_LABELS,
  DOOR_LABELS,
  FLOOR_LABELS,
  uid,
  symbolMeta,
  type Level,
  type PlanDocument,
  type Point,
  type ScopeItem,
  type Status,
  type SymbolKind,
  type Wall,
} from "./types";

const ACTIONABLE = new Set<Status>(["new", "remodel", "remove", "relocate"]);

function actionWord(status: Status, fallback: string): string {
  if (status === "remove") return "Demo";
  if (status === "relocate") return "Relocate";
  if (status === "remodel") return "Remodel";
  return fallback;
}

function tagged(status: Status, text: string): string {
  if (status === "new") return text;
  return `${actionWord(status, "New")} ${text}`;
}

function roundLf(inches: number): number {
  return Math.round((inches / 12) * 10) / 10;
}

function phraseNoun(label: string): string {
  if (/^[A-Z0-9]{2}/.test(label)) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

function wallScopeName(kind: Wall["kind"]): string {
  switch (kind) {
    case "exterior-2x6":
      return "exterior wall (2×6)";
    case "exterior-2x4":
      return "exterior wall (2×4)";
    case "interior":
      return "interior wall (2×4)";
    case "half":
      return "half wall";
    case "foundation":
      return "foundation wall";
    case "retaining":
      return "retaining wall";
    case "railing":
      return "deck railing";
    case "divider":
      return "room divider";
  }
}

function cabinetScopeName(kind: SymbolKind): string {
  switch (kind) {
    case "cabinet-base":
      return "base cabinets";
    case "cabinet-upper":
      return "upper cabinets";
    case "cabinet-tall":
      return "tall cabinets";
    case "cabinet-island":
      return "island cabinets";
    case "cabinet-vanity":
      return "vanity cabinets";
    default:
      return "cabinets";
  }
}

function locationNear(level: Level, faces: Face[], point: Point, normal?: Point): string {
  const probes = [point];
  if (normal) {
    probes.push(add(point, mul(normal, 10)), add(point, mul(normal, -10)));
  }
  const names = new Set<string>();
  for (const probe of probes) {
    for (const face of faces) {
      if (!pointInPoly(probe, face.points)) continue;
      const label = labelForFace(level, face);
      if (label?.name.trim()) names.add(label.name.trim());
    }
  }
  const rooms = [...names];
  if (rooms.length === 0) return level.name;
  if (rooms.length === 1 && rooms[0].toLowerCase() === level.name.toLowerCase()) return level.name;
  return `${rooms.join(" / ")} · ${level.name}`;
}

let scopeLevelId: string | null = null;

function item(partial: Omit<ScopeItem, "id" | "origin" | "done" | "notes" | "levelId" | "status"> & { notes?: string; levelId?: string | null; status?: Status | null }): ScopeItem {
  return {
    id: uid("scope"),
    origin: "suggested",
    done: false,
    notes: partial.notes ?? "",
    suggestionKey: partial.suggestionKey,
    category: partial.category,
    description: partial.description,
    quantity: partial.quantity,
    unit: partial.unit,
    location: partial.location,
    levelId: partial.levelId ?? scopeLevelId,
    status: partial.status ?? null,
  };
}

export function suggestScope(document: PlanDocument): ScopeItem[] {
  const lines: ScopeItem[] = [];

  for (const level of document.levels) {
    scopeLevelId = level.id;
    const faces = findFaces(level.walls);
    const wallGroups = new Map<string, { inches: number; kind: Wall["kind"]; status: Status }>();
    for (const wall of level.walls) {
      if (wall.kind === "divider" || !ACTIONABLE.has(wall.status)) continue;
      const key = `${wall.kind}|${wall.status}`;
      const group = wallGroups.get(key) ?? { inches: 0, kind: wall.kind, status: wall.status };
      group.inches += wallLength(wall);
      wallGroups.set(key, group);
    }
    for (const group of wallGroups.values()) {
      const lf = roundLf(group.inches);
      if (lf <= 0) continue;
      const action = actionWord(group.status, "New");
      const named = wallScopeName(group.kind);
      const deckEdge = group.kind === "railing" || (level.sheet === "deck" && group.kind.startsWith("exterior"));
      lines.push(
        item({
          suggestionKey: `wall:${level.id}:${group.kind}:${group.status}`,
          category: group.status === "remove" ? "Demo" : deckEdge ? "Decking" : group.kind === "retaining" ? "Exterior" : "Framing",
          description: `${action} ${named}`,
          quantity: lf,
          unit: "LF",
          location: level.name,
          status: group.status,
        }),
      );
    }

    const openings = new Map<string, { count: number; description: string; status: Status; kind: "window" | "door" | "cased"; location: string }>();
    for (const opening of level.openings) {
      if (!ACTIONABLE.has(opening.status)) continue;
      const wall = level.walls.find((candidate) => candidate.id === opening.wallId);
      if (!wall) continue;
      const center = pointAlong(wall, opening.t);
      const style = opening.kind === "window" ? "Window" : opening.kind === "cased" ? "Cased opening" : DOOR_LABELS[opening.doorStyle ?? "interior"];
      const header = opening.header.trim() ? `, header ${opening.header.trim()}` : "";
      const description = `${style} ${formatInches(opening.widthIn)} wide${header}`;
      const location = locationNear(level, faces, center, wallNormal(wall));
      const key = `${opening.kind}|${opening.doorStyle ?? ""}|${Math.round(opening.widthIn)}|${opening.status}|${location}`;
      const existing = openings.get(key);
      if (existing) existing.count += 1;
      else {
        openings.set(key, {
          count: 1,
          description,
          status: opening.status,
          kind: opening.kind,
          location,
        });
      }
    }
    for (const [key, group] of openings) {
      const verb = group.status === "new" ? "" : `${actionWord(group.status, "New")} `;
      lines.push(
        item({
          suggestionKey: `opening:${level.id}:${key}`,
          category: group.status === "remove" ? "Demo" : "Windows & Doors",
          description: `${verb}${group.description}`,
          quantity: group.count,
          unit: "ea",
          location: group.location,
          status: group.status,
        }),
      );
    }

    const symbols = new Map<string, { count: number; inches: number; kind: SymbolKind; status: Status; location: string }>();
    for (const symbol of level.symbols) {
      if (!ACTIONABLE.has(symbol.status)) continue;
      const meta = symbolMeta(symbol.kind);
      const host = symbol.wallId ? level.walls.find((wall) => wall.id === symbol.wallId) : undefined;
      const anchor = host && symbol.t !== null ? pointAlong(host, symbol.t) : { x: symbol.x, y: symbol.y };
      const intoRoom = host ? mul(wallNormal(host), (symbol.side || 1) * 14) : undefined;
      const location = locationNear(level, faces, intoRoom ? add(anchor, intoRoom) : anchor);
      const key = `${symbol.kind}|${symbol.status}|${location}`;
      const width = symbol.widthIn ?? meta.widthIn ?? 0;
      const group = symbols.get(key) ?? { count: 0, inches: 0, kind: symbol.kind, status: symbol.status, location };
      group.count += 1;
      group.inches += width;
      symbols.set(key, group);
    }
    for (const [key, group] of symbols) {
      const meta = symbolMeta(group.kind);
      const verb = actionWord(group.status, meta.group === "plumbing" ? "Set" : "New");
      const cabinet = meta.group === "cabinet";
      const noun = cabinet ? cabinetScopeName(group.kind) : phraseNoun(meta.label);
      lines.push(
        item({
          suggestionKey: `symbol:${level.id}:${key}`,
          category: group.status === "remove" ? "Demo" : cabinet ? "Cabinets" : meta.group === "plumbing" ? "Plumbing" : "Electrical",
          description: `${verb} ${noun}`,
          quantity: cabinet ? roundLf(group.inches) : group.count,
          unit: cabinet ? "LF" : "ea",
          location: group.location,
          status: group.status,
        }),
      );
    }

    for (const beam of level.beams) {
      if (!ACTIONABLE.has(beam.status)) continue;
      const lf = roundLf(wallLength(beam));
      if (lf <= 0) continue;
      const verb = actionWord(beam.status, "Set");
      lines.push(
        item({
          suggestionKey: `beam:${level.id}:${beam.id}`,
          category: beam.status === "remove" ? "Demo" : "Framing",
          description: `${verb} ${BEAM_LABELS[beam.style].toLowerCase()} ${beam.size}`,
          quantity: lf,
          unit: "LF",
          location: level.name,
          status: beam.status,
        }),
      );
    }
    const posts = new Map<string, { count: number; size: string; status: Status }>();
    for (const post of level.posts) {
      if (!ACTIONABLE.has(post.status)) continue;
      const key = `${post.size}|${post.status}|${post.footing ? "f" : ""}`;
      const group = posts.get(key) ?? { count: 0, size: post.size, status: post.status };
      group.count += 1;
      posts.set(key, group);
    }
    for (const [key, group] of posts) {
      const footing = key.endsWith("|f");
      const verb = actionWord(group.status, "Set");
      lines.push(
        item({
          suggestionKey: `post:${level.id}:${key}`,
          category: group.status === "remove" ? "Demo" : "Framing",
          description: `${verb} ${group.size} post${footing ? " with footing" : ""}`,
          quantity: group.count,
          unit: "ea",
          location: level.name,
          status: group.status,
        }),
      );
    }
    for (const span of level.spans) {
      if (!ACTIONABLE.has(span.status)) continue;
      lines.push(
        item({
          suggestionKey: `span:${level.id}:${span.id}`,
          category: "Framing",
          description: tagged(span.status, `Joists ${span.callout}`),
          quantity: 1,
          unit: "lot",
          location: level.name,
          status: span.status,
        }),
      );
    }
    for (const stair of level.stairs) {
      if (!ACTIONABLE.has(stair.status)) continue;
      lines.push(
        item({
          suggestionKey: `stair:${level.id}:${stair.id}`,
          category: stair.status === "remove" ? "Demo" : "Framing",
          description: tagged(stair.status, stairDescription(stair)),
          quantity: 1,
          unit: "ea",
          location: level.name,
          status: stair.status,
        }),
      );
      if (stair.rails !== "none") {
        const sides = stair.rails === "both" ? 2 : 1;
        lines.push(
          item({
            suggestionKey: `stair-rail:${level.id}:${stair.id}`,
            category: "Framing",
            description: tagged(stair.status, `Stair handrail, ${stair.rails}`),
            quantity: roundLf(stair.lengthIn * sides),
            unit: "LF",
            location: level.name,
            status: stair.status,
          }),
        );
      }
    }
    for (const landing of level.landings) {
      if (!ACTIONABLE.has(landing.status) || landing.rails === "none") continue;
      const inches = landing.rails === "both" ? landing.depthIn * 2 + landing.widthIn : landing.depthIn;
      lines.push(
        item({
          suggestionKey: `landing-rail:${level.id}:${landing.id}`,
          category: "Framing",
          description: tagged(landing.status, `Landing handrail, ${landing.rails}`),
          quantity: roundLf(inches),
          unit: "LF",
          location: level.name,
          status: landing.status,
        }),
      );
    }
    for (const floor of level.floors) {
      if (!ACTIONABLE.has(floor.status)) continue;
      const area = Math.abs(signedArea(floor.points)) / 144;
      if (area < 1) continue;
      const note = floor.note.trim();
      lines.push(
        item({
          suggestionKey: `floor:${level.id}:${floor.id}`,
          category: "Flooring",
          description: tagged(floor.status, `${FLOOR_LABELS[floor.material]}${note ? ` — ${note}` : ""}`),
          quantity: Math.round(area * 10) / 10,
          unit: "SF",
          location: level.name,
          status: floor.status,
        }),
      );
    }
    for (const zone of level.zones) {
      if (!ACTIONABLE.has(zone.status)) continue;
      const area = Math.abs(signedArea(zone.points)) / 144;
      if (area < 1) continue;
      const name = zone.kind === "deck" ? "Deck boards" : zone.kind === "porch" ? "Porch surface" : "Slab";
      lines.push(
        item({
          suggestionKey: `zone:${level.id}:${zone.id}`,
          category: zone.kind === "deck" ? "Decking" : "Exterior",
          description: tagged(zone.status, name),
          quantity: Math.round(area * 10) / 10,
          unit: "SF",
          location: level.name,
          status: zone.status,
        }),
      );
    }

    const deckZone = level.zones.some((zone) => zone.kind === "deck" && ACTIONABLE.has(zone.status));
    const finished = level.floors.some((floor) => ACTIONABLE.has(floor.status));
    for (const space of roomSpaces(level)) {
      const named = space.name === "Room" ? "unnamed room" : space.name;
      const deck = level.sheet === "deck";
      if (deck && deckZone) continue;
      if (!deck && finished) continue;
      const sameName = space.name.trim().toLowerCase() === level.name.trim().toLowerCase();
      lines.push(
        item({
          suggestionKey: `area:${level.id}:${space.id}`,
          category: deck ? "Decking" : "Flooring",
          description: deck ? (sameName ? "Deck boards" : `Deck boards — ${named}`) : `Flooring — ${named}`,
          quantity: Math.round(space.areaSf * 10) / 10,
          unit: "SF",
          location: sameName ? level.name : `${space.name} · ${level.name}`,
        }),
      );
    }
  }

  scopeLevelId = null;
  return lines.filter((line) => line.quantity > 0);
}

function stairDescription(stair: { treads: number; widthIn: number; rails: string; riseNote: string; runNote: string; direction: string }): string {
  const rails = stair.rails === "none" ? "" : `, handrail ${stair.rails}`;
  const rise = stair.riseNote.trim() ? `, ${stair.riseNote.trim()}` : "";
  const run = stair.runNote.trim() ? `, ${stair.runNote.trim()}` : "";
  return `Stair, ${stair.treads} treads, ${formatInches(stair.widthIn)} wide, ${stair.direction}${rails}${rise}${run}`;
}

export function mergeSuggestions(existing: ScopeItem[], suggested: ScopeItem[]): ScopeItem[] {
  const fresh = new Map(suggested.map((line) => [line.suggestionKey ?? "", line]));
  const keptKeys = new Set<string>();
  const next: ScopeItem[] = [];
  for (const line of existing) {
    if (line.origin === "manual" || !line.suggestionKey) {
      next.push(line);
      if (line.suggestionKey) keptKeys.add(line.suggestionKey);
      continue;
    }
    const update = fresh.get(line.suggestionKey);
    if (!update) continue;
    keptKeys.add(line.suggestionKey);
    next.push({
      ...line,
      category: update.category,
      description: update.description,
      quantity: update.quantity,
      unit: update.unit,
      location: update.location,
      levelId: update.levelId,
      status: update.status ?? line.status ?? null,
    });
  }
  for (const line of suggested) {
    if (!line.suggestionKey || keptKeys.has(line.suggestionKey)) continue;
    next.push(line);
  }
  return next;
}

export function scopeSummary(item: ScopeItem): string {
  return `${formatQuantity(item.quantity)} ${item.unit}`;
}
