import { fieldNoteRows } from "./field-notes";
import { formatQuantity } from "./format";
import { roomSpaces, signedArea, wallLength } from "./geometry";
import { zipStore } from "./zip-store";
import {
  FLOOR_LABELS,
  WALL_LABELS,
  statusTone,
  symbolMeta,
  wallKindOf,
  type PlanDocument,
  type ProjectRecord,
  type Status,
} from "./types";

type Cell = string | number;

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function colName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function sheetXml(rows: Cell[][]): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, colIndex) => {
          const ref = `${colName(colIndex)}${rowIndex + 1}`;
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${xml(String(cell))}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

function workbookXml(names: string[]): string {
  const sheets = names
    .map((name, index) => `<sheet name="${xml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets}</sheets></workbook>`;
}

function relsXml(count: number): string {
  const items = Array.from({ length: count }, (_, index) => {
    return `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

export function materialsRows(document: PlanDocument): Cell[][] {
  const rows: Cell[][] = [["Layer", "Item", "Quantity", "Unit", "Status"]];
  const remain: Cell[][] = [];
  const ordered = [...document.levels].sort((a, b) => a.order - b.order);
  const push = (status: Status, row: Cell[]) => {
    if (status === "existing") remain.push(row);
    else rows.push(row);
  };
  for (const level of ordered) {
    const walls = new Map<string, { inches: number; kind: string; status: Status }>();
    for (const wall of level.walls) {
      const key = `${wall.kind}|${wall.status}`;
      const group = walls.get(key) ?? { inches: 0, kind: wall.kind, status: wall.status };
      group.inches += wallLength(wall);
      walls.set(key, group);
    }
    for (const group of walls.values()) {
      push(group.status, [level.name, WALL_LABELS[wallKindOf(group.kind)], Math.round((group.inches / 12) * 10) / 10, "LF", statusTone(group.status).label]);
    }
    for (const beam of level.beams) {
      push(beam.status, [level.name, `Beam ${beam.size}`, Math.round((wallLength(beam) / 12) * 10) / 10, "LF", statusTone(beam.status).label]);
    }
    for (const post of level.posts) {
      push(post.status, [level.name, `${post.size} post`, 1, "ea", statusTone(post.status).label]);
    }
    for (const stair of level.stairs) {
      push(stair.status, [level.name, `Stair ${stair.treads} treads`, 1, "ea", statusTone(stair.status).label]);
      if (stair.rails !== "none") {
        const sides = stair.rails === "both" ? 2 : 1;
        push(stair.status, [level.name, `Stair handrail ${stair.rails}`, Math.round((stair.lengthIn * sides) / 12 * 10) / 10, "LF", statusTone(stair.status).label]);
      }
    }
    for (const landing of level.landings) {
      push(landing.status, [level.name, "Landing", 1, "ea", statusTone(landing.status).label]);
      if (landing.rails !== "none") {
        const inches = landing.rails === "both" ? landing.depthIn * 2 + landing.widthIn : landing.depthIn;
        push(landing.status, [level.name, `Landing handrail ${landing.rails}`, Math.round((inches / 12) * 10) / 10, "LF", statusTone(landing.status).label]);
      }
    }
    const floors = new Map<string, { area: number; material: string; status: Status }>();
    for (const floor of level.floors) {
      const key = `${floor.material}|${floor.status}`;
      const group = floors.get(key) ?? { area: 0, material: floor.material, status: floor.status };
      group.area += Math.abs(signedArea(floor.points)) / 144;
      floors.set(key, group);
    }
    for (const group of floors.values()) {
      push(group.status, [level.name, FLOOR_LABELS[group.material as keyof typeof FLOOR_LABELS], Math.round(group.area * 10) / 10, "SF", statusTone(group.status).label]);
    }
    const openings = new Map<string, { label: string; count: number; status: Status }>();
    for (const opening of level.openings) {
      const label = `${opening.kind} ${formatQuantity(opening.widthIn)} in`;
      const key = `${label}|${opening.status}`;
      const group = openings.get(key) ?? { label, count: 0, status: opening.status };
      group.count += 1;
      openings.set(key, group);
    }
    for (const group of openings.values()) {
      push(group.status, [level.name, group.label, group.count, "ea", statusTone(group.status).label]);
    }
    const cabinets = new Map<string, { inches: number; status: Status }>();
    const fixtures = new Map<string, { count: number; label: string; status: Status; group: string }>();
    for (const symbol of level.symbols) {
      const meta = symbolMeta(symbol.kind);
      if (meta.group === "cabinet") {
        const key = `${symbol.status}`;
        const group = cabinets.get(key) ?? { inches: 0, status: symbol.status };
        group.inches += symbol.widthIn ?? meta.widthIn ?? 0;
        cabinets.set(key, group);
      } else if (meta.group === "plumbing" || meta.group === "electrical") {
        const key = `${symbol.kind}|${symbol.status}`;
        const group = fixtures.get(key) ?? { count: 0, label: meta.label, status: symbol.status, group: meta.group };
        group.count += 1;
        fixtures.set(key, group);
      }
    }
    for (const group of cabinets.values()) {
      push(group.status, [level.name, "Cabinets", Math.round((group.inches / 12) * 10) / 10, "LF", statusTone(group.status).label]);
    }
    for (const group of fixtures.values()) {
      push(group.status, [level.name, group.label, group.count, "ea", statusTone(group.status).label]);
    }
  }
  if (remain.length > 0) {
    rows.push([]);
    rows.push(["", "Existing to remain", "", "", "Existing"]);
    rows.push(...remain);
  }
  return rows;
}

export function buildWorkbook(
  project: Pick<ProjectRecord, "clientName" | "clientPhone" | "clientEmail" | "jobAddress" | "notes">,
  document: PlanDocument,
): Uint8Array {
  const ordered = [...document.levels].sort((a, b) => a.order - b.order);
  let rooms = 0;
  let area = 0;
  for (const level of ordered) {
    for (const space of roomSpaces(level)) {
      rooms += 1;
      area += space.areaSf;
    }
  }
  const summary: Cell[][] = [
    ["Thomas Street Construction"],
    ["Plan sketch for estimating. No prices."],
    [],
    ["Client", project.clientName || ""],
    ["Phone", project.clientPhone || ""],
    ["Email", project.clientEmail || ""],
    ["Address", project.jobAddress || ""],
    ["Rooms", rooms],
    ["Room area SF", Math.round(area * 10) / 10],
    ["Blueprint notes", project.notes || ""],
    [],
    ["Layers"],
    ...ordered.map((level, index) => [`${index + 1}`, level.name]),
  ];
  const scope: Cell[][] = [["Layer", "Trade", "Description", "Qty", "Unit", "Room/Location", "Status", "Notes"]];
  const levelName = new Map(document.levels.map((level) => [level.id, level.name]));
  for (const item of document.scope) {
    scope.push([
      item.levelId ? levelName.get(item.levelId) ?? "" : "",
      item.category,
      item.description,
      item.quantity,
      item.unit,
      item.location,
      item.status ? statusTone(item.status).label : item.done ? "Done" : "Open",
      item.notes,
    ]);
  }
  const notes: Cell[][] = [["Pin", "Layer", "Title/Caption", "Details", "Photo filename"]];
  for (const level of ordered) {
    for (const row of fieldNoteRows(level)) {
      notes.push([row.pin, level.name, row.title, row.details, row.photoFiles]);
    }
  }
  const encoder = new TextEncoder();
  const sheets = [summary, scope, materialsRows(document), notes];
  const names = ["Project Summary", "Scope by Layer", "Materials & Counts", "Field Notes & Photos"];
  return zipStore([
    { name: "[Content_Types].xml", data: encoder.encode(CONTENT_TYPES) },
    { name: "_rels/.rels", data: encoder.encode(ROOT_RELS) },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml(names)) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(relsXml(4)) },
    ...sheets.map((rows, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, data: encoder.encode(sheetXml(rows)) })),
  ]);
}
