"use client";

import type { ReactNode } from "react";
import {
  IconBeam,
  IconCabinet,
  IconDim,
  IconDoor,
  IconElectrical,
  IconFloor,
  IconSheets,
  IconMarkup,
  IconPan,
  IconPlumbing,
  IconRedo,
  IconRoom,
  IconSelect,
  IconStair,
  IconUndo,
  IconWallThick,
  IconWindow,
} from "@/components/icons";
import { StatusPicks } from "@/components/inspector";
import { WallKindSelect, WallMakeupEditor } from "@/components/wall-makeup";
import { MarkupTray } from "@/components/markup-tray";
import type { MarkupColor } from "@/lib/types";
import { beamSize, type DrawTool } from "@/components/plan-canvas";
import { formatInches } from "@/lib/format";
import type { Selection } from "@/lib/selection";
import {
  BEAM_LABELS,
  BEAM_STYLES,
  DOOR_DEFAULT_WIDTH,
  DOOR_LABELS,
  DOOR_STYLES,
  FLOOR_LABELS,
  FLOOR_MATERIALS,
  RAIL_SIDES,
  SYMBOL_CATALOG,
  ZONE_KINDS,
  type BeamStyle,
  type DoorStyle,
  type FloorMaterial,
  type Level,
  type RailSide,
  type Status,
  type SymbolKind,
  type WallAssemblies,
  type WallKind,
  type ZoneKind,
} from "@/lib/types";

export type PhoneGroup =
  | "select"
  | "walls"
  | "structure"
  | "stairs"
  | "flooring"
  | "openings"
  | "cabinets"
  | "plumbing"
  | "electrical"
  | "dimensions"
  | "markup";

export type PhonePanel = "tool" | "item" | "menu";

const GROUPS: { id: PhoneGroup; label: string; icon: ReactNode }[] = [
  { id: "select", label: "Select", icon: <IconSelect /> },
  { id: "walls", label: "Walls", icon: <IconWallThick /> },
  { id: "structure", label: "Structure", icon: <IconBeam /> },
  { id: "stairs", label: "Stairs", icon: <IconStair /> },
  { id: "flooring", label: "Flooring", icon: <IconFloor /> },
  { id: "openings", label: "Doors and windows", icon: <IconDoor /> },
  { id: "cabinets", label: "Cabinets", icon: <IconCabinet /> },
  { id: "plumbing", label: "Plumbing", icon: <IconPlumbing /> },
  { id: "electrical", label: "Electrical", icon: <IconElectrical /> },
  { id: "dimensions", label: "Dimensions", icon: <IconDim /> },
  { id: "markup", label: "Markup", icon: <IconMarkup /> },
];

const POST_SIZES = ["4x4", "4x6", "6x6", "6x6 PT", "8x8"];
const OPENING_WIDTHS = [30, 32, 36, 48, 60, 72, 96];

export function groupOf(tool: DrawTool): PhoneGroup {
  if (tool === "select" || tool === "pan" || tool === "room") return "select";
  if (tool === "wall") return "walls";
  if (tool === "stair" || tool === "landing") return "stairs";
  if (tool === "floor") return "flooring";
  if (tool === "window" || tool === "door" || tool === "cased") return "openings";
  if (tool === "cabinet") return "cabinets";
  if (tool === "plumbing") return "plumbing";
  if (tool === "electrical") return "electrical";
  if (tool === "dimension") return "dimensions";
  if (tool === "note" || tool === "photo" || tool === "callout" || tool === "highlight" || tool === "pen") return "markup";
  return "structure";
}

export function groupLabel(group: PhoneGroup): string {
  if (group === "openings") return "Doors & windows";
  if (group === "markup") return "Markup";
  return GROUPS.find((item) => item.id === group)?.label ?? "Tools";
}

