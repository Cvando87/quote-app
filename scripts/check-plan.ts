import assert from "node:assert/strict";
import { collectAlignRefs, inferAlignment, openingJambs } from "../lib/align";
import { formatInches, parseInchPart, parseLengthToInches } from "../lib/format";
import { findFaces, gridSnap, roomSpaces } from "../lib/geometry";
import { quoteText } from "../lib/quote";
import { mergeSuggestions, suggestScope } from "../lib/scope";
import { DEMO_META, demoDocument } from "../lib/sample";
import { materialsRows } from "../lib/workbook";
import { buildPlanFile, parsePlanFile } from "../lib/plan-file";
import { normalizeDocument } from "../lib/validate";
import { resizeWall } from "../lib/resize";
import { defaultWallAssemblies, wallThickness, type ScopeItem } from "../lib/types";
import { wallOutline } from "../lib/wall-join";
import { snapToWallCenter } from "../lib/wall-snap";
import { formatSixteenths } from "../lib/format";

const document = demoDocument();
const main = document.levels.find((level) => level.id === "main")!;
const deck = document.levels.find((level) => level.id === "deck")!;
const finishes = document.levels.find((level) => level.id === "finishes")!;
const mainFaces = findFaces(main.walls);
const deckFaces = findFaces(deck.walls);

const mainAreas = mainFaces.map((face) => Math.round(face.areaSf)).sort((a, b) => a - b);
assert.deepEqual(mainAreas, [36, 48, 168], `main rooms ${mainAreas.join(",")}`);
assert.equal(Math.round(deckFaces[0]?.areaSf ?? 0), 120);

const spaces = roomSpaces(main);
assert.equal(spaces.find((space) => space.name === "Kitchen")?.areaSf, 168);
assert.ok(spaces.find((space) => space.name === "Bath"));
assert.ok(spaces.find((space) => space.name === "Laundry"));

const suggested = suggestScope({ ...document, scope: [] });
const qty = (key: string) => suggested.find((line) => line.suggestionKey === key)?.quantity;
assert.equal(qty("wall:main:interior:new"), 6);
assert.equal(qty("wall:main:interior:remove"), 6);
assert.equal(qty("wall:deck:railing:new"), 44);
assert.equal(suggested.find((line) => line.suggestionKey === "wall:deck:railing:new")?.category, "Decking");
assert.ok(suggested.some((line) => line.description.toLowerCase().includes("flush beam")));
assert.ok(suggested.some((line) => line.description.includes("6x6 PT")));
assert.ok(suggested.some((line) => line.description.startsWith("Stair")));
assert.ok(suggested.some((line) => line.category === "Decking" && line.quantity === 120));
assert.equal(suggested.find((line) => line.suggestionKey === "wall:main:interior:new")?.category, "Framing");
assert.ok(suggested.some((line) => line.category === "Windows & Doors" && line.description.includes("5'-0")));
assert.ok(suggested.some((line) => line.category === "Electrical" && line.description.toLowerCase().includes("outlet")));
assert.ok(suggested.some((line) => line.category === "Plumbing" && line.description.toLowerCase().includes("toilet")));
assert.ok(suggested.some((line) => line.description.toLowerCase().includes("base cabinet")));
assert.ok(suggested.some((line) => line.category === "Flooring" && line.quantity === 168));
assert.ok(finishes.floors.some((floor) => floor.material === "hardwood"));
assert.ok(finishes.floors.some((floor) => floor.material === "tile"));
assert.ok(finishes.floors.some((floor) => floor.material === "paver"));
assert.ok(suggested.some((line) => line.suggestionKey === "floor:finishes:f-hardwood" && line.levelId === "finishes"));
assert.ok(suggested.some((line) => line.description.startsWith("Stair") && line.description.includes("handrail")));
assert.equal(main.stairs[0]?.rails, "both");
assert.equal(document.underlay, true);

