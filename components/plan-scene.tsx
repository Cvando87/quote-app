import { useId, type ReactNode } from "react";
import { formatInches } from "@/lib/format";
import {
  add,
  defaultView,
  distance,
  findFaces,
  fitView,
  levelBounds,
  mul,
  pointAlong,
  pointInPoly,
  projectOnSegment,
  roomSpaces,
  wallLength,
  wallNormal,
  type Face,
  type ViewBox,
} from "@/lib/geometry";
import { autoDimension, manualDimension, wallRibbon } from "@/lib/cad";
import { wallOutline, wallSpanOutline } from "@/lib/wall-join";
import { DimensionMarks } from "@/components/dimension-marks";
import { MarkerLayer } from "@/components/marker-layer";
import { FloorMarks } from "@/components/floor-marks";
import { StructureMarks } from "@/components/structure-marks";
import { MarkupMarks } from "@/components/markup-marks";
import { placeSymbol, polygonPoints } from "@/lib/placement";
import type { AlignGuide } from "@/lib/align";
import type { Selection } from "@/lib/selection";
import { defaultLayers, statusDash, statusTone, symbolMeta, wallThickness, type LayerVisibility, type Level, type MarkupMark, type Opening, type PlanSymbol, type Point, type Wall, type WallAssemblies } from "@/lib/types";

const PAPER = "#f4f1e8";
const INK = "#1a1f27";
const WASH = ["#e4efe6", "#f4eadc", "#e3ebf3", "#f7e4d8"];