export function itemLabel(selection: Selection, level: Level): string {
  if (!selection) return "Item";
  if (selection.type === "note") {
    const note = level.notes.find((item) => item.id === selection.id);
    return note ? `Note N${note.n}` : "Note";
  }
  if (selection.type === "photo") {
    const photo = level.photos.find((item) => item.id === selection.id);
    return photo ? `Picture P${photo.n}` : "Picture";
  }
  const names: Record<Exclude<Selection, null>["type"], string> = {
    wall: "Wall",
    opening: "Opening",
    symbol: "Symbol",
    "manual-room": "Room",
    face: "Room",
    beam: "Beam",
    post: "Post",
    span: "Joists",
    stair: "Stair",
    landing: "Landing",
    zone: "Zone",
    floor: "Flooring",
    callout: "Callout",
    dimension: "Dimension",
    note: "Note",
    photo: "Picture",
    markup: "Markup",
  };
  return names[selection.type];
}

export function PhoneStrip({
  tool,
  panel,
  trayOpen,
  canUndo,
  canRedo,
  onGroup,
  onUndo,
  onRedo,
  onMenu,
  menuOpen,
}: {
  tool: DrawTool;
  panel: PhonePanel;
  trayOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onGroup: (group: PhoneGroup) => void;
  onUndo: () => void;
  onRedo: () => void;
  onMenu: () => void;
  menuOpen: boolean;
}) {
  const active = groupOf(tool);
  const menuOn = menuOpen;
  return (
    <div className="phone-only phone-strip" role="toolbar" aria-label="Tools">
      <div className="phone-scroll">
        <button
          type="button"
          className={menuOn ? "phone-icon on" : "phone-icon"}
          aria-pressed={menuOn}
          aria-label="Menu and layers"
          title="Menu and layers"
          onClick={onMenu}
        >
          <IconSheets />
        </button>
        {GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className={active === group.id && panel !== "menu" ? "phone-icon on" : "phone-icon"}
            aria-pressed={active === group.id && panel !== "menu"}
            aria-label={group.label}
            title={group.label}
            onClick={() => onGroup(group.id)}
          >
            {group.icon}
          </button>
        ))}
      </div>
      <span className="phone-rule" aria-hidden="true" />
      <button type="button" className={canUndo ? "phone-icon" : "phone-icon idle"} aria-label="Undo" title={canUndo ? "Undo" : "Nothing to undo yet"} onClick={onUndo}>
        <IconUndo />
      </button>
      <button type="button" className={canRedo ? "phone-icon" : "phone-icon idle"} aria-label="Redo" title={canRedo ? "Redo" : "Nothing to redo yet"} onClick={onRedo}>
        <IconRedo />
      </button>
    </div>
  );
}

export function PhoneDock({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="phone-only phone-dock">
      <button type="button" className="tray-handle" aria-expanded={open} onClick={onToggle}>
        <span className="tray-grip" aria-hidden="true" />
        <span className="tray-title">{title}</span>
        <svg className={open ? "tray-chev open" : "tray-chev"} viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 6.5 8 11l5-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className={open ? "phone-open" : "phone-closed"}>{children}</div>
    </div>
  );
}

