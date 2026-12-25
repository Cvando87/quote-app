"use client";

import { useEffect, useRef, useState } from "react";
import { formatInches, parseLengthToInches, rectangleSize } from "@/lib/format";
import { wallLength } from "@/lib/geometry";
import { resizeBeam, resizeRectangle, resizeStair } from "@/lib/resize";
import type { Selection } from "@/lib/selection";
import { MeasureFields } from "@/components/measure-fields";
import { StatusPicks } from "@/components/inspector";
import {
  BEAM_LABELS,
  BEAM_STYLES,
  CATEGORIES,
  MARKUP_COLORS,
  MARKUP_SWATCH,
  FLOOR_LABELS,
  FLOOR_MATERIALS,
  RAIL_SIDES,
  ZONE_KINDS,
  type BeamStyle,
  type FloorMaterial,
  type RailSide,
  type Status,
  type Category,
  type Level,
  type ZoneKind,
} from "@/lib/types";
import { signedArea } from "@/lib/geometry";
import { formatQuantity } from "@/lib/format";

export function StructureInspector({
  level,
  selection,
  projectId,
  onCommit,
  onLive,
  onBlurEdit,
  onDelete,
  onAddToScope,
}: {
  level: Level;
  selection: Selection;
  projectId: string;
  onCommit: (mutator: (level: Level) => void) => void;
  onLive: (mutator: (level: Level) => void) => void;
  onBlurEdit: () => void;
  onDelete: () => void;
  onAddToScope: (input: { description: string; notes: string; category: string }) => void;
}) {
  if (!selection || selection.type === "wall" || selection.type === "opening" || selection.type === "symbol" || selection.type === "manual-room" || selection.type === "face") {
    return null;
  }
  if (selection.type === "markup") {
    const mark = (level.markups ?? []).find((item) => item.id === selection.id);
    if (!mark) return <p className="panel-copy">That markup is gone.</p>;
    return (
      <div className="inspector">
        <h2>{mark.kind === "highlight" ? "Highlight" : "Pen"}</h2>
        <div className="chip-row" role="group" aria-label="Markup color">
          {MARKUP_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={mark.color === color ? "chip on" : "chip"}
              onClick={() => onCommit((draft) => { const target = (draft.markups ?? []).find((item) => item.id === mark.id); if (target) target.color = color; })}
            >
              {MARKUP_SWATCH[color].label}
            </button>
          ))}
        </div>
        <Area label="Note" value={mark.note} onLive={(note) => onLive((draft) => { const target = (draft.markups ?? []).find((item) => item.id === mark.id); if (target) target.note = note; })} onBlur={onBlurEdit} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete markup</button>
      </div>
    );
  }
  if (selection.type === "beam") {
    const beam = level.beams.find((item) => item.id === selection.id);
    if (!beam) return <p className="panel-copy">That beam is gone.</p>;
    return (
      <div className="inspector">
        <h2>{BEAM_LABELS[beam.style]}</h2>
        <p className="measure">{formatInches(wallLength(beam))}</p>
        <MeasureFields
          length={wallLength(beam)}
          onLength={(inches, anchor) => onLive((draft) => { resizeBeam(draft, beam.id, inches, anchor); })}
          onBlur={onBlurEdit}
        />
        <label>
          Style
          <select
            value={beam.style}
            onChange={(event) =>
              onCommit((draft) => {
                const target = draft.beams.find((item) => item.id === beam.id);
                if (target) target.style = event.target.value as BeamStyle;
              })
            }
          >
            {BEAM_STYLES.map((style) => (
              <option key={style} value={style}>{BEAM_LABELS[style]}</option>
            ))}
          </select>
        </label>
        <TextField label="Size" value={beam.size} onLive={(size) => onLive((draft) => { const target = draft.beams.find((item) => item.id === beam.id); if (target) target.size = size; })} onBlur={onBlurEdit} />
        <StatusRow value={beam.status} onChange={(status) => onCommit((draft) => { const target = draft.beams.find((item) => item.id === beam.id); if (target) target.status = status; })} />
        <Area label="Note" value={beam.note} onLive={(note) => onLive((draft) => { const target = draft.beams.find((item) => item.id === beam.id); if (target) target.note = note; })} onBlur={onBlurEdit} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete beam</button>
      </div>
    );
  }
  if (selection.type === "post") {
    const post = level.posts.find((item) => item.id === selection.id);
    if (!post) return <p className="panel-copy">That post is gone.</p>;
    return (
      <div className="inspector">
        <h2>Post</h2>
        <TextField label="Size" value={post.size} onLive={(size) => onLive((draft) => { const target = draft.posts.find((item) => item.id === post.id); if (target) target.size = size; })} onBlur={onBlurEdit} />
        <label className="check-line">
          <input type="checkbox" checked={post.footing} onChange={(event) => onCommit((draft) => { const target = draft.posts.find((item) => item.id === post.id); if (target) target.footing = event.target.checked; })} />
          Footing circle
        </label>
        <StatusRow value={post.status} onChange={(status) => onCommit((draft) => { const target = draft.posts.find((item) => item.id === post.id); if (target) target.status = status; })} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete post</button>
      </div>
    );
  }
  if (selection.type === "span") {
    const span = level.spans.find((item) => item.id === selection.id);
    if (!span) return <p className="panel-copy">That arrow is gone.</p>;
    return (
      <div className="inspector">
        <h2>Joist direction</h2>
        <TextField label="Callout" value={span.callout} onLive={(callout) => onLive((draft) => { const target = draft.spans.find((item) => item.id === span.id); if (target) target.callout = callout; })} onBlur={onBlurEdit} />
        <label>
          Length
          <input
            value={formatInches(span.lengthIn)}
            onChange={(event) => {
              const parsed = parseLengthToInches(event.target.value);
              if (parsed) onLive((draft) => { const target = draft.spans.find((item) => item.id === span.id); if (target) target.lengthIn = parsed; });
            }}
            onBlur={onBlurEdit}
          />
        </label>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.spans.find((item) => item.id === span.id); if (target) target.rotation = (target.rotation + 90) % 360; })}>Rotate 90°</button>
        <StatusRow value={span.status} onChange={(status) => onCommit((draft) => { const target = draft.spans.find((item) => item.id === span.id); if (target) target.status = status; })} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete arrow</button>
      </div>
    );
  }
  if (selection.type === "stair") {
    const stair = level.stairs.find((item) => item.id === selection.id);
    if (!stair) return <p className="panel-copy">That stair is gone.</p>;
    return (
      <div className="inspector">
        <h2>Stair</h2>
        <label>Treads<input type="number" min={2} max={30} value={stair.treads} onChange={(event) => onCommit((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.treads = Math.min(30, Math.max(2, Number(event.target.value) || 2)); })} /></label>
        <MeasureFields
          width={stair.widthIn}
          length={stair.lengthIn}
          onWidth={(inches, anchor) => onLive((draft) => { resizeStair(draft, stair.id, "width", inches, anchor); })}
          onLength={(inches, anchor) => onLive((draft) => { resizeStair(draft, stair.id, "length", inches, anchor); })}
          onBlur={onBlurEdit}
        />
        <label>
          Handrails
          <select value={stair.rails} onChange={(event) => onCommit((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.rails = event.target.value as RailSide; })}>
            {RAIL_SIDES.map((side) => <option key={side} value={side}>{side}</option>)}
          </select>
        </label>
        <TextField label="Rise" value={stair.riseNote} onLive={(riseNote) => onLive((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.riseNote = riseNote; })} onBlur={onBlurEdit} />
        <TextField label="Run" value={stair.runNote} onLive={(runNote) => onLive((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.runNote = runNote; })} onBlur={onBlurEdit} />
        <StatusRow value={stair.status} onChange={(status) => onCommit((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.status = status; })} />
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.direction = target.direction === "up" ? "down" : "up"; })}>{stair.direction === "up" ? "UP" : "DOWN"} — flip</button>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.stairs.find((item) => item.id === stair.id); if (target) target.rotation = (target.rotation + 90) % 360; })}>Rotate</button>
        <button type="button" className="btn danger" onClick={onDelete}>Delete stair</button>
      </div>
    );
  }
  if (selection.type === "landing") {
    const landing = level.landings.find((item) => item.id === selection.id);
    if (!landing) return <p className="panel-copy">That landing is gone.</p>;
    return (
      <div className="inspector">
        <h2>Landing</h2>
        <p className="measure">{formatInches(landing.widthIn)} × {formatInches(landing.depthIn)}</p>
        <label>
          Handrails
          <select value={landing.rails} onChange={(event) => onCommit((draft) => { const target = draft.landings.find((item) => item.id === landing.id); if (target) target.rails = event.target.value as RailSide; })}>
            {RAIL_SIDES.map((side) => <option key={side} value={side}>{side}</option>)}
          </select>
        </label>
        <StatusRow value={landing.status} onChange={(status) => onCommit((draft) => { const target = draft.landings.find((item) => item.id === landing.id); if (target) target.status = status; })} />
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.landings.find((item) => item.id === landing.id); if (target) target.rotation = (target.rotation + 90) % 360; })}>Rotate</button>
        <button type="button" className="btn danger" onClick={onDelete}>Delete landing</button>
      </div>
    );
  }
  if (selection.type === "floor") {
    const floor = level.floors.find((item) => item.id === selection.id);
    if (!floor) return <p className="panel-copy">That floor is gone.</p>;
    const area = Math.abs(signedArea(floor.points)) / 144;
    return (
      <div className="inspector">
        <h2>Flooring</h2>
        <p className="measure">{formatQuantity(Math.round(area * 10) / 10)} SF</p>
        {rectangleSize(floor.points) ? (
          <MeasureFields
            width={rectangleSize(floor.points)!.width}
            length={rectangleSize(floor.points)!.height}
            onWidth={(inches, anchor) => onLive((draft) => { const target = draft.floors.find((item) => item.id === floor.id); const next = target ? resizeRectangle(target.points, "width", inches, anchor) : null; if (target && next) target.points = next; })}
            onLength={(inches, anchor) => onLive((draft) => { const target = draft.floors.find((item) => item.id === floor.id); const next = target ? resizeRectangle(target.points, "length", inches, anchor) : null; if (target && next) target.points = next; })}
            onBlur={onBlurEdit}
          />
        ) : null}
        <label>
          Material
          <select value={floor.material} onChange={(event) => onCommit((draft) => { const target = draft.floors.find((item) => item.id === floor.id); if (target) target.material = event.target.value as FloorMaterial; })}>
            {FLOOR_MATERIALS.map((material) => <option key={material} value={material}>{FLOOR_LABELS[material]}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.floors.find((item) => item.id === floor.id); if (target) target.grain = (target.grain + 90) % 360; })}>Turn grain</button>
        <StatusRow value={floor.status} onChange={(status) => onCommit((draft) => { const target = draft.floors.find((item) => item.id === floor.id); if (target) target.status = status; })} />
        <Area label="Material note" value={floor.note} onLive={(note) => onLive((draft) => { const target = draft.floors.find((item) => item.id === floor.id); if (target) target.note = note; })} onBlur={onBlurEdit} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete flooring</button>
      </div>
    );
  }
  if (selection.type === "zone") {
    const zone = level.zones.find((item) => item.id === selection.id);
    if (!zone) return <p className="panel-copy">That area is gone.</p>;
    return (
      <div className="inspector">
        <h2>{zone.kind === "deck" ? "Deck" : zone.kind === "porch" ? "Porch" : "Slab"}</h2>
        {rectangleSize(zone.points) ? (
          <MeasureFields
            width={rectangleSize(zone.points)!.width}
            length={rectangleSize(zone.points)!.height}
            onWidth={(inches, anchor) => onLive((draft) => { const target = draft.zones.find((item) => item.id === zone.id); const next = target ? resizeRectangle(target.points, "width", inches, anchor) : null; if (target && next) target.points = next; })}
            onLength={(inches, anchor) => onLive((draft) => { const target = draft.zones.find((item) => item.id === zone.id); const next = target ? resizeRectangle(target.points, "length", inches, anchor) : null; if (target && next) target.points = next; })}
            onBlur={onBlurEdit}
          />
        ) : null}
        <label>
          Surface
          <select value={zone.kind} onChange={(event) => onCommit((draft) => { const target = draft.zones.find((item) => item.id === zone.id); if (target) target.kind = event.target.value as ZoneKind; })}>
            {ZONE_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.zones.find((item) => item.id === zone.id); if (target) target.boardAngle = (target.boardAngle + 90) % 360; })}>Turn boards</button>
        <StatusRow value={zone.status} onChange={(status) => onCommit((draft) => { const target = draft.zones.find((item) => item.id === zone.id); if (target) target.status = status; })} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete area</button>
      </div>
    );
  }
  if (selection.type === "callout") {
    const callout = level.callouts.find((item) => item.id === selection.id);
    if (!callout) return <p className="panel-copy">That marker is gone.</p>;
    return (
      <div className="inspector">
        <h2>Callout</h2>
        <TextField label="Label" value={callout.label} onLive={(label) => onLive((draft) => { const target = draft.callouts.find((item) => item.id === callout.id); if (target) target.label = label; })} onBlur={onBlurEdit} />
        <Area label="Note" value={callout.note} onLive={(note) => onLive((draft) => { const target = draft.callouts.find((item) => item.id === callout.id); if (target) target.note = note; })} onBlur={onBlurEdit} />
        <StatusRow value={callout.status} onChange={(status) => onCommit((draft) => { const target = draft.callouts.find((item) => item.id === callout.id); if (target) target.status = status; })} />
        <button type="button" className="btn danger" onClick={onDelete}>Delete marker</button>
      </div>
    );
  }
  if (selection.type === "dimension") {
    const item = level.dimensions.find((entry) => entry.id === selection.id);
    if (!item) return <p className="panel-copy">That dimension is gone.</p>;
    return (
      <div className="inspector">
        <h2>Dimension</h2>
        <p className="measure">{formatInches(wallLength(item))}</p>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.dimensions.find((entry) => entry.id === item.id); if (target) target.offset = -target.offset; })}>Flip side</button>
        <button type="button" className="btn danger" onClick={onDelete}>Delete dimension</button>
      </div>
    );
  }
  if (selection.type === "note") {
    const note = level.notes.find((item) => item.id === selection.id);
    if (!note) return <p className="panel-copy">That note is gone.</p>;
    return (
      <div className="inspector">
        <h2>Note N{note.n}</h2>
        <TextField label="Title" value={note.title} onLive={(title) => onLive((draft) => { const target = draft.notes.find((item) => item.id === note.id); if (target) target.title = title; })} onBlur={onBlurEdit} />
        <Area label="Note" value={note.body} onLive={(body) => onLive((draft) => { const target = draft.notes.find((item) => item.id === note.id); if (target) target.body = body; })} onBlur={onBlurEdit} />
        <label>
          Trade
          <select value={note.trade} onChange={(event) => onCommit((draft) => { const target = draft.notes.find((item) => item.id === note.id); if (target) target.trade = event.target.value as Category | ""; })}>
            <option value="">None</option>
            {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => onAddToScope({ description: note.title.trim() || `Note N${note.n}`, notes: note.body, category: note.trade || "Other" })}>Add to scope of work</button>
        <button type="button" className="btn danger" onClick={onDelete}>Delete note</button>
      </div>
    );
  }
  const photo = level.photos.find((item) => item.id === selection.id);
  if (!photo) return <p className="panel-copy">That photo pin is gone.</p>;
  return (
    <PhotoPanel
      projectId={projectId}
      photoId={photo.id}
      number={photo.n}
      rotation={photo.rotation}
      caption={photo.caption}
      imageIds={photo.imageIds}
      onCommit={onCommit}
      onLive={onLive}
      onBlurEdit={onBlurEdit}
      onDelete={onDelete}
    />
  );
}

