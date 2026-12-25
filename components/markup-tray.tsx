"use client";

import type { DrawTool } from "@/components/plan-canvas";
import { MARKUP_COLORS, MARKUP_SWATCH, type MarkupColor } from "@/lib/types";

const PEN_WIDTHS = [
  { id: 1.25, label: "Thin" },
  { id: 2.5, label: "Medium" },
  { id: 5, label: "Thick" },
];

export function MarkupTray({
  tool,
  setTool,
  color,
  setColor,
  shape,
  setShape,
  penWidth,
  setPenWidth,
  note,
  setNote,
}: {
  tool: DrawTool;
  setTool: (tool: DrawTool) => void;
  color: MarkupColor;
  setColor: (color: MarkupColor) => void;
  shape: "freehand" | "box";
  setShape: (shape: "freehand" | "box") => void;
  penWidth: number;
  setPenWidth: (width: number) => void;
  note: string;
  setNote: (note: string) => void;
}) {
  return (
    <div className="markup-tray">
      <div className="chip-row">
        <button type="button" className={tool === "highlight" ? "chip on" : "chip"} onClick={() => setTool("highlight")}>Highlighter</button>
        <button type="button" className={tool === "pen" ? "chip on" : "chip"} onClick={() => setTool("pen")}>Pen</button>
        <button type="button" className={tool === "note" ? "chip on" : "chip"} onClick={() => setTool("note")}>Note pin</button>
        <button type="button" className={tool === "photo" ? "chip on" : "chip"} onClick={() => setTool("photo")}>Photo pin</button>
        <button type="button" className={tool === "callout" ? "chip on" : "chip"} onClick={() => setTool("callout")}>Callout</button>
      </div>
      {tool === "highlight" || tool === "pen" ? (
        <div className="chip-row" role="group" aria-label="Markup color">
          {MARKUP_COLORS.map((id) => (
            <button
              key={id}
              type="button"
              className={color === id ? "chip on" : "chip"}
              aria-pressed={color === id}
              onClick={() => setColor(id)}
            >
              <i className="swatch-dot" style={{ background: MARKUP_SWATCH[id].wash }} />
              {MARKUP_SWATCH[id].label}
            </button>
          ))}
        </div>
      ) : null}
      {tool === "highlight" ? (
        <div className="chip-row">
          <button type="button" className={shape === "freehand" ? "chip on" : "chip"} onClick={() => setShape("freehand")}>Strip</button>
          <button type="button" className={shape === "box" ? "chip on" : "chip"} onClick={() => setShape("box")}>Box</button>
        </div>
      ) : null}
      {tool === "pen" ? (
        <div className="chip-row">
          {PEN_WIDTHS.map((width) => (
            <button key={width.id} type="button" className={penWidth === width.id ? "chip on" : "chip"} onClick={() => setPenWidth(width.id)}>
              {width.label}
            </button>
          ))}
        </div>
      ) : null}
      {tool === "highlight" || tool === "pen" ? (
        <label className="tray-field">
          Quick note
          <input aria-label="Markup note" value={note} placeholder="rot here" onChange={(event) => setNote(event.target.value)} />
        </label>
      ) : null}
    </div>
  );
}