export function PlanScene({
  level,
  view,
  feetPerSquare,
  snapInches,
  showGrid,
  showMinor,
  showScale,
  interactive,
  pixelsPerInch,
  selection,
  draft,
  draftRect,
  chain,
  snapHint,
  alignGuides = null,
  layers,
  ghost = false,
  draftMarkup = null,
  wallAssemblies = null,
  draftWall = false,
}: {
  level: Level;
  view: ViewBox;
  feetPerSquare: number;
  snapInches: number;
  showGrid: boolean;
  showMinor: boolean;
  showScale: boolean;
  interactive: boolean;
  pixelsPerInch: number;
  selection: Selection;
  draft: { a: Point; b: Point; kind: Wall["kind"] } | null;
  draftRect?: { a: Point; b: Point } | null;
  chain: Point | null;
  snapHint: Point | null;
  alignGuides?: AlignGuide[] | null;
  layers?: LayerVisibility;
  ghost?: boolean;
  draftMarkup?: MarkupMark | null;
  wallAssemblies?: WallAssemblies | null;
  draftWall?: boolean;
}) {
  const show = layers ?? defaultLayers();
  const hatchId = `hatch-${useId().replace(/:/g, "")}`;
  const faces = findFaces(level.walls);
  const spaces = roomSpaces(level, { includeOverlappingManual: true });
  const activeFace = selection?.type === "face" ? faces.find((face) => pointInPoly(selection, face.points)) : null;
  const handle = interactive ? Math.max(3.5, 9 / Math.max(pixelsPerInch, 0.15)) : 0;
  const draftJoin: Wall | null =
    draftWall && draft && distance(draft.a, draft.b) > 0.5
      ? { id: "__draft", a: draft.a, b: draft.b, kind: draft.kind, status: "new", note: "" }
      : null;
  const joinWalls = draftJoin ? [...level.walls, draftJoin] : level.walls;

  return (
    <g fontFamily="Arial, Helvetica, sans-serif" opacity={ghost ? 0.28 : 1} pointerEvents={ghost ? "none" : undefined}>
      <HatchDefs id={hatchId} />
      {showGrid && !ghost ? <Grid view={view} major={feetPerSquare * 12} minor={snapInches} showMinor={showMinor} /> : null}
      {show.structure ? <FloorMarks level={level} selection={ghost ? null : selection} /> : null}
      {spaces.map((space, index) => (
        <polygon
          key={space.id}
          points={polygonPoints(space.points)}
          fill={space.manual ? "#f8f1df" : WASH[index % WASH.length]}
          stroke={space.manual ? "#8a4e10" : "none"}
          strokeWidth={space.manual ? 1.2 : 0}
          strokeDasharray={space.manual ? "6 4" : undefined}
          opacity={selection?.type === "manual-room" && selection.id === space.id ? 1 : 0.92}
        />
      ))}
      {show.structure ? <StructureMarks level={level} selection={selection} paper={PAPER} part="zones" /> : null}
      {activeFace ? (
        <polygon points={polygonPoints(activeFace.points)} fill="none" stroke="#c9863a" strokeWidth={1.6} />
      ) : null}
      {level.symbols.filter((symbol) => isBuiltIn(symbol) && layerForSymbol(symbol, show)).map((symbol) => (
        <SymbolMark key={symbol.id} symbol={symbol} walls={level.walls} selected={selection?.type === "symbol" && selection.id === symbol.id} />
      ))}
      {(show.walls ? level.walls : []).map((wall) => (
        <WallMark
          key={wall.id}
          wall={wall}
          openings={level.openings.filter((opening) => opening.wallId === wall.id)}
          faces={faces}
          selected={selection?.type === "wall" && selection.id === wall.id}
          handle={handle}
          hatchId={hatchId}
          wallAssemblies={wallAssemblies}
          joinWalls={joinWalls}
        />
      ))}
      {(show.openings ? level.openings : []).map((opening) => {
        const wall = level.walls.find((item) => item.id === opening.wallId);
        if (!wall) return null;
        return (
          <OpeningMark
            key={opening.id}
            wall={wall}
            opening={opening}
            selected={selection?.type === "opening" && selection.id === opening.id}
          />
        );
      })}
      {level.symbols.filter((symbol) => !isBuiltIn(symbol) && layerForSymbol(symbol, show)).map((symbol) => (
        <SymbolMark key={symbol.id} symbol={symbol} walls={level.walls} selected={selection?.type === "symbol" && selection.id === symbol.id} />
      ))}
      {show.structure ? <StructureMarks level={level} selection={selection} paper={PAPER} part="marks" /> : null}
      {show.labels
        ? spaces.map((space) => <RoomLabelMark key={`label-${space.id}`} space={space} walls={level.walls} />)
        : null}
      {show.dimensions ? (
        <DimensionMarks
          runs={[
            ...level.walls.map((wall) => autoDimension(wall, outsideOf(wall, faces))),
            ...level.dimensions.map((item) => manualDimension(item)),
          ].filter((item): item is NonNullable<typeof item> => item !== null)}
          selectedId={selection?.type === "dimension" || selection?.type === "wall" ? selection.id : null}
        />
      ) : null}
      {show.notes ? <MarkupMarks level={level} selection={ghost ? null : selection} draft={ghost ? null : draftMarkup} /> : null}
      {show.notes ? <MarkerLayer level={level} selection={selection} /> : null}
      {draft && distance(draft.a, draft.b) > 0.5 ? (
        <g>
          {draftJoin ? (
            <polygon
              points={polygonPoints(wallRibbon(draftJoin, wallAssemblies, joinWalls) ?? [])}
              fill="#8a4e10"
              fillOpacity={0.18}
              stroke="#8a4e10"
              strokeWidth={1.2}
              strokeDasharray="8 5"
            />
          ) : (
            <line
              x1={draft.a.x}
              y1={draft.a.y}
              x2={draft.b.x}
              y2={draft.b.y}
              stroke="#8a4e10"
              strokeWidth={Math.max(1.5, wallThickness(draft.kind, wallAssemblies))}
              strokeLinecap="square"
              strokeDasharray="8 5"
            />
          )}
          <DimensionText wall={{ a: draft.a, b: draft.b }} faces={faces} emphasize />
        </g>
      ) : null}
      {draftRect && (Math.abs(draftRect.b.x - draftRect.a.x) > 0.5 || Math.abs(draftRect.b.y - draftRect.a.y) > 0.5) ? (
        <g>
          <DimensionText wall={{ a: { x: draftRect.a.x, y: draftRect.a.y }, b: { x: draftRect.b.x, y: draftRect.a.y } }} faces={faces} emphasize />
          <DimensionText wall={{ a: { x: draftRect.b.x, y: draftRect.a.y }, b: { x: draftRect.b.x, y: draftRect.b.y } }} faces={faces} emphasize />
        </g>
      ) : null}
      {chain ? <circle cx={chain.x} cy={chain.y} r={handle || 4} fill="#c9863a" stroke={INK} strokeWidth={1} /> : null}
      {snapHint ? (
        <circle cx={snapHint.x} cy={snapHint.y} r={Math.max(3, 7 / Math.max(pixelsPerInch, 0.15))} fill="none" stroke="#c9863a" strokeWidth={1.4} />
      ) : null}
      {!ghost && alignGuides && alignGuides.length > 0 ? <AlignMarks guides={alignGuides} pixelsPerInch={pixelsPerInch} /> : null}
      {showScale && !ghost ? <ScaleBar view={view} feetPerSquare={feetPerSquare} /> : null}
    </g>
  );
}

const ALIGN = "#0c7c86";

