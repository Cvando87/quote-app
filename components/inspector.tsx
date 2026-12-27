"use client";

import { useEffect, useState } from "react";
import { findFaces, labelForFace, roomSpaces, wallLength } from "@/lib/geometry";
import { formatInches, formatSixteenths, parseLengthToInches } from "@/lib/format";
import { resizeWall } from "@/lib/resize";
import type { Selection } from "@/lib/selection";
import { MeasureFields } from "@/components/measure-fields";
import {
  DOOR_LABELS,
  DOOR_STYLES,
  FIELD_STATUSES,
  statusTone,
  WALL_KINDS,
  WALL_LABELS,
  symbolMeta,
  uid,
  type DoorStyle,
  type Level,
  type Status,
  type WallAssemblies,
  type WallKind,
  wallThickness,
} from "@/lib/types";
import { StructureInspector } from "@/components/structure-inspector";
import { WallMakeupEditor } from "@/components/wall-makeup";

export function StatusPicks({ value, onChange }: { value: Status; onChange: (status: Status) => void }) {
  const tones = [
    ...FIELD_STATUSES.map((id) => statusTone(id)),
    ...(value === "relocate" ? [statusTone("relocate")] : []),
  ];
  return (
    <div className="status-picks" role="group" aria-label="Status">
      {tones.map((tone) => (
        <button
          key={tone.id}
          type="button"
          className={value === tone.id ? "on" : ""}
          aria-pressed={value === tone.id}
          onClick={() => onChange(tone.id)}
        >
          <i style={{ background: tone.ink }} />
          {tone.label}
        </button>
      ))}
    </div>
  );
}

