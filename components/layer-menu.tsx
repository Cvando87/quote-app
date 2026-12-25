"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LAYER_PRESETS, blankLevel, type Level, type PlanDocument } from "@/lib/types";

const MARGIN = 12;

export function LayerMenu({
  doc,
  onChange,
}: {
  doc: PlanDocument;
  onChange: (next: PlanDocument) => void;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const active = doc.levels.find((level) => level.id === doc.activeLevelId) ?? doc.levels[0];
  const ordered = [...doc.levels].sort((a, b) => b.order - a.order || a.name.localeCompare(b.name));

  useLayoutEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setPhone(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => placePanel(buttonRef.current, panelRef.current);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, phone, doc.levels.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function switchTo(id: string) {
    onChange({
      ...doc,
      activeLevelId: id,
      levels: doc.levels.map((level) => (level.id === id ? { ...level, visible: true } : level)),
    });
    setOpen(false);
  }

  function addLayer(name: string) {
    const stack = name === "Deck / Exterior" ? "deck" : active.stack;
    const order = Math.max(0, ...doc.levels.filter((level) => level.stack === stack).map((level) => level.order)) + 1;
    const sheet = blankLevel(name, name === "Deck / Exterior" ? "deck" : "floor", stack, order);
    onChange({ ...doc, levels: [...doc.levels, sheet], activeLevelId: sheet.id });
    setOpen(false);
  }

  function patch(id: string, update: Partial<Level>) {
    onChange({ ...doc, levels: doc.levels.map((level) => (level.id === id ? { ...level, ...update } : level)) });
  }

  function move(id: string, direction: -1 | 1) {
    const stack = doc.levels.find((level) => level.id === id)?.stack;
    const peers = doc.levels.filter((level) => level.stack === stack).sort((a, b) => a.order - b.order);
    const index = peers.findIndex((level) => level.id === id);
    const swap = peers[index + direction];
    if (!swap) return;
    onChange({
      ...doc,
      levels: doc.levels.map((level) => {
        if (level.id === id) return { ...level, order: swap.order };
        if (level.id === swap.id) return { ...level, order: peers[index].order };
        return level;
      }),
    });
  }

  function remove(id: string) {
    if (doc.levels.length < 2) return;
    const levels = doc.levels.filter((level) => level.id !== id);
    onChange({
      ...doc,
      levels,
      activeLevelId: doc.activeLevelId === id ? levels[0].id : doc.activeLevelId,
    });
  }

  const panel = open ? (
    <div className={phone ? "layer-menu-layer" : undefined}>
      {phone ? (
        <button type="button" className="layer-menu-backdrop" aria-label="Close layers" onClick={() => setOpen(false)} />
      ) : null}
      <div
        ref={panelRef}
        className="layer-menu-panel"
        role="dialog"
        aria-modal={phone ? true : undefined}
        aria-label="Layers and sheets"
      >
        <div className="layer-menu-head">
          <p>Layers and sheets</p>
          <button type="button" className="btn" onClick={() => setOpen(false)}>Close</button>
        </div>
        <label className="check-line">
          <input
            type="checkbox"
            checked={doc.underlay}
            onChange={(event) => onChange({ ...doc, underlay: event.target.checked })}
          />
          Ghost lower layers
        </label>
        <ul>
          {ordered.map((level) => (
            <li key={level.id} className={level.id === active.id ? "on" : ""}>
              <button type="button" className="layer-pick" onClick={() => switchTo(level.id)}>
                {level.name}
              </button>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={level.visible}
                  aria-label={`Show ${level.name}`}
                  onChange={(event) => patch(level.id, { visible: event.target.checked })}
                />
              </label>
              <button type="button" className="icon-btn" aria-label={`Move ${level.name} up`} onClick={() => move(level.id, 1)}>↑</button>
              <button type="button" className="icon-btn" aria-label={`Move ${level.name} down`} onClick={() => move(level.id, -1)}>↓</button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Rename ${level.name}`}
                onClick={() => {
                  const name = window.prompt("Layer name", level.name);
                  if (name && name.trim()) patch(level.id, { name: name.trim().slice(0, 80) });
                }}
              >
                Aa
              </button>
              <button type="button" className="icon-btn" aria-label={`Delete ${level.name}`} disabled={doc.levels.length < 2} onClick={() => remove(level.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <p className="layer-add-label">Add layer</p>
        <div className="chip-row">
          {LAYER_PRESETS.map((name) => (
            <button key={name} type="button" className="chip" onClick={() => addLayer(name)}>
              {name}
            </button>
          ))}
          <button
            type="button"
            className="chip"
            onClick={() => {
              const name = window.prompt("Custom layer name", "Custom layer");
              if (name && name.trim()) addLayer(name.trim().slice(0, 80));
            }}
          >
            Custom
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="layer-menu">
      <button
        ref={buttonRef}
        type="button"
        className="layer-menu-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <span>{active.name}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 6.5 8 11l5-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {panel && typeof document !== "undefined" ? createPortal(panel, document.body) : null}
    </div>
  );
}

function placePanel(button: HTMLButtonElement | null, panel: HTMLDivElement | null) {
  if (!button || !panel) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw <= 767) {
    panel.style.left = "";
    panel.style.top = "";
    panel.style.width = "";
    panel.style.maxHeight = "";
    return;
  }
  const width = Math.min(360, vw - MARGIN * 2);
  panel.style.width = `${width}px`;
  panel.style.maxHeight = `${Math.max(160, vh - MARGIN * 2)}px`;
  const rect = button.getBoundingClientRect();
  const height = Math.min(panel.scrollHeight, vh - MARGIN * 2);
  let left = rect.left;
  if (left + width > vw - MARGIN) left = vw - MARGIN - width;
  if (left < MARGIN) left = MARGIN;
  let top = rect.bottom + 6;
  if (top + height > vh - MARGIN) {
    const above = rect.top - 6 - height;
    top = above >= MARGIN ? above : Math.max(MARGIN, vh - MARGIN - height);
  }
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
}