function AlignMarks({ guides, pixelsPerInch }: { guides: AlignGuide[]; pixelsPerInch: number }) {
  const ppi = Math.max(pixelsPerInch, 0.15);
  const stroke = Math.max(0.7, 1.6 / ppi);
  const dash = `${Math.max(2.4, 7 / ppi)} ${Math.max(1.8, 5 / ppi)}`;
  const radius = Math.max(2.1, 4.6 / ppi);
  return (
    <g data-align="guides" pointerEvents="none">
      {guides.map((guide, index) => {
        const length = Math.hypot(guide.to.x - guide.from.x, guide.to.y - guide.from.y);
        return (
          <g key={`${guide.axis}-${index}`} data-align="guide" data-align-axis={guide.axis}>
            {length > 0.4 ? (
              <>
                <line x1={guide.from.x} y1={guide.from.y} x2={guide.to.x} y2={guide.to.y} stroke={PAPER} strokeWidth={stroke * 2.4} strokeLinecap="round" />
                <line
                  x1={guide.from.x}
                  y1={guide.from.y}
                  x2={guide.to.x}
                  y2={guide.to.y}
                  stroke={ALIGN}
                  strokeWidth={stroke}
                  strokeDasharray={dash}
                  strokeLinecap="round"
                />
              </>
            ) : null}
            <circle cx={guide.mark.x} cy={guide.mark.y} r={radius} fill={PAPER} stroke={ALIGN} strokeWidth={stroke} data-align="mark" />
            <circle cx={guide.mark.x} cy={guide.mark.y} r={Math.max(0.7, radius * 0.38)} fill={ALIGN} />
          </g>
        );
      })}
    </g>
  );
}

function isBuiltIn(symbol: PlanSymbol): boolean {
  return symbol.kind.startsWith("cabinet") || symbol.kind === "tub" || symbol.kind === "shower" || symbol.kind === "toilet" || symbol.kind === "panel";
}

function Grid({ view, major, minor, showMinor }: { view: ViewBox; major: number; minor: number; showMinor: boolean }) {
  const lines: ReactNode[] = [];
  const x1 = view.x + view.w;
  const y1 = view.y + view.h;
  if (showMinor && minor > 0 && view.w / minor < 240) {
    for (let x = Math.floor(view.x / minor) * minor; x <= x1; x += minor) {
      if (Math.abs(x / major - Math.round(x / major)) < 0.01) continue;
      lines.push(<line key={`vx${x}`} x1={x} y1={view.y} x2={x} y2={y1} stroke="#e4dccf" strokeWidth={0.35} />);
    }
    for (let y = Math.floor(view.y / minor) * minor; y <= y1; y += minor) {
      if (Math.abs(y / major - Math.round(y / major)) < 0.01) continue;
      lines.push(<line key={`hy${y}`} x1={view.x} y1={y} x2={x1} y2={y} stroke="#e4dccf" strokeWidth={0.35} />);
    }
  }
  if (major > 0 && view.w / major < 80) {
    for (let x = Math.floor(view.x / major) * major; x <= x1; x += major) {
      lines.push(<line key={`Vx${x}`} x1={x} y1={view.y} x2={x} y2={y1} stroke="#d0c4b1" strokeWidth={0.7} />);
    }
    for (let y = Math.floor(view.y / major) * major; y <= y1; y += major) {
      lines.push(<line key={`Hy${y}`} x1={view.x} y1={y} x2={x1} y2={y} stroke="#d0c4b1" strokeWidth={0.7} />);
    }
  }
  return <g>{lines}</g>;
}