export function Inspector({
  level,
  selection,
  onCommit,
  onLive,
  onBlurEdit,
  onDelete,
  projectId,
  onAddToScope,
  wallAssemblies,
  onWallAssemblies,
  wallKind,
  showWallMakeup = false,
}: {
  level: Level;
  selection: Selection;
  onCommit: (mutator: (level: Level) => void) => void;
  onLive: (mutator: (level: Level) => void) => void;
  onBlurEdit: () => void;
  onDelete: () => void;
  projectId: string;
  onAddToScope: (input: { description: string; notes: string; category: string }) => void;
  wallAssemblies: WallAssemblies;
  onWallAssemblies: (next: WallAssemblies) => void;
  wallKind?: WallKind;
  showWallMakeup?: boolean;
}) {
  const structural = StructureInspector({
    level,
    selection,
    projectId,
    onCommit,
    onLive,
    onBlurEdit,
    onDelete,
    onAddToScope,
  });
  if (structural) return structural;

  if (!selection) {
    if (showWallMakeup && wallKind) {
      return (
        <div className="inspector">
          <h2>{WALL_LABELS[wallKind]}</h2>
          <p className="panel-copy">{formatSixteenths(wallThickness(wallKind, wallAssemblies))} thick</p>
          <WallMakeupEditor kind={wallKind} assemblies={wallAssemblies} onChange={onWallAssemblies} />
        </div>
      );
    }
    return (
      <div className="panel-copy">
        <h2>Nothing selected</h2>
        <p>Tap a wall, door, cabinet, or room. Or pick a tool and draw on the sheet.</p>
      </div>
    );
  }

  if (selection.type === "wall") {
    const wall = level.walls.find((item) => item.id === selection.id);
    if (!wall) return <p className="panel-copy">That wall is gone.</p>;
    return (
      <div className="inspector">
        <h2>{WALL_LABELS[wall.kind]}</h2>
        <p className="measure">{formatInches(wallLength(wall))}</p>
        <p className="panel-copy">{formatSixteenths(wallThickness(wall.kind, wallAssemblies))} thick</p>
        <MeasureFields
          length={wallLength(wall)}
          onLength={(inches, anchor) =>
            onLive((draft) => {
              resizeWall(draft, wall.id, inches, anchor);
            })
          }
          onBlur={onBlurEdit}
        />
        <label>
          Wall
          <select
            value={wall.kind}
            onChange={(event) =>
              onCommit((draft) => {
                const target = draft.walls.find((item) => item.id === wall.id);
                if (target && WALL_KINDS.includes(event.target.value as WallKind)) target.kind = event.target.value as WallKind;
              })
            }
          >
            {WALL_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {WALL_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
        <WallMakeupEditor kind={wall.kind} assemblies={wallAssemblies} onChange={onWallAssemblies} />
        <span className="field-label">Status</span>
        <StatusPicks
          value={wall.status}
          onChange={(status) =>
            onCommit((draft) => {
              const target = draft.walls.find((item) => item.id === wall.id);
              if (target) target.status = status;
            })
          }
        />
        <NoteField
          value={wall.note}
          onLive={(note) =>
            onLive((draft) => {
              const target = draft.walls.find((item) => item.id === wall.id);
              if (target) target.note = note;
            })
          }
          onBlur={onBlurEdit}
        />
        <button type="button" className="btn danger" onClick={onDelete}>
          Delete wall
        </button>
      </div>
    );
  }

  if (selection.type === "opening") {
    const opening = level.openings.find((item) => item.id === selection.id);
    if (!opening) return <p className="panel-copy">That opening is gone.</p>;
    return (
      <div className="inspector">
        <h2>{opening.kind === "window" ? "Window" : opening.kind === "cased" ? "Cased opening" : DOOR_LABELS[opening.doorStyle ?? "interior"]}</h2>
        <label>
          Width
          <LengthField
            inches={opening.widthIn}
            onCommit={(inches) =>
              onCommit((draft) => {
                const target = draft.openings.find((item) => item.id === opening.id);
                if (target) target.widthIn = Math.min(480, Math.max(6, inches));
              })
            }
          />
        </label>
        {opening.kind === "door" ? (
          <label>
            Door
            <select
              value={opening.doorStyle ?? "interior"}
              onChange={(event) =>
                onCommit((draft) => {
                  const target = draft.openings.find((item) => item.id === opening.id);
                  if (target) target.doorStyle = event.target.value as DoorStyle;
                })
              }
            >
              {DOOR_STYLES.map((style) => (
                <option key={style} value={style}>
                  {DOOR_LABELS[style]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {opening.kind === "door" && (opening.doorStyle === "interior" || opening.doorStyle === "exterior" || opening.doorStyle === "pocket") ? (
          <div className="pair">
            <button
              type="button"
              className="btn"
              onClick={() =>
                onCommit((draft) => {
                  const target = draft.openings.find((item) => item.id === opening.id);
                  if (target) target.swing = target.swing === 1 ? -1 : 1;
                })
              }
            >
              Flip swing
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                onCommit((draft) => {
                  const target = draft.openings.find((item) => item.id === opening.id);
                  if (target) target.hinge = target.hinge === "start" ? "end" : "start";
                })
              }
            >
              Flip hinge
            </button>
          </div>
        ) : null}
        {opening.kind === "cased" || opening.kind === "door" ? (
          <label>
            Header
            <input
              value={opening.header}
              onChange={(event) =>
                onLive((draft) => {
                  const target = draft.openings.find((item) => item.id === opening.id);
                  if (target) target.header = event.target.value;
                })
              }
              onBlur={onBlurEdit}
            />
          </label>
        ) : null}
        <span className="field-label">Status</span>
        <StatusPicks
          value={opening.status}
          onChange={(status) =>
            onCommit((draft) => {
              const target = draft.openings.find((item) => item.id === opening.id);
              if (target) target.status = status;
            })
          }
        />
        <NoteField
          value={opening.note}
          onLive={(note) =>
            onLive((draft) => {
              const target = draft.openings.find((item) => item.id === opening.id);
              if (target) target.note = note;
            })
          }
          onBlur={onBlurEdit}
        />
        <button type="button" className="btn danger" onClick={onDelete}>
          Delete opening
        </button>
      </div>
    );
  }

  if (selection.type === "symbol") {
    const symbol = level.symbols.find((item) => item.id === selection.id);
    if (!symbol) return <p className="panel-copy">That symbol is gone.</p>;
    const meta = symbolMeta(symbol.kind);
    return (
      <div className="inspector">
        <h2>{meta.label}</h2>
        {meta.widthIn !== null ? (
          <label>
            Width
            <LengthField
              inches={symbol.widthIn ?? meta.widthIn}
              onCommit={(inches) =>
                onCommit((draft) => {
                  const target = draft.symbols.find((item) => item.id === symbol.id);
                  if (target) target.widthIn = Math.min(240, Math.max(6, inches));
                })
              }
            />
          </label>
        ) : null}
        {meta.depthIn !== null ? (
          <label>
            Depth
            <LengthField
              inches={symbol.depthIn ?? meta.depthIn}
              onCommit={(inches) =>
                onCommit((draft) => {
                  const target = draft.symbols.find((item) => item.id === symbol.id);
                  if (target) target.depthIn = Math.min(96, Math.max(6, inches));
                })
              }
            />
          </label>
        ) : null}
        <div className="pair">
          {symbol.wallId ? (
            <button
              type="button"
              className="btn"
              onClick={() =>
                onCommit((draft) => {
                  const target = draft.symbols.find((item) => item.id === symbol.id);
                  if (target) target.side = target.side === 1 ? -1 : 1;
                })
              }
            >
              Other side
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() =>
                onCommit((draft) => {
                  const target = draft.symbols.find((item) => item.id === symbol.id);
                  if (target) target.rotation = ((target.rotation || 0) + 90) % 360;
                })
              }
            >
              Rotate
            </button>
          )}
        </div>
        <span className="field-label">Status</span>
        <StatusPicks
          value={symbol.status}
          onChange={(status) =>
            onCommit((draft) => {
              const target = draft.symbols.find((item) => item.id === symbol.id);
              if (target) target.status = status;
            })
          }
        />
        <NoteField
          value={symbol.note}
          onLive={(note) =>
            onLive((draft) => {
              const target = draft.symbols.find((item) => item.id === symbol.id);
              if (target) target.note = note;
            })
          }
          onBlur={onBlurEdit}
        />
        <button type="button" className="btn danger" onClick={onDelete}>
          Delete symbol
        </button>
      </div>
    );
  }

  if (selection.type === "manual-room") {
    const room = level.rooms.find((item) => item.id === selection.id);
    if (!room) return <p className="panel-copy">That room is gone.</p>;
    const space = roomSpaces(level, { includeOverlappingManual: true }).find((item) => item.id === `manual:${room.id}`);
    return (
      <div className="inspector">
        <h2>Room rectangle</h2>
        {space ? <p className="measure">{Math.round(space.areaSf)} SF</p> : null}
        <label>
          Name
          <input
            value={room.name}
            onFocus={() => onLive((draft) => draft)}
            onChange={(event) =>
              onLive((draft) => {
                const target = draft.rooms.find((item) => item.id === room.id);
                if (target) target.name = event.target.value;
              })
            }
            onBlur={onBlurEdit}
          />
        </label>
        <button type="button" className="btn danger" onClick={onDelete}>
          Delete room
        </button>
      </div>
    );
  }

  if (selection.type !== "face") return <p className="panel-copy">Select something on the sheet.</p>;
  const faces = findFaces(level.walls);
  const face = faces.find((item) => item.points.length > 2 && pointInside(selection, item.points));
  if (!face) return <p className="panel-copy">Tap inside a closed room to name it.</p>;
  const label = labelForFace(level, face);
  const name = label?.name ?? "Room";
  return (
    <div className="inspector">
      <h2>{name === "Room" ? "Closed room" : name}</h2>
      <p className="measure">{Math.round(face.areaSf)} SF</p>
      <label>
        Name
        <input
          value={name}
          onChange={(event) =>
            onLive((draft) => {
              const existing = labelForFace(draft, face);
              const nextName = event.target.value;
              if (existing) {
                existing.name = nextName;
                existing.x = face.centroid.x;
                existing.y = face.centroid.y;
                return;
              }
              draft.labels.push({ id: uid("lab"), name: nextName, x: face.centroid.x, y: face.centroid.y });
            })
          }
          onBlur={onBlurEdit}
        />
      </label>
      <p className="panel-copy">Area is measured from the walls. A wall marked remove is left out.</p>
    </div>
  );
}

function pointInside(point: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let index = 0, previous = poly.length - 1; index < poly.length; previous = index, index += 1) {
    const a = poly[index];
    const b = poly[previous];
    if (a.y > point.y !== b.y > point.y) {
      const x = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-9) + a.x;
      if (point.x < x) inside = !inside;
    }
  }
  return inside;
}

function LengthField({ inches, onCommit }: { inches: number; onCommit: (inches: number) => void }) {
  const [text, setText] = useState(formatInches(inches));
  useEffect(() => setText(formatInches(inches)), [inches]);
  return (
    <input
      value={text}
      inputMode="decimal"
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        const parsed = parseLengthToInches(text);
        if (parsed === null || parsed <= 0) {
          setText(formatInches(inches));
          return;
        }
        onCommit(parsed);
      }}
    />
  );
}

function NoteField({ value, onLive, onBlur }: { value: string; onLive: (note: string) => void; onBlur: () => void }) {
  return (
    <label>
      Note
      <textarea value={value} rows={3} onChange={(event) => onLive(event.target.value)} onBlur={onBlur} />
    </label>
  );
}