export function PhoneToolPanel({
  tool,
  setTool,
  wallKind,
  setWallKind,
  wallAssemblies,
  onWallAssemblies,
  finishWall,
  beamStyle,
  setBeamStyle,
  beamSizeText,
  setBeamSizeText,
  postSize,
  setPostSize,
  postFooting,
  setPostFooting,
  zoneKind,
  setZoneKind,
  doorStyle,
  setDoorStyle,
  openingWidth,
  setOpeningWidth,
  symbolKind,
  setSymbolKind,
  spanCallout,
  setSpanCallout,
  stairWidth,
  setStairWidth,
  stairTreads,
  setStairTreads,
  stairDirection,
  setStairDirection,
  stairRails,
  setStairRails,
  stairRise,
  setStairRise,
  stairRun,
  setStairRun,
  floorMaterial,
  setFloorMaterial,
  floorGrain,
  setFloorGrain,
  placeStatus,
  setPlaceStatus,
  orthoOn,
  toggleOrtho,
  level,
  onFocusPin,
  markupColor,
  setMarkupColor,
  highlightShape,
  setHighlightShape,
  penWidth,
  setPenWidth,
  markupNote,
  setMarkupNote,
}: {
  tool: DrawTool;
  setTool: (tool: DrawTool) => void;
  wallKind: WallKind;
  setWallKind: (kind: WallKind) => void;
  wallAssemblies: WallAssemblies;
  onWallAssemblies: (next: WallAssemblies) => void;
  finishWall: () => void;
  beamStyle: BeamStyle;
  setBeamStyle: (style: BeamStyle) => void;
  beamSizeText: string | null;
  setBeamSizeText: (value: string | null) => void;
  postSize: string;
  setPostSize: (value: string) => void;
  postFooting: boolean;
  setPostFooting: (value: boolean) => void;
  zoneKind: ZoneKind;
  setZoneKind: (kind: ZoneKind) => void;
  doorStyle: DoorStyle;
  setDoorStyle: (style: DoorStyle) => void;
  openingWidth: number | null;
  setOpeningWidth: (value: number | null) => void;
  symbolKind: SymbolKind;
  setSymbolKind: (kind: SymbolKind) => void;
  spanCallout: string;
  setSpanCallout: (value: string) => void;
  stairWidth: number;
  setStairWidth: (value: number) => void;
  stairTreads: number;
  setStairTreads: (value: number) => void;
  stairDirection: "up" | "down";
  setStairDirection: (value: "up" | "down") => void;
  stairRails: RailSide;
  setStairRails: (value: RailSide) => void;
  stairRise: string;
  setStairRise: (value: string) => void;
  stairRun: string;
  setStairRun: (value: string) => void;
  floorMaterial: FloorMaterial;
  setFloorMaterial: (value: FloorMaterial) => void;
  floorGrain: number;
  setFloorGrain: (value: number) => void;
  placeStatus: Status;
  setPlaceStatus: (status: Status) => void;
  orthoOn: boolean;
  toggleOrtho: () => void;
  level: Level;
  onFocusPin: (selection: Selection, x: number, y: number) => void;
  markupColor: MarkupColor;
  setMarkupColor: (color: MarkupColor) => void;
  highlightShape: "freehand" | "box";
  setHighlightShape: (shape: "freehand" | "box") => void;
  penWidth: number;
  setPenWidth: (width: number) => void;
  markupNote: string;
  setMarkupNote: (note: string) => void;
}) {
  const group = groupOf(tool);
  const symbols = SYMBOL_CATALOG.filter((item) => item.group === (group === "cabinets" ? "cabinet" : group));
  const showStatus = group !== "select" && group !== "markup" && group !== "dimensions";
  const defaultOpening = tool === "door" ? DOOR_DEFAULT_WIDTH[doorStyle] : 36;

  return (
    <div className="phone-tools">
      {group === "select" ? (
        <div className="chip-row">
          <button type="button" className={tool === "select" ? "chip on" : "chip"} onClick={() => setTool("select")}><IconSelect /> Select</button>
          <button type="button" className={tool === "pan" ? "chip on" : "chip"} onClick={() => setTool("pan")}><IconPan /> Pan</button>
          <button type="button" className={tool === "room" ? "chip on" : "chip"} onClick={() => setTool("room")}><IconRoom /> Room</button>
        </div>
      ) : null}

      {group === "walls" ? (
        <>
          <div className="chip-row wall-tool-row">
            <WallKindSelect value={wallKind} assemblies={wallAssemblies} onChange={setWallKind} />
          </div>
          <WallMakeupEditor kind={wallKind} assemblies={wallAssemblies} onChange={onWallAssemblies} />
        </>
      ) : null}

      {group === "structure" ? (
        <>
          <div className="chip-row">
            <button type="button" className={tool === "beam" ? "chip on" : "chip"} onClick={() => setTool("beam")}>Beam</button>
            <button type="button" className={tool === "post" ? "chip on" : "chip"} onClick={() => setTool("post")}>Post</button>
            <button type="button" className={tool === "span" ? "chip on" : "chip"} onClick={() => setTool("span")}>Joists</button>
            <button type="button" className={tool === "zone" ? "chip on" : "chip"} onClick={() => setTool("zone")}>Zone</button>
          </div>
          {tool === "beam" ? (
            <>
              <div className="chip-row">
                {BEAM_STYLES.map((style) => (
                  <button key={style} type="button" className={beamStyle === style ? "chip on" : "chip"} onClick={() => { setBeamStyle(style); setBeamSizeText(null); }}>
                    {BEAM_LABELS[style]}
                  </button>
                ))}
              </div>
              <label className="tray-field">
                Size
                <input
                  aria-label="Beam size"
                  value={beamSizeText ?? beamSize(beamStyle)}
                  onChange={(event) => setBeamSizeText(event.target.value)}
                  onBlur={(event) => { if (!event.target.value.trim()) setBeamSizeText(null); }}
                />
              </label>
            </>
          ) : null}
          {tool === "post" ? (
            <>
              <div className="chip-row">
                {POST_SIZES.map((size) => (
                  <button key={size} type="button" className={postSize === size ? "chip on" : "chip"} onClick={() => setPostSize(size)}>{size}</button>
                ))}
              </div>
              <label className="check-line">
                <input type="checkbox" checked={postFooting} onChange={(event) => setPostFooting(event.target.checked)} />
                Footing circle
              </label>
            </>
          ) : null}
          {tool === "span" ? (
            <label className="tray-field">
              Callout
              <input aria-label="Joist callout" value={spanCallout} onChange={(event) => setSpanCallout(event.target.value)} />
            </label>
          ) : null}
          {tool === "zone" ? (
            <div className="chip-row">
              {ZONE_KINDS.map((kind) => (
                <button key={kind} type="button" className={zoneKind === kind ? "chip on" : "chip"} onClick={() => setZoneKind(kind)}>{kind}</button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {group === "stairs" ? (
        <>
          <div className="chip-row">
            <button type="button" className={tool === "stair" ? "chip on" : "chip"} onClick={() => setTool("stair")}>Stair run</button>
            <button type="button" className={tool === "landing" ? "chip on" : "chip"} onClick={() => setTool("landing")}>Landing</button>
            <button type="button" className={stairDirection === "up" ? "chip on" : "chip"} onClick={() => setStairDirection("up")}>UP</button>
            <button type="button" className={stairDirection === "down" ? "chip on" : "chip"} onClick={() => setStairDirection("down")}>DOWN</button>
          </div>
          <div className="chip-row">
            {RAIL_SIDES.map((side) => (
              <button key={side} type="button" className={stairRails === side ? "chip on" : "chip"} onClick={() => setStairRails(side)}>Rails {side}</button>
            ))}
          </div>
          <label className="tray-field">Width<input aria-label="Stair width" type="number" min={24} max={72} value={stairWidth} onChange={(event) => setStairWidth(Math.min(72, Math.max(24, Number(event.target.value) || 36)))} /></label>
          <label className="tray-field">Treads<input aria-label="Tread count" type="number" min={2} max={30} value={stairTreads} onChange={(event) => setStairTreads(Math.min(30, Math.max(2, Number(event.target.value) || 6)))} /></label>
          <label className="tray-field">Rise<input aria-label="Rise note" value={stairRise} onChange={(event) => setStairRise(event.target.value)} /></label>
          <label className="tray-field">Run<input aria-label="Run note" value={stairRun} onChange={(event) => setStairRun(event.target.value)} /></label>
          <p className="phone-hint">Drag a stair run to length. Tap places the default run. Landing snaps to a stair end.</p>
        </>
      ) : null}

      {group === "flooring" ? (
        <>
          <div className="chip-row">
            {FLOOR_MATERIALS.map((material) => (
              <button key={material} type="button" className={floorMaterial === material ? "chip on" : "chip"} onClick={() => setFloorMaterial(material)}>{FLOOR_LABELS[material]}</button>
            ))}
            <button type="button" className="chip" onClick={() => setFloorGrain((floorGrain + 90) % 360)}>Turn grain</button>
          </div>
          <p className="phone-hint">Drag a rectangle, or tap corners and close on the first corner.</p>
        </>
      ) : null}

      {group === "openings" ? (
        <>
          <div className="chip-row">
            <button type="button" className={tool === "window" ? "chip on" : "chip"} onClick={() => { setTool("window"); setOpeningWidth(null); }}><IconWindow /> Window</button>
            <button type="button" className={tool === "door" ? "chip on" : "chip"} onClick={() => { setTool("door"); setOpeningWidth(null); }}><IconDoor /> Door</button>
            <button type="button" className={tool === "cased" ? "chip on" : "chip"} onClick={() => { setTool("cased"); setOpeningWidth(null); }}>Cased</button>
          </div>
          {tool === "door" ? (
            <div className="chip-row">
              {DOOR_STYLES.map((style) => (
                <button key={style} type="button" className={doorStyle === style ? "chip on" : "chip"} onClick={() => { setDoorStyle(style); setOpeningWidth(null); }}>
                  {DOOR_LABELS[style]}
                </button>
              ))}
            </div>
          ) : null}
          <span className="field-label">Width</span>
          <div className="chip-row">
            {OPENING_WIDTHS.map((width) => (
              <button
                key={width}
                type="button"
                className={(openingWidth ?? defaultOpening) === width ? "chip on" : "chip"}
                onClick={() => setOpeningWidth(width === defaultOpening ? null : width)}
              >
                {formatInches(width)}
              </button>
            ))}
          </div>
          {tool === "door" ? <p className="phone-hint">Tap the swing side of the wall.</p> : null}
        </>
      ) : null}

      {symbols.length > 0 ? (
        <div className="chip-row">
          {symbols.map((item) => (
            <button key={item.kind} type="button" className={symbolKind === item.kind ? "chip on" : "chip"} onClick={() => setSymbolKind(item.kind)}>
              {item.short}
            </button>
          ))}
        </div>
      ) : null}

      {group === "dimensions" ? <p className="phone-hint">Tap two points. The line offsets to the left of the way you draw.</p> : null}
      {group === "markup" ? (
        <>
          <MarkupTray
            tool={tool}
            setTool={setTool}
            color={markupColor}
            setColor={setMarkupColor}
            shape={highlightShape}
            setShape={setHighlightShape}
            penWidth={penWidth}
            setPenWidth={setPenWidth}
            note={markupNote}
            setNote={setMarkupNote}
          />
          <p className="phone-hint">{tool === "photo" ? "Tap the plan to drop a photo pin. The camera opens so you can snap the jobsite." : tool === "note" ? "Tap the plan to drop the next numbered note." : tool === "callout" ? "Tap the plan to place a callout." : "Drag on the plan to mark it up."}</p>
          <PinList empty="No notes or pictures on this sheet." items={[
            ...level.notes.map((note) => ({ id: note.id, label: `N${note.n} ${note.title || "Note"}`, x: note.x, y: note.y, selection: { type: "note" as const, id: note.id } })),
            ...level.photos.map((photo) => ({ id: photo.id, label: `P${photo.n} ${photo.caption || "Photo"}`, x: photo.x, y: photo.y, selection: { type: "photo" as const, id: photo.id } })),
          ]} onFocusPin={onFocusPin} />
        </>
      ) : null}

      {showStatus ? <StatusPicks value={placeStatus} onChange={setPlaceStatus} /> : null}
      {group === "select" || group === "walls" || group === "structure" || group === "stairs" || group === "flooring" || group === "dimensions" ? (
        <div className="chip-row">
          {group === "walls" ? <button type="button" className="chip" onClick={finishWall}>Finish wall</button> : null}
          <button type="button" className={orthoOn ? "chip on" : "chip"} onClick={toggleOrtho}>Ortho {orthoOn ? "on" : "off"}</button>
        </div>
      ) : null}
    </div>
  );
}

function PinList({
  empty,
  items,
  onFocusPin,
}: {
  empty: string;
  items: { id: string; label: string; x: number; y: number; selection: Selection }[];
  onFocusPin: (selection: Selection, x: number, y: number) => void;
}) {
  if (items.length === 0) return <p className="phone-hint">{empty}</p>;
  return (
    <ul className="pin-jump">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onFocusPin(item.selection, item.x, item.y)}>{item.label}</button>
        </li>
      ))}
    </ul>
  );
}
