"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { alignTolerance, collectAlignRefs, inferAlignment, type AlignGuide } from "@/lib/align";
import { clampOpeningT, defaultView, distance, fitView, gridSnap, levelBounds, type ViewBox } from "@/lib/geometry";
import { hitTest, nearestWall, sideOfWall } from "@/lib/hit";
import { formatInches } from "@/lib/format";
import { rotatedBox } from "@/lib/cad";
import { PlanScene } from "@/components/plan-scene";
import type { Hit, Selection } from "@/lib/selection";
import {
  DOOR_DEFAULT_WIDTH,
  defaultLayers,
  symbolMeta,
  uid,
  type BeamStyle,
  type DoorStyle,
  type FloorMaterial,
  type LayerVisibility,
  type Level,
  type MarkupColor,
  type MarkupMark,
  type PlanSymbol,
  type Point,
  type RailSide,
  type Status,
  type SymbolKind,
  type Wall,
  type WallAssemblies,
  type WallKind,
  type ZoneKind,
} from "@/lib/types";
import { snapModeLabel } from "@/lib/snap-mode";
import { snapToWallCenter } from "@/lib/wall-snap";

export type DrawTool =
  | "select"
  | "pan"
  | "wall"
  | "window"
  | "door"
  | "cased"
  | "cabinet"
  | "plumbing"
  | "electrical"
  | "room"
  | "dimension"
  | "beam"
  | "post"
  | "span"
  | "stair"
  | "landing"
  | "zone"
  | "floor"
  | "callout"
  | "note"
  | "photo"
  | "highlight"
  | "pen";

export type CanvasHandle = {
  fit: () => void;
  zoom: (factor: number, clientX?: number, clientY?: number) => void;
  centerOn: (x: number, y: number) => void;
  cancelChain: () => void;
  exportNode: () => SVGSVGElement | null;
};

const PAPER = "#f4f1e8";