const manual: ScopeItem = {
  id: "keep",
  origin: "manual",
  suggestionKey: "wall:main:interior:new",
  category: "Framing",
  description: "Hand edited wall",
  quantity: 99,
  unit: "LF",
  location: "Kitchen",
  notes: "leave this",
  done: true,
  levelId: "main",
};
const merged = mergeSuggestions([manual], suggested);
assert.equal(merged.filter((line) => line.suggestionKey === "wall:main:interior:new").length, 1);
assert.equal(merged.find((line) => line.id === "keep")?.description, "Hand edited wall");

const roundTrip = normalizeDocument(JSON.parse(JSON.stringify(document)));
assert.equal(roundTrip.levels[0].walls.length, main.walls.length);
assert.equal(roundTrip.scope.length, document.scope.length);
assert.equal(wallThickness("exterior-2x6", document.wallAssemblies), 6.5);
assert.equal(wallThickness("interior", document.wallAssemblies), 4.5);
const thickened = structuredClone(document);
thickened.wallAssemblies["exterior-2x6"] = [
  ...thickened.wallAssemblies["exterior-2x6"],
  { id: "siding", name: "Siding", thicknessIn: 0.75 },
];
assert.equal(wallThickness("exterior-2x6", thickened.wallAssemblies), 7.25);
assert.equal(formatSixteenths(0.4375), '0 7/16"');
const legacyDoc = normalizeDocument({ ...JSON.parse(JSON.stringify(document)), wallAssemblies: undefined });
assert.equal(wallThickness("exterior-2x6", legacyDoc.wallAssemblies), 6.5);
assert.deepEqual(legacyDoc.wallAssemblies["exterior-2x6"].map((layer) => layer.name), defaultWallAssemblies()["exterior-2x6"].map((layer) => layer.name));