function PhotoPanel({
  projectId,
  photoId,
  number,
  rotation,
  caption,
  imageIds,
  onCommit,
  onLive,
  onBlurEdit,
  onDelete,
}: {
  projectId: string;
  photoId: string;
  number: number;
  rotation: number;
  caption: string;
  imageIds: string[];
  onCommit: (mutator: (level: Level) => void) => void;
  onLive: (mutator: (level: Level) => void) => void;
  onBlurEdit: () => void;
  onDelete: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [touch, setTouch] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  function takeFiles(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    void uploadPhotos(projectId, files)
      .then((ids) => {
        onCommit((draft) => {
          const target = draft.photos.find((item) => item.id === photoId);
          if (target) target.imageIds = [...target.imageIds, ...ids].slice(0, 8);
        });
      })
      .catch(() => setError("That photo could not be saved."))
      .finally(() => setBusy(false));
  }

  return (
    <div className="inspector">
      <h2>Photo P{number}</h2>
      <p className="panel-copy">Direction {rotation}°. The cone shows which way the camera faced.</p>
      <div className="pair">
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.photos.find((item) => item.id === photoId); if (target) target.rotation = ((target.rotation - 15) % 360 + 360) % 360; })}>Turn left</button>
        <button type="button" className="btn" onClick={() => onCommit((draft) => { const target = draft.photos.find((item) => item.id === photoId); if (target) target.rotation = (target.rotation + 15) % 360; })}>Turn right</button>
      </div>
      <Area label="Caption" value={caption} onLive={(next) => onLive((draft) => { const target = draft.photos.find((item) => item.id === photoId); if (target) target.caption = next; })} onBlur={onBlurEdit} />
      <button
        type="button"
        className="btn primary"
        disabled={busy}
        onClick={() => {
          const input = cameraRef.current;
          if (!input) return;
          const coarse = window.matchMedia("(pointer: coarse)").matches;
          if (coarse) input.setAttribute("capture", "environment");
          else input.removeAttribute("capture");
          input.click();
        }}
      >
        {busy ? "Saving photo…" : "Take Photo / Add Photo"}
      </button>
      {touch ? (
        <button type="button" className="btn" disabled={busy} onClick={() => libraryRef.current?.click()}>
          Choose from Library
        </button>
      ) : null}
      <input
        ref={cameraRef}
        className="sr-file"
        type="file"
        accept="image/*"
        capture={touch ? "environment" : undefined}
        disabled={busy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          takeFiles(files);
        }}
      />
      <input
        ref={libraryRef}
        className="sr-file"
        type="file"
        accept="image/*"
        multiple
        disabled={busy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          takeFiles(files);
        }}
      />
      {error ? <p className="panel-copy">{error}</p> : null}
      <div className="photo-row">
        {imageIds.map((id) => (
          <button key={id} type="button" className="thumb" onClick={() => setOpen(id)}>
            <img src={`/api/projects/${projectId}/images/${id}`} alt={`Photo P${number}`} />
          </button>
        ))}
      </div>
      {open ? (
        <dialog className="lightbox" open onClick={() => setOpen(null)}>
          <img src={`/api/projects/${projectId}/images/${open}`} alt={`Photo P${number} full size`} />
        </dialog>
      ) : null}
      <button type="button" className="btn danger" onClick={onDelete}>Delete photo pin</button>
    </div>
  );
}