export const PlanCanvas = forwardRef<CanvasHandle, {
  level: Level;
  title: string;
  feetPerSquare: number;
  snapInches: number;
  tool: DrawTool;
  wallKind: WallKind;
  beamStyle: BeamStyle;
  zoneKind: ZoneKind;
  doorStyle: DoorStyle;
  symbolKind: SymbolKind;
  placeStatus: Status;
  layers?: LayerVisibility;
  beamSizeText?: string | null;
  postSize?: string;
  postFooting?: boolean;
  openingWidth?: number | null;
  spanCallout?: string;
  stairWidth?: number;
  stairTreads?: number;
  stairDirection?: "up" | "down";
  stairRails?: RailSide;
  stairRise?: string;
  stairRun?: string;
  floorMaterial?: FloorMaterial;
  floorGrain?: number;
  underlays?: Level[];
  wallAssemblies?: WallAssemblies | null;
  ortho: boolean;
  selection: Selection;
  markupColor?: MarkupColor;
  markupWidth?: number;
  highlightShape?: "freehand" | "box";
  markupNote?: string;
  onSelect: (selection: Selection) => void;
  onBegin: () => void;
  onPreview: (level: Level) => void;
  onEnd: () => void;
  onPhotoPlaced?: (photoId: string) => void;
  children?: ReactNode;
}>(function PlanCanvas({
  level,
  title,
  feetPerSquare,
  snapInches,
  tool,
  wallKind,
  beamStyle,
  zoneKind,
  doorStyle,
  symbolKind,
  placeStatus,
  layers,
  beamSizeText = null,
  postSize = "6x6 PT",
  postFooting = false,
  openingWidth = null,
  spanCallout = "2x10 @ 16\" OC",
  stairWidth = 36,
  stairTreads = 6,
  stairDirection = "up",
  stairRails = "both",
  stairRise = "",
  stairRun = "",
  floorMaterial = "hardwood",
  floorGrain = 0,
  underlays = [],
  wallAssemblies = null,
  ortho,
  selection,
  markupColor = "yellow",
  markupWidth = 2.5,
  highlightShape = "freehand",
  markupNote = "",
  onSelect,
  onBegin,
  onPreview,
  onEnd,
  onPhotoPlaced,
  children,
}, ref) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const exportRef = useRef<SVGSVGElement | null>(null);
  const levelRef = useRef(level);
  levelRef.current = level;
  const [view, setView] = useState<ViewBox>({ x: -36, y: -36, w: 360, h: 260 });
  const [chain, setChain] = useState<Point | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [snapHint, setSnapHint] = useState<Point | null>(null);
  const [alignGuides, setAlignGuides] = useState<AlignGuide[]>([]);
  const [hud, setHud] = useState<MeasureHud | null>(null);
  const [rubber, setRubber] = useState<{ a: Point; b: Point; kind: Wall["kind"] } | null>(null);
  const [draftRect, setDraftRect] = useState<{ a: Point; b: Point } | null>(null);
  const [draftMarkup, setDraftMarkup] = useState<MarkupMark | null>(null);
  const [floorChain, setFloorChain] = useState<Point[]>([]);
  const [pixelsPerInch, setPixelsPerInch] = useState(4);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const spaceRef = useRef(false);
  const [spacePan, setSpacePan] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  const began = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  function fitNow() {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const aspect = rect.width / Math.max(1, rect.height);
    const bounds = levelBounds(levelRef.current);
    setView(bounds ? fitView(bounds, aspect, 0.12) : defaultView(aspect));
  }

  useImperativeHandle(ref, () => ({
    fit: fitNow,
    zoom: (factor, clientX, clientY) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const focus = worldFromPoint(svg, clientX ?? rect.left + rect.width / 2, clientY ?? rect.top + rect.height / 2);
      setView((current) => zoomAt(current, focus, factor));
    },
    cancelChain: () => {
      setChain(null);
      setCursor(null);
      setFloorChain([]);
      setHud(null);
      setRubber(null);
      setDraftRect(null);
      setAlignGuides([]);
    },
    centerOn: (x, y) => {
      setView((current) => ({ ...current, x: x - current.w / 2, y: y - current.h / 2 }));
    },
    exportNode: () => exportRef.current,
  }));

  useEffect(() => {
    fitNow();
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(() => {
      const rect = svg.getBoundingClientRect();
      const aspect = rect.width / Math.max(1, rect.height);
      setView((current) => fitAspect(current, aspect));
      const ctm = svg.getScreenCTM();
      setPixelsPerInch(ctm ? Math.abs(ctm.a) : rect.width / Math.max(1, viewRef.current.w));
    });
    observer.observe(svg);
    return () => observer.disconnect();
    // Fit when the sheet changes, not on every wall edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
      const focus = worldFromPoint(svg, event.clientX, event.clientY);
      setView((current) => zoomAt(current, focus, factor));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    setChain(null);
    setCursor(null);
    setSnapHint(null);
    setAlignGuides([]);
  }, [tool, level.id]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable));
      if (event.code !== "Space" || typing || event.repeat) return;
      event.preventDefault();
      spaceRef.current = true;
      setSpacePan(true);
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      spaceRef.current = false;
      setSpacePan(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    const rect = svg.getBoundingClientRect();
    setPixelsPerInch(ctm ? Math.abs(ctm.a) : rect.width / Math.max(1, view.w));
  }, [view]);

  function worldFrom(clientX: number, clientY: number): Point {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return worldFromPoint(svg, clientX, clientY);
  }

  function tolerance(): number {
    return Math.max(8, 16 / Math.max(pixelsPerInch, 0.2));
  }

  function snap(raw: Point, anchor: Point | null): Point {
    let point = ortho && anchor ? lockOrtho(anchor, raw, snapInches) : gridSnap(raw, snapInches);
    const limit = tolerance();
    let best: Point | null = null;
    let bestDistance = limit;
    for (const wall of levelRef.current.walls) {
      for (const end of [wall.a, wall.b]) {
        if (anchor && distance(end, anchor) < 0.5) continue;
        const gap = distance(point, end);
        if (gap < bestDistance) {
          best = end;
          bestDistance = gap;
        }
      }
    }
    if (best) return best;
    const projected = nearestWall(levelRef.current, point, limit);
    if (
      projected &&
      projected.t > 0.02 &&
      projected.t < 0.98 &&
      (!anchor || distance(projected.point, anchor) > 12)
    ) {
      return projected.point;
    }
    return point;
  }

  function snapWall(raw: Point, anchor: Point | null, level: Level, ignore: Point | null = null): { point: Point; guides: AlignGuide[] } {
    let point = { x: raw.x, y: raw.y };
    let lockX: number | null = null;
    let lockY: number | null = null;
    let diagonal = false;
    if (ortho && anchor) {
      const locked = lockOrtho(anchor, raw, 0);
      point = locked;
      const flat = Math.abs(locked.y - anchor.y) < 1e-4;
      const upright = Math.abs(locked.x - anchor.x) < 1e-4;
      if (flat && !upright) lockY = anchor.y;
      else if (upright && !flat) lockX = anchor.x;
      else if (distance(locked, anchor) >= 0.25) diagonal = true;
    }

    const limit = tolerance();
    let best: Point | null = null;
    let bestDistance = limit;
    for (const wall of level.walls) {
      for (const end of [wall.a, wall.b]) {
        if (anchor && distance(end, anchor) < 0.5) continue;
        if (ignore && distance(end, ignore) < 0.5) continue;
        const gap = distance(point, end);
        if (gap < bestDistance) {
          best = end;
          bestDistance = gap;
        }
      }
    }
    if (best) {
      return {
        point: best,
        guides: [{ axis: "line", from: best, to: best, mark: best, label: "Aligned: Wall" }],
      };
    }

    const body = snapToWallCenter(point, level.walls, {
      anchor,
      ignore,
      reach: limit,
      assemblies: wallAssemblies,
      ortho: Boolean(ortho && anchor && (lockX != null || lockY != null)),
    });
    if (body) {
      return {
        point: body.point,
        guides: [{
          axis: "line",
          from: body.point,
          to: body.point,
          mark: body.point,
          label: body.kind === "mid" ? "Aligned: Wall center" : "Aligned: Wall",
        }],
      };
    }

    const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
    const refs = collectAlignRefs(level, ignore, wallAssemblies);
    if (anchor) refs.push({ x: anchor.x, y: anchor.y, kind: "wall", role: "end", label: "Aligned: Wall" });
    const inferred = inferAlignment(point, refs, level.walls, {
      tolerance: alignTolerance(pixelsPerInch, coarse),
      magnet: snapInches > 0,
      lockX,
      lockY,
      skipDiagonal: diagonal,
    });
    point = inferred.point;

    if (snapInches > 0) {
      if (diagonal && anchor) point = lockOrtho(anchor, raw, snapInches);
      else {
        if (!inferred.alignedX && lockX == null) point = { x: gridSnap(point, snapInches).x, y: point.y };
        if (!inferred.alignedY && lockY == null) point = { x: point.x, y: gridSnap(point, snapInches).y };
      }
    }

    if (!inferred.alignedX && !inferred.alignedY && inferred.guides.length === 0) {
      const projected = nearestWall(level, point, limit);
      if (
        projected &&
        projected.t > 0.02 &&
        projected.t < 0.98 &&
        (!anchor || distance(projected.point, anchor) > 12)
      ) {
        return { point: projected.point, guides: [] };
      }
    }
    return { point, guides: inferred.guides };
  }

  function preview(next: Level) {
    levelRef.current = next;
    if (!began.current) {
      onBegin();
      began.current = true;
    }
    onPreview(next);
  }

  function finish() {
    if (began.current) onEnd();
    began.current = false;
  }

  function tap(point: Point, hit: Hit | null) {
    const current = levelRef.current;
    if (tool === "select") {
      onSelect(selectionFrom(hit));
      return;
    }
    if (tool === "wall" || tool === "beam" || tool === "dimension") {
      const wallSnap = tool === "wall" ? snapWall(point, chain, current) : null;
      const snapped = wallSnap ? wallSnap.point : snap(point, chain);
      setSnapHint(snapped);
      setAlignGuides(wallSnap?.guides ?? []);
      if (!chain) {
        setChain(snapped);
        return;
      }
      if (distance(snapped, chain) < Math.max(3, snapInches * 0.45)) {
        setChain(null);
        return;
      }
      if (tool === "wall") {
        const wall: Wall = {
          id: uid("w"),
          a: chain,
          b: snapped,
          kind: wallKind,
          status: placeStatus,
          note: "",
        };
        preview({ ...current, walls: [...current.walls, wall] });
        finish();
        setChain(null);
        return;
      }
      if (tool === "beam") {
        const beam = {
          id: uid("beam"),
          a: chain,
          b: snapped,
          style: beamStyle,
          size: beamSizeText?.trim() || beamSize(beamStyle),
          status: placeStatus,
          note: "",
        };
        preview({ ...current, beams: [...current.beams, beam] });
        finish();
        setChain(null);
        onSelect({ type: "beam", id: beam.id });
        return;
      }
      const dimension = { id: uid("dim"), a: chain, b: snapped, offset: 18 };
      preview({ ...current, dimensions: [...current.dimensions, dimension] });
      finish();
      setChain(null);
      onSelect({ type: "dimension", id: dimension.id });
      return;
    }
    if (tool === "window" || tool === "door" || tool === "cased") {
      const near = nearestWall(current, point, Math.max(18, tolerance()));
      if (!near) return;
      const width = openingWidth ?? (tool === "window" || tool === "cased" ? 36 : DOOR_DEFAULT_WIDTH[doorStyle]);
      const opening = {
        id: uid("o"),
        wallId: near.wall.id,
        t: clampOpeningT(near.wall, near.t, width),
        kind: tool === "window" ? "window" as const : tool === "cased" ? "cased" as const : "door" as const,
        doorStyle: tool === "door" ? doorStyle : null,
        widthIn: width,
        hinge: "start" as const,
        swing: sideOfWall(near.wall, point),
        header: tool === "cased" ? "(2) 2x10" : "",
        status: placeStatus,
        note: "",
      };
      preview({ ...current, openings: [...current.openings, opening] });
      finish();
      onSelect({ type: "opening", id: opening.id });
      return;
    }
    if (tool === "post" || tool === "span" || tool === "stair" || tool === "landing" || tool === "callout" || tool === "note" || tool === "photo") {
      const snapped = gridSnap(point, snapInches);
      placeMark(current, snapped);
      return;
    }
    if (tool === "cabinet" || tool === "plumbing" || tool === "electrical") {
      const meta = symbolMeta(symbolKind);
      const near = nearestWall(current, point, Math.max(18, tolerance()));
      const attach = Boolean(near) && !meta.floats;
      const symbol: PlanSymbol = {
        id: uid("s"),
        kind: symbolKind,
        x: point.x,
        y: point.y,
        rotation: 0,
        wallId: attach && near ? near.wall.id : null,
        t: attach && near ? clampOpeningT(near.wall, near.t, meta.widthIn ?? 16) : null,
        side: near ? sideOfWall(near.wall, point) : 1,
        widthIn: meta.widthIn,
        depthIn: meta.depthIn,
        status: placeStatus,
        note: "",
      };
      if (!attach) {
        const snapped = gridSnap(point, snapInches);
        symbol.x = snapped.x;
        symbol.y = snapped.y;
      }
      preview({ ...current, symbols: [...current.symbols, symbol] });
      finish();
      onSelect({ type: "symbol", id: symbol.id });
      return;
    }
    if (tool === "floor") {
      const anchor = floorChain.length > 0 ? floorChain[floorChain.length - 1] : null;
      const snapped = snap(point, anchor);
      if (floorChain.length >= 3 && distance(snapped, floorChain[0]) <= Math.max(8, tolerance())) {
        const floor = {
          id: uid("floor"),
          points: floorChain,
          material: floorMaterial,
          grain: floorGrain,
          status: placeStatus,
          note: "",
        };
        preview({ ...current, floors: [...(current.floors ?? []), floor] });
        finish();
        setFloorChain([]);
        onSelect({ type: "floor", id: floor.id });
        return;
      }
      setFloorChain([...floorChain, snapped]);
      setChain(snapped);
      return;
    }
    if (tool === "room" || tool === "zone") onSelect(selectionFrom(hit));
  }

  function commitLine(kind: "wall" | "beam" | "dimension", a: Point, b: Point) {
    const current = levelRef.current;
    if (kind === "wall") {
      const wall: Wall = { id: uid("w"), a, b, kind: wallKind, status: placeStatus, note: "" };
      preview({ ...current, walls: [...current.walls, wall] });
      finish();
      setChain(null);
      return;
    }
    if (kind === "beam") {
      const beam = {
        id: uid("beam"),
        a,
        b,
        style: beamStyle,
        size: beamSizeText?.trim() || beamSize(beamStyle),
        status: placeStatus,
        note: "",
      };
      preview({ ...current, beams: [...current.beams, beam] });
      finish();
      setChain(null);
      onSelect({ type: "beam", id: beam.id });
      return;
    }
    const dimension = { id: uid("dim"), a, b, offset: 18 };
    preview({ ...current, dimensions: [...current.dimensions, dimension] });
    finish();
    setChain(null);
    onSelect({ type: "dimension", id: dimension.id });
  }

  function placeMark(current: Level, snapped: Point) {
    if (tool === "post") {
      const post = { id: uid("post"), x: snapped.x, y: snapped.y, size: postSize, footing: postFooting, status: placeStatus, note: "" };
      preview({ ...current, posts: [...current.posts, post] });
      finish();
      onSelect({ type: "post", id: post.id });
      return;
    }
    if (tool === "span") {
      const span = {
        id: uid("span"),
        x: snapped.x,
        y: snapped.y,
        rotation: 90,
        lengthIn: 96,
        callout: spanCallout.trim() || "2x10 @ 16\" OC",
        status: placeStatus,
        note: "",
      };
      preview({ ...current, spans: [...current.spans, span] });
      finish();
      onSelect({ type: "span", id: span.id });
      return;
    }
    if (tool === "stair") {
      const stair = {
        id: uid("stair"),
        x: snapped.x,
        y: snapped.y,
        widthIn: stairWidth,
        lengthIn: Math.max(24, stairTreads * 10),
        rotation: 0,
        treads: stairTreads,
        direction: stairDirection,
        rails: stairRails,
        riseNote: stairRise,
        runNote: stairRun,
        status: placeStatus,
        note: "",
      };
      preview({ ...current, stairs: [...current.stairs, stair] });
      finish();
      onSelect({ type: "stair", id: stair.id });
      return;
    }
    if (tool === "landing") {
      const origin = snapLanding(current, snapped);
      const landing = {
        id: uid("land"),
        x: origin.x,
        y: origin.y,
        widthIn: 48,
        depthIn: 36,
        rotation: 0,
        rails: stairRails === "none" ? "both" : stairRails,
        status: placeStatus,
        note: "",
      };
      preview({ ...current, landings: [...current.landings, landing] });
      finish();
      onSelect({ type: "landing", id: landing.id });
      return;
    }
    if (tool === "callout") {
      const callout = { id: uid("call"), x: snapped.x, y: snapped.y, label: "Hold-down", status: placeStatus, note: "" };
      preview({ ...current, callouts: [...current.callouts, callout] });
      finish();
      onSelect({ type: "callout", id: callout.id });
      return;
    }
    if (tool === "note") {
      const note = {
        id: uid("note"),
        n: nextNumber(current.notes),
        x: snapped.x - 22,
        y: snapped.y - 22,
        tipX: snapped.x,
        tipY: snapped.y,
        title: "",
        body: "",
        trade: "" as const,
      };
      preview({ ...current, notes: [...current.notes, note] });
      finish();
      onSelect({ type: "note", id: note.id });
      return;
    }
    const photo = {
      id: uid("photo"),
      n: nextNumber(current.photos),
      x: snapped.x,
      y: snapped.y,
      rotation: 0,
      caption: "",
      imageIds: [] as string[],
    };
    preview({ ...current, photos: [...current.photos, photo] });
    finish();
    onSelect({ type: "photo", id: photo.id });
    onPhotoPlaced?.(photo.id);
  }

  function moveGesture(event: PointerEvent, active: Gesture) {
    const current = levelRef.current;
    if (active.type === "pan") {
      const dx = (event.clientX - active.x) / active.scale;
      const dy = (event.clientY - active.y) / active.scale;
      setView({ ...active.view, x: active.view.x - dx, y: active.view.y - dy });
      return;
    }
    const point = worldFrom(event.clientX, event.clientY);
    if (active.type === "move-wall") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const wall = active.origin.walls.find((item) => item.id === active.id);
      if (wall) {
        setHud(lineHud(
          { x: wall.a.x + delta.x, y: wall.a.y + delta.y },
          { x: wall.b.x + delta.x, y: wall.b.y + delta.y },
          ortho,
          snapInches,
        ));
      }
      preview({
        ...active.origin,
        walls: active.origin.walls.map((item) =>
          item.id === active.id
            ? { ...item, a: { x: item.a.x + delta.x, y: item.a.y + delta.y }, b: { x: item.b.x + delta.x, y: item.b.y + delta.y } }
            : item,
        ),
      });
      return;
    }
    if (active.type === "move-end") {
      const wall = active.origin.walls.find((item) => item.id === active.id);
      if (!wall) return;
      const fixed = active.end === "a" ? wall.b : wall.a;
      const moving = active.end === "a" ? wall.a : wall.b;
      const wallSnap = snapWall(point, ortho ? fixed : null, active.origin, moving);
      const snapped = wallSnap.point;
      const nextA = active.end === "a" ? snapped : wall.a;
      const nextB = active.end === "b" ? snapped : wall.b;
      setHud(lineHud(nextA, nextB, ortho, snapInches));
      setAlignGuides(wallSnap.guides);
      setSnapHint(snapped);
      preview({
        ...active.origin,
        walls: active.origin.walls.map((item) => (item.id === wall.id ? { ...item, [active.end]: snapped } : item)),
      });
      return;
    }
    if (active.type === "move-opening") {
      const opening = active.origin.openings.find((item) => item.id === active.id);
      const wall = opening ? active.origin.walls.find((item) => item.id === opening.wallId) : undefined;
      if (!opening || !wall) return;
      const projected = nearestWall({ ...active.origin, walls: [wall] }, point, 100000);
      if (!projected) return;
      preview({
        ...active.origin,
        openings: active.origin.openings.map((item) =>
          item.id === opening.id ? { ...item, t: clampOpeningT(wall, projected.t, item.widthIn) } : item,
        ),
      });
      return;
    }
    if (active.type === "move-symbol") {
      const symbol = active.origin.symbols.find((item) => item.id === active.id);
      if (!symbol) return;
      const meta = symbolMeta(symbol.kind);
      const near = nearestWall(active.origin, point, Math.max(18, tolerance()));
      const snapped = gridSnap(point, snapInches);
      preview({
        ...active.origin,
        symbols: active.origin.symbols.map((item) => {
          if (item.id !== symbol.id) return item;
          if (near && !meta.floats) {
            return { ...item, wallId: near.wall.id, t: near.t, side: sideOfWall(near.wall, point), x: point.x, y: point.y };
          }
          return { ...item, wallId: null, t: null, x: snapped.x, y: snapped.y };
        }),
      });
      return;
    }
    if (active.type === "move-beam") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const beam = active.origin.beams.find((item) => item.id === active.id);
      if (beam) {
        setHud(lineHud(
          { x: beam.a.x + delta.x, y: beam.a.y + delta.y },
          { x: beam.b.x + delta.x, y: beam.b.y + delta.y },
          ortho,
          snapInches,
        ));
      }
      preview({
        ...active.origin,
        beams: active.origin.beams.map((item) =>
          item.id === active.id
            ? { ...item, a: { x: item.a.x + delta.x, y: item.a.y + delta.y }, b: { x: item.b.x + delta.x, y: item.b.y + delta.y } }
            : item,
        ),
      });
      return;
    }
    if (active.type === "move-dimension") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const item = active.origin.dimensions.find((dimension) => dimension.id === active.id);
      if (item) {
        setHud(lineHud(
          { x: item.a.x + delta.x, y: item.a.y + delta.y },
          { x: item.b.x + delta.x, y: item.b.y + delta.y },
          ortho,
          snapInches,
        ));
      }
      preview({
        ...active.origin,
        dimensions: active.origin.dimensions.map((dimension) =>
          dimension.id === active.id
            ? { ...dimension, a: { x: dimension.a.x + delta.x, y: dimension.a.y + delta.y }, b: { x: dimension.b.x + delta.x, y: dimension.b.y + delta.y } }
            : dimension,
        ),
      });
      return;
    }
    if (active.type === "move-point") {
      const snapped = gridSnap(point, snapInches);
      if (active.kind === "stair") {
        const stair = active.origin.stairs.find((item) => item.id === active.id);
        if (stair) setHud(stairHud(stair, ortho, snapInches));
      } else if (active.kind === "landing") {
        const landing = active.origin.landings.find((item) => item.id === active.id);
        if (landing) {
          setHud({
            primary: `${formatInches(landing.widthIn)} × ${formatInches(landing.depthIn)}`,
            angle: ortho ? "90° ORTHO" : "FREE",
            snap: snapLabel(snapInches),
          });
        }
      }
      preview(movePoint(active.origin, active.kind, active.id, snapped));
      return;
    }
    if (active.type === "move-markup") {
      const dx = point.x - active.start.x;
      const dy = point.y - active.start.y;
      preview({
        ...active.origin,
        markups: (active.origin.markups ?? []).map((mark) =>
          mark.id === active.id
            ? { ...mark, points: mark.points.map((corner) => ({ x: corner.x + dx, y: corner.y + dy })) }
            : mark,
        ),
      });
      return;
    }
    if (active.type === "move-zone") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const zone = active.origin.zones.find((item) => item.id === active.id);
      if (zone) setHud(boundsHud(zone.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })), ortho, snapInches));
      preview({
        ...active.origin,
        zones: active.origin.zones.map((item) =>
          item.id === active.id ? { ...item, points: item.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })) } : item,
        ),
      });
      return;
    }
    if (active.type === "move-room") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const room = active.origin.rooms.find((item) => item.id === active.id);
      if (room) setHud(boundsHud(room.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })), ortho, snapInches));
      preview({
        ...active.origin,
        rooms: active.origin.rooms.map((item) =>
          item.id === active.id
            ? { ...item, points: item.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })) }
            : item,
        ),
      });
      return;
    }
    if (active.type === "move-floor") {
      const delta = deltaPoint(active.start, gridSnap(point, snapInches), ortho);
      const floor = (active.origin.floors ?? []).find((item) => item.id === active.id);
      if (floor) setHud(boundsHud(floor.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })), ortho, snapInches));
      preview({
        ...active.origin,
        floors: (active.origin.floors ?? []).map((item) =>
          item.id === active.id ? { ...item, points: item.points.map((corner) => ({ x: corner.x + delta.x, y: corner.y + delta.y })) } : item,
        ),
      });
      return;
    }
    if (active.type === "draw-line") {
      const wallSnap = active.tool === "wall" ? snapWall(point, active.anchor, active.origin) : null;
      const end = wallSnap ? wallSnap.point : snap(point, active.anchor);
      setCursor(end);
      setSnapHint(end);
      setAlignGuides(wallSnap?.guides ?? []);
      setRubber({ a: active.anchor, b: end, kind: active.tool === "wall" ? wallKind : "interior" });
      setHud(lineHud(active.anchor, end, ortho, snapInches));
      return;
    }
    if (active.type === "draw-stair") {
      const end = snap(point, active.anchor);
      const stair = stairFromDrag(active.anchor, end, stairWidth, stairTreads, stairDirection, stairRails, stairRise, stairRun, placeStatus);
      setCursor(end);
      setSnapHint(end);
      setHud(lineHud(active.anchor, end, ortho, snapInches));
      preview({
        ...active.origin,
        stairs: [...active.origin.stairs.filter((item) => item.id !== "draft-stair"), { ...stair, id: "draft-stair" }],
      });
      return;
    }
    if (active.type === "draw-landing") {
      const snapped = gridSnap(point, snapInches);
      const width = Math.abs(snapped.x - active.anchor.x);
      const depth = Math.abs(snapped.y - active.anchor.y);
      setDraftRect({ a: active.anchor, b: snapped });
      setHud(rectHud(active.anchor, snapped, ortho, snapInches));
      const landings = active.origin.landings.filter((item) => item.id !== "draft-land");
      if (width < 6 || depth < 6) {
        preview({ ...active.origin, landings });
        return;
      }
      preview({
        ...active.origin,
        landings: [
          ...landings,
          {
            id: "draft-land",
            x: Math.min(active.anchor.x, snapped.x),
            y: Math.min(active.anchor.y, snapped.y),
            widthIn: width,
            depthIn: depth,
            rotation: 0,
            rails: stairRails === "none" ? "both" : stairRails,
            status: placeStatus,
            note: "",
          },
        ],
      });
      return;
    }
    if (active.type === "draw-zone") {
      const snapped = gridSnap(point, snapInches);
      const points = rectangle(active.anchor, snapped);
      const zones = active.origin.zones.filter((zone) => zone.id !== "draft-zone");
      setDraftRect({ a: active.anchor, b: snapped });
      setHud(rectHud(active.anchor, snapped, ortho, snapInches));
      if (Math.abs(snapped.x - active.anchor.x) < 6 || Math.abs(snapped.y - active.anchor.y) < 6) {
        preview({ ...active.origin, zones });
        return;
      }
      preview({
        ...active.origin,
        zones: [...zones, { id: "draft-zone", kind: zoneKind, points, boardAngle: 0, status: placeStatus, note: "" }],
      });
      return;
    }
    if (active.type === "draw-floor") {
      const snapped = gridSnap(point, snapInches);
      const points = rectangle(active.anchor, snapped);
      const floors = (active.origin.floors ?? []).filter((floor) => floor.id !== "draft-floor");
      setDraftRect({ a: active.anchor, b: snapped });
      setHud(rectHud(active.anchor, snapped, ortho, snapInches));
      if (Math.abs(snapped.x - active.anchor.x) < 6 || Math.abs(snapped.y - active.anchor.y) < 6) {
        preview({ ...active.origin, floors });
        return;
      }
      preview({
        ...active.origin,
        floors: [...floors, { id: "draft-floor", points, material: floorMaterial, grain: floorGrain, status: placeStatus, note: "" }],
      });
      return;
    }
    if (active.type === "draw-room") {
      const snapped = gridSnap(point, snapInches);
      const points = rectangle(active.anchor, snapped);
      const rooms = active.origin.rooms.filter((room) => room.id !== "draft-room");
      setDraftRect({ a: active.anchor, b: snapped });
      setHud(rectHud(active.anchor, snapped, ortho, snapInches));
      if (Math.abs(snapped.x - active.anchor.x) < 6 || Math.abs(snapped.y - active.anchor.y) < 6) {
        preview({ ...active.origin, rooms });
        return;
      }
      preview({
        ...active.origin,
        rooms: [...rooms, { id: "draft-room", name: "Room", points }],
      });
      return;
    }
    if (active.type === "draw-ink") {
      const nextPoint = active.shape === "box" ? gridSnap(point, snapInches) : point;
      const points = active.shape === "box" ? rectangle(active.start, nextPoint) : appendInk(active.points, nextPoint);
      active.points = points;
      setDraftMarkup({
        id: "draft-markup",
        kind: active.kind,
        shape: active.shape,
        color: markupColor,
        width: active.kind === "highlight" ? 10 : markupWidth,
        points,
        note: markupNote,
      });
      if (active.shape === "box") setHud(rectHud(active.start, nextPoint, ortho, snapInches));
    }
    void current;
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const svg = svgRef.current;
    if (!svg) return;
    svg.setPointerCapture(event.pointerId);
    if (pointers.current.size >= 2) {
      gesture.current = null;
      began.current = false;
      setHud(null);
      setRubber(null);
      setDraftRect(null);
      return;
    }
    if (event.button === 1 || tool === "pan" || spaceRef.current) {
      gesture.current = { type: "pan", x: event.clientX, y: event.clientY, view: viewRef.current, scale: screenScale(svg) };
      return;
    }
    if (event.button !== 0) return;
    const point = worldFrom(event.clientX, event.clientY);
    const hit = hitTest(levelRef.current, point, tolerance(), tool === "select");
    gesture.current = { type: "pending", x: event.clientX, y: event.clientY, world: point, hit, origin: levelRef.current };
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      const pts = [...pointers.current.values()];
      if (pts.length >= 2) pinch(pts[0], pts[1]);
      return;
    }
    const point = worldFrom(event.clientX, event.clientY);
    if (tool === "wall" || tool === "beam" || tool === "dimension" || tool === "floor") {
      const anchor = tool === "floor" ? floorChain[floorChain.length - 1] ?? null : chain;
      if (tool === "wall") {
        const wallSnap = snapWall(point, anchor, levelRef.current);
        setCursor(wallSnap.point);
        setSnapHint(wallSnap.point);
        setAlignGuides(wallSnap.guides);
      } else {
        const snapped = snap(point, anchor);
        setCursor(snapped);
        setSnapHint(snapped);
        setAlignGuides([]);
      }
    } else if (tool !== "select") {
      setAlignGuides([]);
    }
    const active = gesture.current;
    if (!active) return;
    if (active.type === "pending") {
      if (Math.hypot(event.clientX - active.x, event.clientY - active.y) < 5) return;
      const next = promote(active, point);
      gesture.current = next;
      if (next.type !== "pending") moveGesture(event.nativeEvent, next);
      return;
    }
    moveGesture(event.nativeEvent, active);
  }

  function promote(pending: Extract<Gesture, { type: "pending" }>, point: Point): Gesture {
    const svg = svgRef.current;
    if (tool === "room") return { type: "draw-room", origin: pending.origin, anchor: gridSnap(pending.world, snapInches) };
    if (tool === "zone") return { type: "draw-zone", origin: pending.origin, anchor: gridSnap(pending.world, snapInches) };
    if (tool === "floor") return { type: "draw-floor", origin: pending.origin, anchor: gridSnap(pending.world, snapInches) };
    if (tool === "stair") return { type: "draw-stair", origin: pending.origin, anchor: gridSnap(pending.world, snapInches) };
    if (tool === "landing") return { type: "draw-landing", origin: pending.origin, anchor: snapLanding(pending.origin, gridSnap(pending.world, snapInches)) };
    if (tool === "wall" || tool === "beam" || tool === "dimension") {
      const start = tool === "wall" ? snapWall(pending.world, null, pending.origin).point : snap(pending.world, null);
      return { type: "draw-line", tool, origin: pending.origin, anchor: chain ?? start };
    }
    if (tool === "highlight" || tool === "pen") {
      const shape = tool === "highlight" ? highlightShape : "freehand";
      const start = shape === "box" ? gridSnap(pending.world, snapInches) : pending.world;
      return { type: "draw-ink", origin: pending.origin, kind: tool, shape, start, points: [start] };
    }
    if (tool !== "select" || !svg) {
      return { type: "pan", x: pending.x, y: pending.y, view: viewRef.current, scale: svg ? screenScale(svg) : 1 };
    }
    const hit = pending.hit;
    if (!hit || hit.type === "face") {
      return { type: "pan", x: pending.x, y: pending.y, view: viewRef.current, scale: screenScale(svg) };
    }
    if (hit.type === "endpoint") return { type: "move-end", id: hit.wallId, end: hit.end, origin: pending.origin };
    if (hit.type === "wall") return { type: "move-wall", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "opening") return { type: "move-opening", id: hit.id, origin: pending.origin };
    if (hit.type === "symbol") return { type: "move-symbol", id: hit.id, origin: pending.origin, start: point };
    if (hit.type === "manual-room") return { type: "move-room", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "beam") return { type: "move-beam", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "dimension") return { type: "move-dimension", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "zone") return { type: "move-zone", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "floor") return { type: "move-floor", id: hit.id, origin: pending.origin, start: gridSnap(point, snapInches) };
    if (hit.type === "markup") return { type: "move-markup", id: hit.id, origin: pending.origin, start: point };
    if (hit.type === "post" || hit.type === "span" || hit.type === "stair" || hit.type === "landing" || hit.type === "callout" || hit.type === "note" || hit.type === "photo") {
      return { type: "move-point", id: hit.id, kind: hit.type, origin: pending.origin };
    }
    return pending;
  }

  function pinch(a: { x: number; y: number }, b: { x: number; y: number }) {
    const svg = svgRef.current;
    if (!svg) return;
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const previous = gesture.current;
    if (!previous || previous.type !== "pinch") {
      gesture.current = { type: "pinch", dist, midX, midY, view: viewRef.current };
      return;
    }
    setView(pinchView(previous, midX, midY, dist, svg));
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    const active = gesture.current;
    gesture.current = null;
    if (pointers.current.size > 0) return;
    if (!active) {
      finish();
      return;
    }
    if (active.type === "pending") {
      tap(active.world, active.hit);
      setHud(null);
      setDraftMarkup(null);
      return;
    }
    setHud(null);
    setRubber(null);
    setDraftRect(null);
    setAlignGuides([]);
    if (active.type === "draw-line") {
      const end = worldFrom(event.clientX, event.clientY);
      const snapped = active.tool === "wall" ? snapWall(end, active.anchor, active.origin).point : snap(end, active.anchor);
      if (distance(snapped, active.anchor) < Math.max(3, snapInches * 0.45)) {
        if (!chain) setChain(active.anchor);
        finish();
        return;
      }
      commitLine(active.tool, active.anchor, snapped);
      return;
    }
    if (active.type === "draw-stair") {
      const drafted = levelRef.current.stairs.find((item) => item.id === "draft-stair");
      if (drafted && drafted.lengthIn >= 24) {
        const id = uid("stair");
        preview({
          ...levelRef.current,
          stairs: levelRef.current.stairs.map((item) => (item.id === "draft-stair" ? { ...item, id } : item)),
        });
        onSelect({ type: "stair", id });
      } else {
        preview({ ...levelRef.current, stairs: levelRef.current.stairs.filter((item) => item.id !== "draft-stair") });
        placeMark(levelRef.current, active.anchor);
      }
    }
    if (active.type === "draw-landing") {
      const drafted = levelRef.current.landings.find((item) => item.id === "draft-land");
      if (drafted) {
        const id = uid("land");
        preview({
          ...levelRef.current,
          landings: levelRef.current.landings.map((item) => (item.id === "draft-land" ? { ...item, id } : item)),
        });
        onSelect({ type: "landing", id });
      } else {
        placeMark(levelRef.current, active.anchor);
      }
    }
    if (active.type === "draw-floor") {
      const drafted = (levelRef.current.floors ?? []).find((floor) => floor.id === "draft-floor");
      if (drafted) {
        const id = uid("floor");
        preview({
          ...levelRef.current,
          floors: (levelRef.current.floors ?? []).map((floor) => (floor.id === "draft-floor" ? { ...floor, id } : floor)),
        });
        setFloorChain([]);
        onSelect({ type: "floor", id });
      } else {
        tap(active.anchor, null);
      }
    }
    if (active.type === "draw-zone") {
      const drafted = levelRef.current.zones.find((zone) => zone.id === "draft-zone");
      if (drafted) {
        const id = uid("zone");
        preview({
          ...levelRef.current,
          zones: levelRef.current.zones.map((zone) => (zone.id === "draft-zone" ? { ...zone, id } : zone)),
        });
        onSelect({ type: "zone", id });
      }
    }
    if (active.type === "draw-ink") {
      const end = worldFrom(event.clientX, event.clientY);
      const nextPoint = active.shape === "box" ? gridSnap(end, snapInches) : end;
      const points = active.shape === "box" ? rectangle(active.start, nextPoint) : appendInk(active.points, nextPoint);
      setDraftMarkup(null);
      const longEnough = active.shape === "box"
        ? Math.abs(points[2].x - points[0].x) >= 6 && Math.abs(points[2].y - points[0].y) >= 6
        : points.length >= 2;
      if (longEnough) {
        const id = uid("ink");
        preview({
          ...active.origin,
          markups: [...(active.origin.markups ?? []), {
            id,
            kind: active.kind,
            shape: active.shape,
            color: markupColor,
            width: active.kind === "highlight" ? 10 : markupWidth,
            points,
            note: markupNote,
          }],
        });
        onSelect({ type: "markup", id });
      } else {
        preview(active.origin);
      }
      finish();
      return;
    }
    if (active.type === "draw-room") {
      const drafted = levelRef.current.rooms.find((room) => room.id === "draft-room");
      if (drafted) {
        const id = uid("room");
        preview({
          ...levelRef.current,
          rooms: levelRef.current.rooms.map((room) => (room.id === "draft-room" ? { ...room, id } : room)),
        });
        onSelect({ type: "manual-room", id });
      }
    }
    finish();
  }

  const floorAnchor = floorChain.length > 0 ? floorChain[floorChain.length - 1] : null;
  const draft =
    rubber ??
    (chain && cursor && (tool === "wall" || tool === "beam" || tool === "dimension")
      ? { a: chain, b: cursor, kind: tool === "wall" ? wallKind : "interior" as const }
      : floorAnchor && cursor && tool === "floor"
        ? { a: floorAnchor, b: cursor, kind: "interior" as const }
        : null);
  const exportBounds = levelBounds(level);
  const exportView = exportBounds ? fitView(exportBounds, 1.3, 0.12) : defaultView(1.3);
  const showMinor = snapInches * pixelsPerInch >= 8;

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={`plan-svg tool-${tool}${spacePan ? " space-pan" : ""}`}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        role="img"
        aria-label={`${level.name} plan. ${toolHint(tool)}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(event) => {
          event.preventDefault();
          setChain(null);
        }}
        onDoubleClick={(event) => {
          event.preventDefault();
          setChain(null);
        }}
      >
        <rect x={view.x} y={view.y} width={view.w} height={view.h} fill={PAPER} />
        {underlays.map((ghost) => (
          <PlanScene
            key={ghost.id}
            level={ghost}
            view={view}
            feetPerSquare={feetPerSquare}
            snapInches={snapInches}
            showGrid={false}
            showMinor={false}
            showScale={false}
            interactive={false}
            pixelsPerInch={pixelsPerInch}
            selection={null}
          draft={null}
          chain={null}
          snapHint={null}
          alignGuides={null}
          layers={layers ?? defaultLayers()}
          ghost
          draftMarkup={null}
          wallAssemblies={wallAssemblies}
        />
        ))}
        <PlanScene
          level={level}
          view={view}
          feetPerSquare={feetPerSquare}
          snapInches={snapInches}
          showGrid
          showMinor={showMinor}
          showScale
          interactive
          pixelsPerInch={pixelsPerInch}
          selection={selection}
          draft={draft}
          draftRect={draftRect}
          chain={chain}
          snapHint={snapHint}
          alignGuides={alignGuides}
          layers={layers ?? defaultLayers()}
          draftMarkup={draftMarkup}
          wallAssemblies={wallAssemblies}
          draftWall={tool === "wall"}
        />
      </svg>
      <svg ref={exportRef} className="export-svg" viewBox={`${exportView.x} ${exportView.y - 36} ${exportView.w} ${exportView.h + 36}`} width="1400" height={Math.round(1400 * ((exportView.h + 36) / exportView.w))} aria-hidden="true">
        <rect x={exportView.x} y={exportView.y - 36} width={exportView.w} height={exportView.h + 36} fill={PAPER} />
        <text x={exportView.x + 12} y={exportView.y - 14} fontSize="16" fontFamily="Arial, Helvetica, sans-serif" fill="#1c2430">
          {title}
        </text>
        <PlanScene
          level={level}
          view={exportView}
          feetPerSquare={feetPerSquare}
          snapInches={snapInches}
          showGrid
          showMinor={false}
          showScale
          interactive={false}
          pixelsPerInch={8}
          selection={null}
          draft={null}
          chain={null}
          snapHint={null}
          layers={layers ?? defaultLayers()}
          wallAssemblies={wallAssemblies}
        />
      </svg>
      {hud ? (
        <div className="measure-hud" role="status" aria-live="polite">
          <strong>{hud.primary}</strong>
          <span>{hud.angle}</span>
          <span>{hud.snap}</span>
        </div>
      ) : null}
      {children}
      {chain && tool === "wall" ? <p className="draw-hint">Drag to length, or tap the end of this wall.</p> : null}
      {chain && tool !== "wall" && tool !== "floor" ? <p className="draw-hint">Tap the second point.</p> : null}
      {floorChain.length > 0 && tool === "floor" ? <p className="draw-hint">Tap the next corner, or tap the first corner to close.</p> : null}
    </div>
  );
});

type Gesture =
  | { type: "pan"; x: number; y: number; view: ViewBox; scale: number }
  | { type: "pinch"; dist: number; midX: number; midY: number; view: ViewBox }
  | { type: "pending"; x: number; y: number; world: Point; hit: Hit | null; origin: Level }
  | { type: "move-wall"; id: string; origin: Level; start: Point }
  | { type: "move-end"; id: string; end: "a" | "b"; origin: Level }
  | { type: "move-opening"; id: string; origin: Level }
  | { type: "move-symbol"; id: string; origin: Level; start: Point }
  | { type: "move-room"; id: string; origin: Level; start: Point }
  | { type: "move-beam"; id: string; origin: Level; start: Point }
  | { type: "move-dimension"; id: string; origin: Level; start: Point }
  | { type: "move-zone"; id: string; origin: Level; start: Point }
  | { type: "move-floor"; id: string; origin: Level; start: Point }
  | { type: "move-point"; id: string; kind: "post" | "span" | "stair" | "landing" | "callout" | "note" | "photo"; origin: Level }
  | { type: "draw-room"; origin: Level; anchor: Point }
  | { type: "draw-zone"; origin: Level; anchor: Point }
  | { type: "draw-floor"; origin: Level; anchor: Point }
  | { type: "draw-stair"; origin: Level; anchor: Point }
  | { type: "draw-landing"; origin: Level; anchor: Point }
  | { type: "draw-line"; tool: "wall" | "beam" | "dimension"; origin: Level; anchor: Point }
  | { type: "draw-ink"; origin: Level; kind: "highlight" | "pen"; shape: "freehand" | "box"; start: Point; points: Point[] }
  | { type: "move-markup"; id: string; origin: Level; start: Point };

function worldFromPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM();
  if (ctm) {
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const world = point.matrixTransform(ctm.inverse());
    return { x: world.x, y: world.y };
  }
  const current = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  return {
    x: current.x + ((clientX - rect.left) / Math.max(1, rect.width)) * current.width,
    y: current.y + ((clientY - rect.top) / Math.max(1, rect.height)) * current.height,
  };
}

function screenScale(svg: SVGSVGElement): number {
  const ctm = svg.getScreenCTM();
  if (ctm && Math.abs(ctm.a) > 1e-6) return Math.abs(ctm.a);
  const rect = svg.getBoundingClientRect();
  return rect.width / Math.max(1, svg.viewBox.baseVal.width);
}

function fitAspect(view: ViewBox, aspect: number): ViewBox {
  if (!(aspect > 0.2)) return view;
  const cx = view.x + view.w / 2;
  const cy = view.y + view.h / 2;
  let w = view.w;
  let h = view.h;
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;
  if (Math.abs(w - view.w) < 0.01 && Math.abs(h - view.h) < 0.01) return view;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function zoomAt(view: ViewBox, focus: Point, factor: number): ViewBox {
  const nextW = clamp(view.w / factor, 48, 2400);
  const nextH = clamp(view.h / factor, 48, 2400);
  const px = (focus.x - view.x) / Math.max(1e-6, view.w);
  const py = (focus.y - view.y) / Math.max(1e-6, view.h);
  return { x: focus.x - px * nextW, y: focus.y - py * nextH, w: nextW, h: nextH };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function deltaPoint(start: Point, now: Point, ortho: boolean): Point {
  const delta = { x: now.x - start.x, y: now.y - start.y };
  if (!ortho) return delta;
  return Math.abs(delta.x) >= Math.abs(delta.y) ? { x: delta.x, y: 0 } : { x: 0, y: delta.y };
}

function rectangle(a: Point, b: Point): Point[] {
  return [
    { x: a.x, y: a.y },
    { x: b.x, y: a.y },
    { x: b.x, y: b.y },
    { x: a.x, y: b.y },
  ];
}

type MeasureHud = { primary: string; angle: string; snap: string };

function snapLabel(snapInches: number): string {
  return snapModeLabel(snapInches);
}

function appendInk(points: Point[], point: Point): Point[] {
  const last = points[points.length - 1];
  if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.6) return points;
  return [...points, point].slice(0, 400);
}

function angleLabel(a: Point, b: Point, orthoOn: boolean): string {
  const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  let shown = Math.round(deg);
  if (shown < 0) shown += 360;
  const face = shown > 180 ? shown - 360 : shown;
  const abs = Math.abs(face === -180 ? 180 : face);
  const locked = shown % 45 === 0;
  if (orthoOn && locked) return `${abs}° ORTHO`;
  return `${abs}°`;
}

function lineHud(a: Point, b: Point, orthoOn: boolean, snapInches: number): MeasureHud {
  return { primary: formatInches(distance(a, b)), angle: angleLabel(a, b, orthoOn), snap: snapLabel(snapInches) };
}

function rectHud(a: Point, b: Point, orthoOn: boolean, snapInches: number): MeasureHud {
  return {
    primary: `${formatInches(Math.abs(b.x - a.x))} × ${formatInches(Math.abs(b.y - a.y))}`,
    angle: orthoOn ? "90° ORTHO" : "FREE",
    snap: snapLabel(snapInches),
  };
}

function boundsHud(points: Point[], orthoOn: boolean, snapInches: number): MeasureHud {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return rectHud({ x: Math.min(...xs), y: Math.min(...ys) }, { x: Math.max(...xs), y: Math.max(...ys) }, orthoOn, snapInches);
}

function stairHud(stair: { x: number; y: number; lengthIn: number; rotation: number }, orthoOn: boolean, snapInches: number): MeasureHud {
  const run = ((stair.rotation + 90) * Math.PI) / 180;
  return lineHud(
    { x: stair.x, y: stair.y },
    { x: stair.x + Math.cos(run) * stair.lengthIn, y: stair.y + Math.sin(run) * stair.lengthIn },
    orthoOn,
    snapInches,
  );
}

function lockOrtho(anchor: Point, raw: Point, snapInches: number): Point {
  const dx = raw.x - anchor.x;
  const dy = raw.y - anchor.y;
  if (Math.hypot(dx, dy) < 0.25) return { x: anchor.x, y: anchor.y };
  const ang = Math.atan2(dy, dx);
  const snappedAng = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
  const quarter = ((Math.round((snappedAng * 180) / Math.PI) % 360) + 360) % 360;
  if (quarter % 180 === 0) return { x: gridSnap({ x: raw.x, y: 0 }, snapInches).x, y: anchor.y };
  if (quarter % 90 === 0) return { x: anchor.x, y: gridSnap({ x: 0, y: raw.y }, snapInches).y };
  const signX = Math.cos(snappedAng) >= 0 ? 1 : -1;
  const signY = Math.sin(snappedAng) >= 0 ? 1 : -1;
  const mag = gridSnap({ x: (Math.abs(dx) + Math.abs(dy)) / 2, y: 0 }, snapInches).x;
  return { x: anchor.x + signX * mag, y: anchor.y + signY * mag };
}

function snapLanding(level: Level, point: Point): Point {
  let best = point;
  let bestDistance = 24;
  for (const stair of level.stairs) {
    const corners = rotatedBox({ x: stair.x, y: stair.y }, stair.widthIn, stair.lengthIn, stair.rotation);
    for (const corner of corners) {
      const gap = distance(point, corner);
      if (gap < bestDistance) {
        best = corner;
        bestDistance = gap;
      }
    }
  }
  return best;
}

function stairFromDrag(
  anchor: Point,
  end: Point,
  widthIn: number,
  treads: number,
  direction: "up" | "down",
  rails: RailSide,
  riseNote: string,
  runNote: string,
  status: Status,
) {
  const lengthIn = Math.max(24, distance(anchor, end));
  const runDeg = (Math.atan2(end.y - anchor.y, end.x - anchor.x) * 180) / Math.PI;
  const rotation = runDeg - 90;
  const radians = (rotation * Math.PI) / 180;
  const along = { x: Math.cos(radians), y: Math.sin(radians) };
  return {
    id: "draft-stair",
    x: anchor.x - (along.x * widthIn) / 2,
    y: anchor.y - (along.y * widthIn) / 2,
    widthIn,
    lengthIn,
    rotation,
    treads,
    direction,
    rails,
    riseNote,
    runNote,
    status,
    note: "",
  };
}

function pinchView(previous: Extract<Gesture, { type: "pinch" }>, midX: number, midY: number, dist: number, svg: SVGSVGElement): ViewBox {
  const focus = worldFromPoint(svg, previous.midX, previous.midY);
  const zoomed = zoomAt(previous.view, focus, dist / Math.max(8, previous.dist));
  const scale = screenScale(svg);
  const dx = (midX - previous.midX) / scale;
  const dy = (midY - previous.midY) / scale;
  return { ...zoomed, x: zoomed.x - dx, y: zoomed.y - dy };
}

function selectionFrom(hit: Hit | null): Selection {
  if (!hit) return null;
  if (hit.type === "endpoint") return { type: "wall", id: hit.wallId };
  return hit;
}

function nextNumber(items: { n: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.n), 0) + 1;
}

export function beamSize(style: BeamStyle): string {
  if (style === "lvl") return "3-1/2\" x 11-7/8\" LVL";
  if (style === "drop") return "(2) 2x12";
  if (style === "ridge") return "2x10 ridge";
  return "(2) 2x10";
}

function movePoint(level: Level, kind: "post" | "span" | "stair" | "landing" | "callout" | "note" | "photo", id: string, point: Point): Level {
  if (kind === "post") return { ...level, posts: level.posts.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
  if (kind === "span") return { ...level, spans: level.spans.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
  if (kind === "stair") return { ...level, stairs: level.stairs.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
  if (kind === "landing") return { ...level, landings: level.landings.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
  if (kind === "callout") return { ...level, callouts: level.callouts.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
  if (kind === "note") {
    return {
      ...level,
      notes: level.notes.map((item) => {
        if (item.id !== id) return item;
        const dx = point.x - item.x;
        const dy = point.y - item.y;
        return { ...item, x: point.x, y: point.y, tipX: item.tipX + dx, tipY: item.tipY + dy };
      }),
    };
  }
  return { ...level, photos: level.photos.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)) };
}

function toolHint(tool: DrawTool): string {
  switch (tool) {
    case "select":
      return "Select and drag.";
    case "pan":
      return "Drag to pan.";
    case "wall":
      return "Drag one wall to length, or tap two points.";
    case "floor":
      return "Drag a flooring rectangle, or tap a polygon.";
    case "stair":
      return "Drag a stair run to length.";
    case "landing":
      return "Drag a landing, or tap to place one.";
    case "window":
      return "Tap a wall to place a window.";
    case "door":
      return "Tap a wall to place a door.";
    case "cased":
      return "Tap a wall to place a cased opening.";
    case "room":
      return "Drag a rectangle for an open area.";
    case "dimension":
      return "Tap two points for a dimension.";
    case "beam":
      return "Drag a beam to length, or tap two points.";
    case "note":
      return "Tap the plan to pin a note.";
    case "photo":
      return "Tap the plan to pin a photo.";
    case "highlight":
      return "Drag a highlight strip or box.";
    case "pen":
      return "Drag to draw with the pen.";
    case "zone":
      return "Drag a deck, porch, or slab.";
    default:
      return "Tap the plan to place it.";
  }
}

export function exportSvgPng(svg: SVGSVGElement | null, filename: string) {
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const box = svg.viewBox.baseVal;
  const width = 1600;
  const height = Math.max(480, Math.round((width * box.height) / Math.max(1, box.width)));
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  const xml = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = PAPER;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((png) => {
      if (!png) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(png);
      link.download = filename;
      link.click();
      URL.revokeObjectURL(link.href);
    }, "image/png");
    URL.revokeObjectURL(url);
  };
  image.src = url;
}