const text = quoteText(DEMO_META, document);
assert.match(text, /THOMAS STREET CONSTRUCTION/);
assert.match(text, /Henderson/);
assert.match(text, /418 Maple Ridge Dr/);
assert.match(text, /Kitchen — 12'-0" x 14'-0" — 168 SF/);
assert.match(text, /No prices/);
assert.match(text, /N1 Structure \/ Framing — Sink wall/);
assert.match(text, /Hardwood/);
assert.match(text, /Patio stone/);
assert.match(text, /P1 /);
assert.match(text, /\(2\) 2x10/);
assert.doesNotMatch(text, /\$\d/);
assert.equal(JSON.stringify(document).includes('"price"'), false);

assert.equal(formatInches(144), "12'-0\"");
assert.equal(formatInches(147), "12'-3\"");
assert.equal(formatInches(147.5), "12'-3 1/2\"");
assert.equal(parseLengthToInches("14'-3\""), 171);
assert.equal(parseLengthToInches("14'-3 1/2\""), 171.5);
assert.equal(parseInchPart("3 1/2"), 3.5);
assert.deepEqual(gridSnap({ x: 10.4, y: 3.2 }, 0), { x: 10.4, y: 3.2 });
assert.deepEqual(gridSnap({ x: 10.4, y: 3.2 }, 6), { x: 12, y: 6 });

const north = main.walls.find((wall) => wall.id === "w-n")!;
const sinkWindow = main.openings.find((opening) => opening.id === "o-win-sink")!;
const jambs = openingJambs(north, sinkWindow)!;
assert.equal(Math.round(jambs.start.x), 48);
assert.equal(Math.round(jambs.end.x), 108);
const refs = collectAlignRefs(main);
const lined = inferAlignment({ x: 49.4, y: 80 }, refs, main.walls, { tolerance: 4, magnet: true });
assert.equal(lined.point.x, 48);
assert.equal(lined.alignedX, true);
assert.ok(lined.guides.some((guide) => guide.label === "Aligned: Window edge" && guide.axis === "x"));
const dual = inferAlignment({ x: 49.2, y: 167.2 }, refs, main.walls, { tolerance: 4, magnet: true });
assert.equal(dual.point.x, 48);
assert.equal(dual.point.y, 168);
assert.equal(dual.guides.length, 2);
const free = inferAlignment({ x: 49.4, y: 80 }, refs, main.walls, { tolerance: 4, magnet: false });
assert.equal(free.point.x, 49.4);
assert.ok(free.guides.some((guide) => guide.axis === "x"));
const wallLine = inferAlignment({ x: 70, y: 1.6 }, refs, main.walls, { tolerance: 4, magnet: true });
assert.equal(wallLine.point.y, 0);
assert.ok(wallLine.guides.some((guide) => guide.axis === "y"));
const extended = inferAlignment({ x: 230, y: 0.4 }, refs, main.walls, { tolerance: 4, magnet: true });
assert.ok(Math.abs(extended.point.y) < 0.01);
assert.ok(extended.guides.length > 0);

assert.ok(suggested.every((line) => line.status !== "existing"));
assert.equal(suggested.find((line) => line.suggestionKey === "wall:main:interior:remove")?.description.startsWith("Demo"), true);
assert.equal(suggested.find((line) => line.suggestionKey === "wall:main:interior:remove")?.status, "remove");

const remodelDoc = structuredClone(document);
remodelDoc.levels[0].walls[0].status = "remodel";
const remodelScope = suggestScope({ ...remodelDoc, scope: [] });
assert.ok(remodelScope.some((line) => line.status === "remodel" && line.description.startsWith("Remodel")));

const materials = materialsRows(document);
const remainAt = materials.findIndex((row) => row[1] === "Existing to remain");
assert.ok(remainAt > 0);
assert.ok(materials.slice(1, remainAt).every((row) => row[4] !== "Existing"));
assert.ok(materials.slice(remainAt + 1).some((row) => row[4] === "Existing"));

const sized = structuredClone(main);
const kitchenWall = sized.walls.find((wall) => wall.id === "w-w")!;
const before = Math.hypot(kitchenWall.b.x - kitchenWall.a.x, kitchenWall.b.y - kitchenWall.a.y);
resizeWall(sized, kitchenWall.id, before + 12, "start");
assert.equal(Math.round(Math.hypot(kitchenWall.b.x - kitchenWall.a.x, kitchenWall.b.y - kitchenWall.a.y)), Math.round(before + 12));
const south = sized.walls.find((wall) => wall.id === "w-s")!;
const east = sized.walls.find((wall) => wall.id === "w-e")!;
const divider = sized.walls.find((wall) => wall.id === "w-v")!;
assert.equal(south.a.y, 180);
assert.equal(south.b.y, 180);
assert.equal(east.b.y, 180);
assert.equal(divider.b.y, 180);
assert.equal(roomSpaces(sized).find((space) => space.name === "Kitchen")?.areaSf, 180);
const bathWall = sized.walls.find((wall) => wall.id === "w-h")!;
resizeWall(sized, bathWall.id, 84, "start");
assert.equal(sized.walls.find((wall) => wall.id === "w-e")!.a.x, 228);
assert.ok(roomSpaces(sized).some((space) => space.name === "Bath"));
assert.ok(roomSpaces(sized).some((space) => space.name === "Laundry"));

const marked = structuredClone(document);
marked.levels[0].markups = [{
  id: "h1",
  kind: "highlight",
  shape: "box",
  color: "red",
  width: 10,
  points: [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 30 }, { x: 10, y: 30 }],
  note: "rot here",
}];
const markedRound = normalizeDocument(JSON.parse(JSON.stringify(marked)));
assert.equal(markedRound.levels[0].markups[0]?.note, "rot here");
assert.match(quoteText(DEMO_META, marked), /H1 Structure \/ Framing — Highlight/);
assert.match(quoteText(DEMO_META, marked), /rot here/);
assert.match(quoteText(DEMO_META, document), /Existing to remain/);
assert.match(quoteText({ ...DEMO_META, clientPhone: "616-555-0148", clientEmail: "pat@example.com", notes: "Check the sill." }, document), /616-555-0148/);
assert.match(quoteText({ ...DEMO_META, clientPhone: "616-555-0148", clientEmail: "pat@example.com", notes: "Check the sill." }, document), /Blueprint notes/);
const packed = parsePlanFile(JSON.parse(JSON.stringify(buildPlanFile(
  { name: "Henderson", phone: "616-555-0148", email: "pat@example.com", address: "418 Maple Ridge Dr", notes: "Check the sill." },
  document,
  { "demo-sink-photo": { contentType: "image/jpeg", data: "/9j/" } },
))));
assert.equal(packed.client.phone, "616-555-0148");
assert.equal(packed.client.notes, "Check the sill.");
assert.equal(packed.document.levels[0].walls.length, main.walls.length);
assert.equal(packed.images["demo-sink-photo"]?.contentType, "image/jpeg");
const legacy = parsePlanFile({ format: "tsc-plan-sketch", project: { clientName: "Henderson", jobAddress: "418 Maple Ridge Dr", notes: "Old notes", document } });
assert.equal(legacy.client.name, "Henderson");
assert.equal(legacy.client.notes, "Old notes");