async function uploadPhotos(projectId: string, files: File[]): Promise<string[]> {
  const ids: string[] = [];
  for (const file of files.slice(0, 8)) {
    const dataUrl = await compressImage(file);
    const response = await fetch(`/api/projects/${projectId}/images`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dataUrl }),
    });
    if (!response.ok) throw new Error("upload");
    const body = (await response.json()) as { id?: string };
    if (!body.id) throw new Error("upload");
    ids.push(body.id);
  }
  return ids;
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const max = 1400;
      const scale = Math.min(1, max / Math.max(image.width, image.height, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}

function StatusRow({ value, onChange }: { value: Status; onChange: (status: Status) => void }) {
  return <StatusPicks value={value} onChange={onChange} />;
}

function TextField({ label, value, onLive, onBlur }: { label: string; value: string; onLive: (value: string) => void; onBlur: () => void }) {
  return (
    <label>
      {label}
      <input value={value} onChange={(event) => onLive(event.target.value)} onBlur={onBlur} />
    </label>
  );
}

function Area({ label, value, onLive, onBlur }: { label: string; value: string; onLive: (value: string) => void; onBlur: () => void }) {
  return (
    <label>
      {label}
      <textarea value={value} rows={4} onChange={(event) => onLive(event.target.value)} onBlur={onBlur} />
    </label>
  );
}