function WallMark({
  wall,
  openings,
  faces,
  selected,
  handle,
  hatchId,
  wallAssemblies,
  joinWalls,
}: {
  wall: Wall;
  openings: Opening[];
  faces: Face[];
  selected: boolean;
  handle: number;
  hatchId: string;
  wallAssemblies?: WallAssemblies | null;
  joinWalls: Wall[];
}) {
  const tone = statusTone(wall.status);
  const ink = tone.ink;
  const length = wallLength(wall);
  const outline = wallOutline(wall, joinWalls, wallAssemblies);
  const ribbon = outline ? [outline.aPlus, outline.bPlus, outline.bMinus, outline.aMinus] : wallRibbon(wall, wallAssemblies);
  const dashed = wall.status === "remove" || wall.kind === "divider";
  return (
    <g>
      {selected && ribbon ? <polygon points={polygonPoints(ribbon)} fill="#c9863a" opacity={0.28} /> : null}
      {wall.kind === "divider" ? (
        <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke={ink} strokeWidth={0.8} strokeDasharray="6 4" />
      ) : null}
      {wall.kind === "railing" ? <Railing wall={wall} ink={ink} /> : null}
      {wall.kind !== "divider" && wall.kind !== "railing" && outline
        ? wallSpans(length, openings).map(([t0, t1]) => {
            const poly = wallSpanOutline(wall, outline, t0, t1, wallAssemblies);
            const interior = wall.kind === "interior" || wall.kind === "half";
            const fill =
              wall.status === "remove" ? PAPER
              : wall.kind === "foundation" || wall.kind === "retaining" ? `url(#${hatchId})`
              : interior ? (wall.status === "remodel" ? tone.wash : PAPER)
              : wall.status === "existing" ? "#d5cfc3"
              : wall.status === "remodel" ? tone.wash
              : ink;
            return (
              <polygon
                key={`${t0}-${t1}`}
                points={polygonPoints(poly)}
                fill={fill}
                stroke={ink}
                strokeWidth={0.65}
                strokeDasharray={dashed ? "5 3" : undefined}
                opacity={1}
              />
            );
          })
        : null}
      {selected && handle > 0 ? (
        <>
          <circle cx={wall.a.x} cy={wall.a.y} r={handle} fill="#f3efe4" stroke="#c9863a" strokeWidth={1.4} />
          <circle cx={wall.b.x} cy={wall.b.y} r={handle} fill="#f3efe4" stroke="#c9863a" strokeWidth={1.4} />
        </>
      ) : null}
    </g>
  );
}

function wallSpans(length: number, openings: Opening[]): Array<[number, number]> {
  if (length < 1 || openings.length === 0) return [[0, 1]];
  const cuts = openings
    .map((opening) => {
      const half = opening.widthIn / 2 / length;
      return { t0: opening.t - half, t1: opening.t + half };
    })
    .sort((a, b) => a.t0 - b.t0);
  const spans: Array<[number, number]> = [];
  let cursor = 0;
  for (const cut of cuts) {
    const t0 = Math.max(0, cut.t0);
    const t1 = Math.min(1, cut.t1);
    if (t0 > cursor + 0.004) spans.push([cursor, t0]);
    cursor = Math.max(cursor, t1);
  }
  if (cursor < 0.996) spans.push([cursor, 1]);
  return spans.length > 0 ? spans : [[0, 1]];
}

function DimensionText({ wall, faces, emphasize = false }: { wall: Pick<Wall, "a" | "b">; faces: Face[]; emphasize?: boolean }) {
  const mid = pointAlong(wall, 0.5);
  const normal = wallNormal(wall);
  const toward = add(mid, mul(normal, 14));
  const away = add(mid, mul(normal, -14));
  const towardIn = faces.some((face) => pointInPoly(toward, face.points));
  const awayIn = faces.some((face) => pointInPoly(away, face.points));
  const at = towardIn && !awayIn ? away : awayIn && !towardIn ? toward : toward;
  const label = formatInches(distance(wall.a, wall.b));
  const font = emphasize ? 7 : 5.2;
  const boxW = label.length * font * 0.62 + 4;
  const boxH = font + 3;
  return (
    <g>
      <rect x={at.x - boxW / 2} y={at.y - boxH / 2} width={boxW} height={boxH} rx={1.2} fill={PAPER} stroke={emphasize ? "#8a4e10" : INK} strokeWidth={0.6} />
      <text x={at.x} y={at.y} textAnchor="middle" dominantBaseline="middle" fontSize={font} fill={INK} fontWeight={emphasize ? 700 : 600}>
        {label}
      </text>
    </g>
  );
}

