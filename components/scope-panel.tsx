"use client";

import { useState } from "react";
import { CATEGORIES, UNITS, statusTone, uid, type Level, type ScopeItem } from "@/lib/types";

export function ScopePanel({
  items,
  levels = [],
  onReplace,
  onSuggest,
}: {
  items: ScopeItem[];
  levels?: Level[];
  onReplace: (items: ScopeItem[], history: "step" | "live" | "end") => void;
  onSuggest: () => void;
}) {
  const [groupBy, setGroupBy] = useState<"layer" | "trade">("layer");
  function update(index: number, patch: Partial<ScopeItem>, history: "step" | "live") {
    const next = items.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const edited = { ...item, ...patch };
      const locks =
        patch.description !== undefined ||
        patch.quantity !== undefined ||
        patch.unit !== undefined ||
        patch.category !== undefined ||
        patch.location !== undefined;
      if (locks) edited.origin = "manual";
      return edited;
    });
    onReplace(next, history);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    onReplace(next, "step");
  }

  return (
    <div className="scope">
      <div className="scope-head">
        <h2>Scope of work</h2>
        <button type="button" className="btn primary" onClick={onSuggest}>
          Update from drawing
        </button>
      </div>
      <p className="panel-copy">Suggestions follow the sketch. Edit a line and it stays put the next time you update. No prices.</p>
      <div className="chip-row">
        <button type="button" className={groupBy === "layer" ? "chip on" : "chip"} onClick={() => setGroupBy("layer")}>By layer</button>
        <button type="button" className={groupBy === "trade" ? "chip on" : "chip"} onClick={() => setGroupBy("trade")}>By trade</button>
      </div>
      {items.length === 0 ? <p className="panel-copy">No lines yet. Update from the drawing, or add one yourself.</p> : null}
      <ol className="scope-list">
        {items.map((item, index) => {
          const previous = items[index - 1];
          const heading = groupBy === "layer"
            ? (levels.find((level) => level.id === item.levelId)?.name ?? "Other")
            : item.category;
          const previousHeading = previous
            ? groupBy === "layer"
              ? (levels.find((level) => level.id === previous.levelId)?.name ?? "Other")
              : previous.category
            : null;
          return (
          <li key={item.id} className={item.done ? "done" : ""}>
            {heading !== previousHeading ? <p className="scope-group">{heading}</p> : null}
            <div className="scope-row">
              <label className="check">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(event) => update(index, { done: event.target.checked }, "step")}
                />
                <span className="sr">Done</span>
              </label>
              <select value={item.category} onChange={(event) => update(index, { category: event.target.value as ScopeItem["category"] }, "step")}>
                {CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
              <div className="nudge">
                <button type="button" className="icon-btn" aria-label="Move line up" onClick={() => move(index, -1)} disabled={index === 0}>
                  ↑
                </button>
                <button type="button" className="icon-btn" aria-label="Move line down" onClick={() => move(index, 1)} disabled={index === items.length - 1}>
                  ↓
                </button>
              </div>
            </div>
            {item.status ? <p className="panel-copy">{statusTone(item.status).label}</p> : null}
            <input
              value={item.description}
              aria-label="Description"
              onChange={(event) => update(index, { description: event.target.value }, "live")}
              onBlur={() => onReplace(items, "end")}
            />
            <div className="scope-row">
              <input
                className="qty"
                type="number"
                min={0}
                step={0.1}
                aria-label="Quantity"
                value={item.quantity}
                onChange={(event) => {
                  const quantity = Number(event.target.value);
                  if (Number.isFinite(quantity)) update(index, { quantity }, "live");
                }}
                onBlur={() => onReplace(items, "end")}
              />
              <select aria-label="Unit" value={item.unit} onChange={(event) => update(index, { unit: event.target.value as ScopeItem["unit"] }, "step")}>
                {UNITS.map((unit) => (
                  <option key={unit}>{unit}</option>
                ))}
              </select>
              <input
                value={item.location}
                aria-label="Location"
                placeholder="Room"
                onChange={(event) => update(index, { location: event.target.value }, "live")}
                onBlur={() => onReplace(items, "end")}
              />
            </div>
            <textarea
              rows={2}
              aria-label="Notes"
              placeholder="Notes"
              value={item.notes}
              onChange={(event) => update(index, { notes: event.target.value }, "live")}
              onBlur={() => onReplace(items, "end")}
            />
            <button
              type="button"
              className="text-btn"
              onClick={() => onReplace(items.filter((row) => row.id !== item.id), "step")}
            >
              Remove line
            </button>
          </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="btn"
        onClick={() =>
          onReplace(
            [
              ...items,
              {
                id: uid("scope"),
                origin: "manual",
                suggestionKey: null,
                category: "Other",
                description: "",
                quantity: 1,
                unit: "ea",
                location: "",
                notes: "",
                done: false,
                levelId: null,
              },
            ],
            "step",
          )
        }
      >
        Add line
      </button>
    </div>
  );
}
