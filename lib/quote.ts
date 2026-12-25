import { fieldNoteRows } from "./field-notes";
import { formatInches, formatQuantity, rectangleSize } from "./format";
import { roomSpaces, signedArea, wallLength } from "./geometry";
import { BEAM_LABELS, DOOR_LABELS, FLOOR_LABELS, WALL_LABELS, statusTone, symbolMeta, wallKindOf, type PlanDocument, type ProjectRecord, type Status } from "./types";

function countLine(label: string, status: Status, quantity: string): string {
  return `  ${label} — ${statusTone(status).label} — ${quantity}`;
}

export function quoteText(project: Pick<ProjectRecord, "clientName" | "clientPhone" | "clientEmail" | "jobAddress" | "notes">, document: PlanDocument): string {
  const lines: string[] = [];
  lines.push("THOMAS STREET CONSTRUCTION");
  lines.push("Plan Sketch — scope notes for a quote");
  lines.push("Field sketch for estimating. Not a construction document. No prices.");
  lines.push("");
  lines.push(`Client: ${project.clientName || "—"}`);
  lines.push(`Phone: ${project.clientPhone || "—"}`);
  lines.push(`Email: ${project.clientEmail || "—"}`);
  lines.push(`Address: ${project.jobAddress || "—"}`);
  if (project.notes.trim()) {
    lines.push("Blueprint notes:");
    lines.push(project.notes.trim());
  }
  lines.push("");
  lines.push(`Scale: 1 square = ${document.feetPerSquare === 1 ? "1 ft" : `${document.feetPerSquare} ft`}`);
  lines.push(`Snap: ${formatInches(document.snapInches)}`);
  lines.push("");
  lines.push("LAYERS");
  const ordered = [...document.levels].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  ordered.forEach((level, index) => {
    lines.push(`${index + 1}. ${level.name}${level.visible ? "" : " (hidden)"}`);
  });
  lines.push("");
  lines.push("ROOMS");
  for (const level of ordered) {
    const spaces = roomSpaces(level);
    lines.push(level.sheet === "deck" ? `${level.name} (deck)` : level.name);
    if (spaces.length === 0) {
      lines.push("  No closed rooms on this sheet.");
      continue;
    }
    for (const space of spaces) {
      const size = rectangleSize(space.points);
      const dims = size ? `${formatInches(size.width)} x ${formatInches(size.height)} — ` : "";
      lines.push(`  ${space.name} — ${dims}${formatQuantity(space.areaSf)} SF`);
    }
  }
  lines.push("");
  lines.push("ITEMS BY LAYER");
  for (const level of ordered) {
    lines.push(level.name);
    const work: string[] = [];
    const remain: string[] = [];
    const push = (status: Status, line: string) => {
      if (status === "existing") remain.push(line);
      else work.push(line);
    };
    const walls = new Map<string, number>();
    for (const wall of level.walls) {
      const key = `${wall.kind}|${wall.status}`;
      walls.set(key, (walls.get(key) ?? 0) + wallLength(wall));
    }
    if (walls.size === 0) work.push("  Walls: none");
    for (const [key, inches] of walls) {
      const [kind, status] = key.split("|") as [string, Status];
      push(status, countLine(WALL_LABELS[wallKindOf(kind)], status, `${formatQuantity(inches / 12)} LF`));
    }
    for (const beam of level.beams) {
      push(beam.status, countLine(`${BEAM_LABELS[beam.style]} ${beam.size}`, beam.status, `${formatQuantity(wallLength(beam) / 12)} LF`));
    }
    for (const post of level.posts) {
      push(post.status, countLine(`${post.size} post${post.footing ? " with footing" : ""}`, post.status, "1"));
    }
    for (const span of level.spans) push(span.status, countLine(`Joists ${span.callout}`, span.status, "1 lot"));
    for (const stair of level.stairs) {
      const rails = stair.rails === "none" ? "no handrail" : `handrail ${stair.rails}`;
      const rise = stair.riseNote.trim() ? `, ${stair.riseNote.trim()}` : "";
      const run = stair.runNote.trim() ? `, ${stair.runNote.trim()}` : "";
      push(stair.status, countLine(`Stair, ${stair.treads} treads, ${formatInches(stair.widthIn)} wide, ${stair.direction}, ${rails}${rise}${run}`, stair.status, "1"));
    }
    for (const landing of level.landings) {
      const rails = landing.rails === "none" ? "no handrail" : `handrail ${landing.rails}`;
      push(landing.status, countLine(`Landing ${formatInches(landing.widthIn)} × ${formatInches(landing.depthIn)}, ${rails}`, landing.status, "1"));
    }
    for (const floor of level.floors) {
      const area = Math.abs(signedArea(floor.points)) / 144;
      const note = floor.note.trim() ? ` — ${floor.note.trim()}` : "";
      push(floor.status, countLine(`${FLOOR_LABELS[floor.material]}${note}`, floor.status, `${formatQuantity(Math.round(area * 10) / 10)} SF`));
    }
    for (const zone of level.zones) {
      const area = Math.abs(signedArea(zone.points)) / 144;
      push(zone.status, countLine(`${zone.kind} area`, zone.status, `${formatQuantity(Math.round(area * 10) / 10)} SF`));
    }
    const openings = new Map<string, { label: string; status: Status; count: number }>();
    for (const opening of level.openings) {
      const name = opening.kind === "window" ? "Window" : opening.kind === "cased" ? "Cased opening" : DOOR_LABELS[opening.doorStyle ?? "interior"];
      const label = `${name} ${formatInches(opening.widthIn)}`;
      const key = `${label}|${opening.status}`;
      const group = openings.get(key) ?? { label, status: opening.status, count: 0 };
      group.count += 1;
      openings.set(key, group);
    }
    for (const group of openings.values()) push(group.status, countLine(group.label, group.status, String(group.count)));
    const symbols = new Map<string, { label: string; status: Status; count: number; inches: number; cabinet: boolean }>();
    for (const symbol of level.symbols) {
      const meta = symbolMeta(symbol.kind);
      const key = `${symbol.kind}|${symbol.status}`;
      const group = symbols.get(key) ?? {
        label: meta.label,
        status: symbol.status,
        count: 0,
        inches: 0,
        cabinet: meta.group === "cabinet",
      };
      group.count += 1;
      group.inches += symbol.widthIn ?? meta.widthIn ?? 0;
      symbols.set(key, group);
    }
    for (const group of symbols.values()) {
      const quantity = group.cabinet ? `${formatQuantity(group.inches / 12)} LF` : String(group.count);
      push(group.status, countLine(group.label, group.status, quantity));
    }
    lines.push(...work);
    if (remain.length > 0) {
      lines.push("  Existing to remain");
      lines.push(...remain);
    }
  }
  lines.push("");
  lines.push("FIELD NOTES");
  let anyNote = false;
  for (const level of ordered) {
    for (const row of fieldNoteRows(level)) {
      anyNote = true;
      lines.push(`${row.pin} ${level.name} — ${row.title}`);
      if (row.details.trim()) lines.push(`  ${row.details.trim()}`);
    }
  }
  if (!anyNote) lines.push("No pinned notes or photos.");
  lines.push("");
  lines.push("SCOPE OF WORK");
  if (document.scope.length === 0) lines.push("No scope lines yet.");
  const grouped = new Map<string, typeof document.scope>();
  for (const level of ordered) grouped.set(level.id, []);
  const loose: typeof document.scope = [];
  for (const item of document.scope) {
    const bucket = item.levelId ? grouped.get(item.levelId) : undefined;
    if (bucket) bucket.push(item);
    else loose.push(item);
  }
  let index = 0;
  const writeItems = (items: typeof document.scope) => {
    for (const item of items) {
      index += 1;
      const mark = item.done ? "[x]" : "[ ]";
      lines.push(
        `${index}. ${mark} ${item.category} — ${item.status ? `${statusTone(item.status).label} — ` : ""}${item.description} — ${formatQuantity(item.quantity)} ${item.unit} — ${item.location || "—"}`,
      );
      if (item.notes.trim()) lines.push(`   ${item.notes.trim()}`);
    }
  };
  for (const level of ordered) {
    const items = grouped.get(level.id) ?? [];
    if (items.length === 0) continue;
    lines.push(level.name);
    writeItems(items);
  }
  if (loose.length > 0) {
    lines.push("Other");
    writeItems(loose);
  }
  lines.push("");
  lines.push("Thomas Street Construction LLC · Wayland / Grand Rapids, Michigan");
  return lines.join("\n");
}