const joinNorth = main.walls.find((wall) => wall.id === "w-n")!;
const joinWest = main.walls.find((wall) => wall.id === "w-w")!;
const joinDivider = main.walls.find((wall) => wall.id === "w-v")!;
const northJoin = wallOutline(joinNorth, main.walls, document.wallAssemblies)!;
const westJoin = wallOutline(joinWest, main.walls, document.wallAssemblies)!;
const dividerJoin = wallOutline(joinDivider, main.walls, document.wallAssemblies)!;
assert.ok(Math.abs(westJoin.aPlus.y + 3.25) < 0.05 && Math.abs(westJoin.aMinus.y + 3.25) < 0.05, "west wall runs through the corner");
assert.ok(Math.abs(northJoin.aPlus.x - 3.25) < 0.05 && Math.abs(northJoin.aMinus.x - 3.25) < 0.05, "north wall butts square to the west wall");
assert.ok(
  [westJoin.aPlus, westJoin.aMinus].some((point) => Math.abs(point.x + 3.25) < 0.05 && Math.abs(point.y + 3.25) < 0.05),
  "exterior corner fills the outside square",
);
assert.ok(Math.abs(dividerJoin.aPlus.y - 3.25) < 0.05 && Math.abs(dividerJoin.aMinus.y - 3.25) < 0.05, "interior starts on the inside face");
assert.ok(Math.abs(dividerJoin.bPlus.y - (168 - 3.25)) < 0.05 && Math.abs(dividerJoin.bMinus.y - (168 - 3.25)) < 0.05, "interior ends on the inside face");
const northYs = [northJoin.aPlus.y, northJoin.aMinus.y, northJoin.bPlus.y, northJoin.bMinus.y];
assert.ok(Math.min(...northYs) < -3 && Math.max(...northYs) > 3, "exterior wall stays flat through the interior mount");

const eastWall = main.walls.find((wall) => wall.id === "w-e")!;
const eastMid = snapToWallCenter({ x: 219.5, y: 84 }, main.walls, { anchor: { x: 144, y: 84 }, reach: 8, assemblies: document.wallAssemblies, ortho: true });
assert.ok(eastMid && Math.abs(eastMid.point.x - 216) < 0.05 && Math.abs(eastMid.point.y - 84) < 0.05, "wall snaps to the center of another wall");
assert.equal(eastMid?.kind, "mid");
const eastBody = snapToWallCenter({ x: 219, y: 60 }, main.walls, { anchor: { x: 144, y: 60 }, reach: 8, assemblies: document.wallAssemblies, ortho: true });
assert.ok(eastBody && Math.abs(eastBody.point.x - eastWall.a.x) < 0.05 && Math.abs(eastBody.point.y - 60) < 0.05, "wall snaps onto the centerline away from the ends");
const eastEnd = snapToWallCenter({ x: 216, y: 2 }, main.walls, { anchor: null, reach: 8, assemblies: document.wallAssemblies });
assert.equal(eastEnd, null, "center snap leaves the wall ends to the endpoint snap");
const eastNearMid = snapToWallCenter({ x: 219, y: 80 }, main.walls, { anchor: { x: 144, y: 80 }, reach: 8, assemblies: document.wallAssemblies, ortho: true });
assert.ok(eastNearMid && Math.abs(eastNearMid.point.x - 216) < 0.05 && Math.abs(eastNearMid.point.y - 80) < 0.05, "ortho snap stays level on the wall centerline");

console.log(`check-plan ok · ${document.scope.length} scope lines · rooms ${mainAreas.join(", ")}`);