function OpeningMark({ wall, opening, selected }: { wall: Wall; opening: Opening; selected: boolean }) {
  const length = wallLength(wall);
  if (length < 1) return null;
  const half = opening.widthIn / 2 / length;
  const t0 = Math.max(0, opening.t - half);
  const t1 = Math.min(1, opening.t + half);
  const p0 = pointAlong(wall, t0);
  const p1 = pointAlong(wall, t1);
  const ink = statusTone(opening.status).ink;
  const normal = wallNormal(wall);
  const radius = Math.max(6, distance(p0, p1));
  return (
    <g stroke={ink} fill="none" strokeWidth={selected ? 1.8 : 1.25} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={statusDash(opening.status)}>
      {selected ? <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#c9863a" strokeWidth={6} opacity={0.45} /> : null}
      {opening.kind === "window" ? (
        <WindowGlyph p0={p0} p1={p1} normal={normal} />
      ) : opening.kind === "cased" ? (
        <CasedGlyph p0={p0} p1={p1} normal={normal} header={opening.header} />
      ) : opening.doorStyle === "sliding" ? (
        <SlidingGlyph p0={p0} p1={p1} normal={normal} />
      ) : opening.doorStyle === "pocket" ? (
        <PocketGlyph wall={wall} p0={p0} p1={p1} t0={t0} t1={t1} opening={opening} normal={normal} />
      ) : opening.doorStyle === "bifold" ? (
        <BifoldGlyph p0={p0} p1={p1} normal={normal} swing={opening.swing} />
      ) : opening.doorStyle === "garage" ? (
        <GarageGlyph p0={p0} p1={p1} normal={normal} />
      ) : (
        <SwingGlyph p0={p0} p1={p1} normal={normal} opening={opening} radius={radius} />
      )}
    </g>
  );
}

function WindowGlyph({ p0, p1, normal }: { p0: Point; p1: Point; normal: Point }) {
  const glass = 1.5;
  const a0 = add(p0, mul(normal, glass));
  const a1 = add(p1, mul(normal, glass));
  const b0 = add(p0, mul(normal, -glass));
  const b1 = add(p1, mul(normal, -glass));
  const mid0 = add(p0, mul(normal, 0));
  const mid1 = add(p1, mul(normal, 0));
  return (
    <g fill="none">
      <line x1={p0.x} y1={p0.y} x2={a0.x} y2={a0.y} />
      <line x1={p1.x} y1={p1.y} x2={a1.x} y2={a1.y} />
      <line x1={p0.x} y1={p0.y} x2={b0.x} y2={b0.y} />
      <line x1={p1.x} y1={p1.y} x2={b1.x} y2={b1.y} />
      <line x1={a0.x} y1={a0.y} x2={a1.x} y2={a1.y} strokeWidth={1.3} />
      <line x1={b0.x} y1={b0.y} x2={b1.x} y2={b1.y} strokeWidth={1.3} />
      <line x1={mid0.x} y1={mid0.y} x2={mid1.x} y2={mid1.y} strokeWidth={0.6} />
    </g>
  );
}

function CasedGlyph({ p0, p1, normal, header }: { p0: Point; p1: Point; normal: Point; header: string }) {
  const jamb = 2.2;
  const a0 = add(p0, mul(normal, jamb));
  const b0 = add(p0, mul(normal, -jamb));
  const a1 = add(p1, mul(normal, jamb));
  const b1 = add(p1, mul(normal, -jamb));
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  return (
    <g>
      <line x1={a0.x} y1={a0.y} x2={b0.x} y2={b0.y} strokeWidth={1.4} />
      <line x1={a1.x} y1={a1.y} x2={b1.x} y2={b1.y} strokeWidth={1.4} />
      {header ? (
        <text x={mid.x} y={mid.y - 6} textAnchor="middle" fontSize={3.4} stroke="none">
          {header}
        </text>
      ) : null}
    </g>
  );
}

function Railing({ wall, ink }: { wall: Wall; ink: string }) {
  const normal = wallNormal(wall);
  const offset = mul(normal, 1.1);
  const a1 = add(wall.a, offset);
  const b1 = add(wall.b, offset);
  const a2 = add(wall.a, mul(offset, -1));
  const b2 = add(wall.b, mul(offset, -1));
  const length = wallLength(wall);
  const posts = [];
  for (let at = 0; at <= length; at += 48) {
    const t = Math.min(1, at / length);
    const p = pointAlong(wall, t);
    posts.push(p);
  }
  return (
    <g stroke={ink} fill={ink} strokeDasharray={statusDash(wall.status)}>
      <line x1={a1.x} y1={a1.y} x2={b1.x} y2={b1.y} strokeWidth={0.7} />
      <line x1={a2.x} y1={a2.y} x2={b2.x} y2={b2.y} strokeWidth={0.7} />
      {posts.map((post, index) => (
        <circle key={index} cx={post.x} cy={post.y} r={1.3} />
      ))}
    </g>
  );
}

function SwingGlyph({
  p0,
  p1,
  normal,
  opening,
  radius,
}: {
  p0: Point;
  p1: Point;
  normal: Point;
  opening: Opening;
  radius: number;
}) {
  const hinge = opening.hinge === "start" ? p0 : p1;
  const latch = opening.hinge === "start" ? p1 : p0;
  const open = add(hinge, mul(normal, opening.swing * radius));
  return (
    <g>
      <line x1={hinge.x} y1={hinge.y} x2={open.x} y2={open.y} />
      <path d={arcPath(hinge, latch, open, radius)} />
    </g>
  );
}

function SlidingGlyph({ p0, p1, normal }: { p0: Point; p1: Point; normal: Point }) {
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const a0 = add(p0, mul(normal, 1.6));
  const a1 = add(mid, mul(normal, 1.6));
  const b0 = add(mid, mul(normal, -1.6));
  const b1 = add(p1, mul(normal, -1.6));
  return (
    <g>
      <line x1={a0.x} y1={a0.y} x2={a1.x} y2={a1.y} />
      <line x1={b0.x} y1={b0.y} x2={b1.x} y2={b1.y} />
    </g>
  );
}

function PocketGlyph({
  wall,
  p0,
  p1,
  t0,
  t1,
  opening,
  normal,
}: {
  wall: Wall;
  p0: Point;
  p1: Point;
  t0: number;
  t1: number;
  opening: Opening;
  normal: Point;
}) {
  const span = t1 - t0;
  const pocket = opening.hinge === "start" ? pointAlong(wall, t0 - span) : pointAlong(wall, t1 + span);
  const hinge = opening.hinge === "start" ? p0 : p1;
  const slab = opening.hinge === "start" ? pointAlong(wall, t0 + span * 0.45) : pointAlong(wall, t1 - span * 0.45);
  const offset = mul(normal, opening.swing * 3);
  return (
    <g>
      <line x1={add(hinge, offset).x} y1={add(hinge, offset).y} x2={add(pocket, offset).x} y2={add(pocket, offset).y} strokeDasharray="3 2" />
      <line x1={hinge.x} y1={hinge.y} x2={slab.x} y2={slab.y} />
    </g>
  );
}

function BifoldGlyph({ p0, p1, normal, swing }: { p0: Point; p1: Point; normal: Point; swing: number }) {
  const mid = add({ x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }, mul(normal, swing * 8));
  return <path d={`M ${p0.x} ${p0.y} L ${mid.x} ${mid.y} L ${p1.x} ${p1.y}`} />;
}

function GarageGlyph({ p0, p1, normal }: { p0: Point; p1: Point; normal: Point }) {
  const a0 = add(p0, mul(normal, 4));
  const a1 = add(p1, mul(normal, 4));
  const b0 = add(p0, mul(normal, -4));
  const b1 = add(p1, mul(normal, -4));
  const mid0 = add(p0, mul(normal, 0));
  const mid1 = add(p1, mul(normal, 0));
  return (
    <g>
      <path d={`M ${a0.x} ${a0.y} L ${a1.x} ${a1.y} L ${b1.x} ${b1.y} L ${b0.x} ${b0.y} Z`} fill="#f3efe4" />
      <line x1={mid0.x} y1={mid0.y} x2={mid1.x} y2={mid1.y} />
    </g>
  );
}

function arcPath(hinge: Point, from: Point, to: Point, radius: number): string {
  const start = Math.atan2(from.y - hinge.y, from.x - hinge.x);
  const end = Math.atan2(to.y - hinge.y, to.x - hinge.x);
  let delta = end - start;
  while (delta <= -Math.PI) delta += Math.PI * 2;
  while (delta > Math.PI) delta -= Math.PI * 2;
  const sweep = delta >= 0 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 0 ${sweep} ${to.x} ${to.y}`;
}

function SymbolMark({ symbol, walls, selected }: { symbol: PlanSymbol; walls: Wall[]; selected: boolean }) {
  const box = placeSymbol(symbol, walls);
  const ink = statusTone(symbol.status).ink;
  const meta = symbolMeta(symbol.kind);
  if (meta.group === "cabinet" || symbol.kind === "tub" || symbol.kind === "shower" || symbol.kind === "toilet" || symbol.kind === "panel") {
    return (
      <g>
        {selected ? <polygon points={polygonPoints(box.corners)} fill="none" stroke="#c9863a" strokeWidth={2.4} /> : null}
        <polygon
          points={polygonPoints(box.corners)}
          fill={symbol.kind === "cabinet-upper" ? "none" : statusTone(symbol.status).wash}
          stroke={ink}
          strokeWidth={1.2}
          strokeDasharray={symbol.kind === "cabinet-upper" ? "4 2" : undefined}
        />
        <FixtureDetail kind={symbol.kind} corners={box.corners} ink={ink} />
      </g>
    );
  }
  return (
    <g transform={`translate(${box.center.x} ${box.center.y})`}>
      {selected ? <circle r={11} fill="none" stroke="#c9863a" strokeWidth={1.8} /> : null}
      <DeviceGlyph kind={symbol.kind} ink={ink} />
    </g>
  );
}

function FixtureDetail({ kind, corners, ink }: { kind: PlanSymbol["kind"]; corners: Point[]; ink: string }) {
  const center = corners.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
  center.x /= corners.length;
  center.y /= corners.length;
  if (kind === "shower") {
    return (
      <g stroke={ink} fill="none" strokeWidth={1}>
        <line x1={corners[0].x} y1={corners[0].y} x2={corners[2].x} y2={corners[2].y} />
        <line x1={corners[1].x} y1={corners[1].y} x2={corners[3].x} y2={corners[3].y} />
        <circle cx={center.x} cy={center.y} r={2.2} />
      </g>
    );
  }
  if (kind === "toilet") {
    return (
      <text x={center.x} y={center.y} textAnchor="middle" dominantBaseline="middle" fontSize={4.4} fill={ink} fontWeight={700}>
        WC
      </text>
    );
  }
  if (kind === "panel") {
    return (
      <text x={center.x} y={center.y} textAnchor="middle" dominantBaseline="middle" fontSize={3.4} fill={ink} fontWeight={700}>
        PNL
      </text>
    );
  }
  if (kind.startsWith("cabinet")) {
    const short = symbolMeta(kind).short;
    const span = corners.reduce(
      (box, point) => ({
        minX: Math.min(box.minX, point.x),
        maxX: Math.max(box.maxX, point.x),
        minY: Math.min(box.minY, point.y),
        maxY: Math.max(box.maxY, point.y),
      }),
      { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
    );
    const boxW = Math.max(8, span.maxX - span.minX);
    const boxH = Math.max(8, span.maxY - span.minY);
    const font = Math.min(4.4, boxW / (short.length * 0.62), boxH * 0.62);
    return (
      <text x={center.x} y={center.y} textAnchor="middle" dominantBaseline="middle" fontSize={font} fill={ink} fontWeight={600}>
        {short}
      </text>
    );
  }
  return null;
}

function DeviceGlyph({ kind, ink }: { kind: PlanSymbol["kind"]; ink: string }) {
  const label =
    kind === "gfci"
      ? "GF"
      : kind === "outlet-220"
        ? "220"
        : kind === "switch"
          ? "S"
          : kind === "switch-3way"
            ? "S3"
            : kind === "smoke"
              ? "SD"
              : kind === "hose-bib"
                ? "HB"
                : kind === "washer-box"
                  ? "WB"
                  : kind === "water-heater"
                    ? "WH"
                    : kind === "drain"
                      ? "D"
                      : kind === "fan"
                        ? ""
                        : "";
  return (
    <g fill="none" stroke={ink} strokeWidth={1.25}>
      {kind === "washer-box" || kind === "panel" ? (
        <rect x={-7} y={-7} width={14} height={14} fill={PAPER} />
      ) : (
        <circle r={7.5} fill={PAPER} />
      )}
      {kind === "outlet" ? <path d="M -2.1 -2.4 v 4.8 M 2.1 -2.4 v 4.8" /> : null}
      {kind === "supply" ? <path d="M 0 -4 v 8 M -4 0 h 8" /> : null}
      {kind === "light" ? <path d="M -4.2 -4.2 L 4.2 4.2 M 4.2 -4.2 L -4.2 4.2" /> : null}
      {kind === "recessed" ? <circle r={4.2} /> : null}
      {kind === "fan" ? <path d="M 0 0 L 0 -5.5 M 0 0 L 4.8 2.8 M 0 0 L -4.8 2.8" /> : null}
      {kind === "sink" ? <path d="M -3 1 h 6 M 0 -3 v 4" /> : null}
      {label ? (
        <text x={0} y={kind === "outlet-220" ? 1.2 : 1} textAnchor="middle" dominantBaseline="middle" fontSize={kind === "outlet-220" ? 3.3 : 4.2} fill={ink} stroke="none" fontWeight={700}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

function RoomLabelMark({
  space,
  walls,
}: {
  space: { name: string; centroid: Point; areaSf: number; width: number | null; height: number | null; points: Point[] };
  walls: Wall[];
}) {
  const anchor = labelAnchor(space.centroid, walls, space.points);
  const width = space.width ?? 72;
  const font = Math.max(3.6, Math.min(8, width / 16));
  const name = space.name === "Room" ? "" : space.name;
  const size =
    space.width && space.height ? `${formatInches(space.width)} × ${formatInches(space.height)}` : "";
  const area = `${Math.round(space.areaSf)} sq ft`;
  const widest = Math.max(name.length, size.length, area.length, 1);
  return (
    <g fill={INK}>
      <rect
        x={anchor.x - widest * font * 0.34}
        y={anchor.y - font * 1.7}
        width={widest * font * 0.68}
        height={font * 3.5}
        fill={PAPER}
        opacity={0.9}
      />
      {name ? (
        <text x={anchor.x} y={anchor.y - font * 0.85} textAnchor="middle" fontSize={font} fontWeight={700}>
          {name}
        </text>
      ) : null}
      {size ? (
        <text x={anchor.x} y={anchor.y + font * 0.35} textAnchor="middle" fontSize={font * 0.72}>
          {size}
        </text>
      ) : null}
      <text x={anchor.x} y={anchor.y + font * (size || name ? 1.35 : 0.3)} textAnchor="middle" fontSize={font * 0.78} fontWeight={600}>
        {area}
      </text>
    </g>
  );
}

function labelAnchor(point: Point, walls: Wall[], poly: Point[]): Point {
  let cursor = point;
  for (let pass = 0; pass < 4; pass += 1) {
    let nearest: { wall: Wall; at: Point; distance: number } | null = null;
    for (const wall of walls) {
      const projected = projectOnSegment(wall.a, wall.b, cursor);
      if (!projected) continue;
      if (!nearest || projected.distance < nearest.distance) nearest = { wall, at: projected.point, distance: projected.distance };
    }
    if (!nearest || nearest.distance >= 28) break;
    const away = { x: cursor.x - nearest.at.x, y: cursor.y - nearest.at.y };
    const len = Math.hypot(away.x, away.y);
    const push = 40 - nearest.distance;
    const step = len > 0.5 ? { x: (away.x / len) * push, y: (away.y / len) * push } : mul(wallNormal(nearest.wall), push);
    const next = add(cursor, step);
    const other = add(cursor, mul(step, -1));
    if (pointInPoly(next, poly)) cursor = next;
    else if (pointInPoly(other, poly)) cursor = other;
    else break;
  }
  return cursor;
}

function HatchDefs({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={id} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
        <rect width="7" height="7" fill="#d5cfc2" />
        <line x1="0" y1="0" x2="0" y2="7" stroke="#6a6258" strokeWidth="0.7" />
      </pattern>
    </defs>
  );
}

function outsideOf(wall: Wall, faces: Face[]): 1 | -1 {
  const normal = wallNormal(wall);
  const mid = pointAlong(wall, 0.5);
  const plusIn = faces.some((face) => pointInPoly(add(mid, mul(normal, 10)), face.points));
  const minusIn = faces.some((face) => pointInPoly(add(mid, mul(normal, -10)), face.points));
  if (plusIn && !minusIn) return -1;
  if (minusIn && !plusIn) return 1;
  return 1;
}

function layerForSymbol(symbol: PlanSymbol, layers: LayerVisibility): boolean {
  const group = symbolMeta(symbol.kind).group;
  if (group === "cabinet") return layers.cabinets;
  if (group === "plumbing") return layers.plumbing;
  return layers.electrical;
}

function ScaleBar({ view, feetPerSquare }: { view: ViewBox; feetPerSquare: number }) {
  const length = Math.max(6, feetPerSquare * 12);
  const x = view.x + view.w * 0.03;
  const y = view.y + view.h * 0.95;
  const label = feetPerSquare === 0.5 ? "6 in" : feetPerSquare === 1 ? "1 ft" : `${feetPerSquare} ft`;
  return (
    <g stroke={INK} fill={INK}>
      <line x1={x} y1={y} x2={x + length} y2={y} strokeWidth={1.3} />
      <line x1={x} y1={y - 2} x2={x} y2={y + 2} strokeWidth={1.1} />
      <line x1={x + length} y1={y - 2} x2={x + length} y2={y + 2} strokeWidth={1.1} />
      <text x={x + length / 2} y={y - 3.5} textAnchor="middle" fontSize={4.4} stroke="none">
        {label}
      </text>
    </g>
  );
}

export function FittedPlan({
  level,
  className,
  feetPerSquare = 1,
  snapInches = 6,
  showGrid = false,
  showScale = false,
  wallAssemblies = null,
}: {
  level: Level;
  className?: string;
  feetPerSquare?: number;
  snapInches?: number;
  showGrid?: boolean;
  showScale?: boolean;
  wallAssemblies?: WallAssemblies | null;
}) {
  const bounds = levelBounds(level);
  const view = bounds ? fitView(bounds, 1.35, 0.1) : defaultView(1.35);
  return (
    <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} className={className} role="img" aria-label={`${level.name} sketch`}>
      <rect x={view.x} y={view.y} width={view.w} height={view.h} fill={PAPER} />
      <PlanScene
        level={level}
        view={view}
        feetPerSquare={feetPerSquare}
        snapInches={snapInches}
        showGrid={showGrid}
        showMinor={false}
        showScale={showScale}
        interactive={false}
        pixelsPerInch={6}
        selection={null}
        draft={null}
        chain={null}
        snapHint={null}
        layers={defaultLayers()}
        wallAssemblies={wallAssemblies}
      />
    </svg>
  );
}

