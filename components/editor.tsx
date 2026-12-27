"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HouseMark, IconBeam, IconCabinet, IconDim, IconDoor, IconElectrical, IconFit, IconFloor, IconMarkup, IconOrtho, IconPan, IconPlumbing, IconRedo, IconRoom, IconSelect, IconSheets, IconStair, IconUndo, IconWallThick, IconWindow } from "@/components/icons";
import { SignOutButton } from "@/components/sign-out-button";
import { Inspector, StatusPicks } from "@/components/inspector";
import { WallKindSelect } from "@/components/wall-makeup";
import { MarkupTray } from "@/components/markup-tray";
import { SnapPicks } from "@/components/snap-picks";
import { LayerMenu } from "@/components/layer-menu";
import { PhoneDock, PhoneStrip, PhoneToolPanel, groupLabel, groupOf, itemLabel, type PhoneGroup } from "@/components/phone-chrome";
import { PlanCanvas, beamSize, exportSvgPng, type CanvasHandle, type DrawTool } from "@/components/plan-canvas";
import { downloadClientPackage, downloadWorkbook } from "@/components/client-package";
import { clientFromProject, collectPlanFile, readPlanFile, savePlanToDrive, storePlanImages } from "@/components/plan-file";
import { ScopePanel } from "@/components/scope-panel";
import { quoteText } from "@/lib/quote";
import { mergeSuggestions, suggestScope } from "@/lib/scope";
import type { Selection } from "@/lib/selection";
import { formatInches, formatWhen, slugify } from "@/lib/format";
import { readSnapMode, writeSnapMode, type SnapMode } from "@/lib/snap-mode";
import {
  BEAM_LABELS,
  BEAM_STYLES,
  DOOR_DEFAULT_WIDTH,
  DOOR_LABELS,
  DOOR_STYLES,
  LAYER_KEYS,
  SYMBOL_CATALOG,
  WALL_LABELS,
  ZONE_KINDS,
  FLOOR_LABELS,
  FLOOR_MATERIALS,
  RAIL_SIDES,
  blankLevel,
  defaultWallAssemblies,
  uid,
  type BeamStyle,
  type DoorStyle,
  type FloorMaterial,
  type LayerKey,
  type Level,
  type MarkupColor,
  type PlanDocument,
  type ProjectRecord,
  type RailSide,
  type ScopeItem,
  type Status,
  type SymbolKind,
  type WallAssemblies,
  type WallKind,
  type ZoneKind,
} from "@/lib/types";

type SaveState = "idle" | "saving" | "saved" | "error" | "conflict";

export function Editor({
  initial,
  viewerName,
  viewerEmail,
  stage,
}: {
  initial: ProjectRecord;
  viewerName: string;
  viewerEmail: string;
  stage: "production" | "preview";
}) {
  const [doc, setDoc] = useState<PlanDocument>(() => (
    initial.document.wallAssemblies ? initial.document : { ...initial.document, wallAssemblies: defaultWallAssemblies() }
  ));
  const [name, setName] = useState(initial.clientName || initial.name);
  const [clientName, setClientName] = useState(initial.clientName);
  const [clientPhone, setClientPhone] = useState(initial.clientPhone);
  const [clientEmail, setClientEmail] = useState(initial.clientEmail);
  const [jobAddress, setJobAddress] = useState(initial.jobAddress);
  const [jobDate] = useState(initial.jobDate);
  const [notes, setNotes] = useState(initial.notes);
  const [updatedBy, setUpdatedBy] = useState(initial.updatedByName);
  const [updatedAt, setUpdatedAt] = useState(initial.updatedAt);
  const [selection, setSelection] = useState<Selection>(null);
  const [tool, setTool] = useState<DrawTool>("select");
  const [wallKind, setWallKind] = useState<WallKind>("interior");
  const [makeupOpen, setMakeupOpen] = useState(false);
  const [beamStyle, setBeamStyle] = useState<BeamStyle>("flush");
  const [zoneKind, setZoneKind] = useState<ZoneKind>("deck");
  const [doorStyle, setDoorStyle] = useState<DoorStyle>("interior");
  const [symbolKind, setSymbolKind] = useState<SymbolKind>("cabinet-base");
  const [placeStatus, setPlaceStatus] = useState<Status>("new");
  const [beamSizeText, setBeamSizeText] = useState<string | null>(null);
  const [postSize, setPostSize] = useState("6x6 PT");
  const [postFooting, setPostFooting] = useState(false);
  const [openingWidth, setOpeningWidth] = useState<number | null>(null);
  const [spanCallout, setSpanCallout] = useState("2x10 @ 16\" OC");
  const [stairWidth, setStairWidth] = useState(36);
  const [stairTreads, setStairTreads] = useState(6);
  const [stairDirection, setStairDirection] = useState<"up" | "down">("up");
  const [stairRails, setStairRails] = useState<RailSide>("both");
  const [stairRise, setStairRise] = useState("");
  const [stairRun, setStairRun] = useState("");
  const [floorMaterial, setFloorMaterial] = useState<FloorMaterial>("hardwood");
  const [floorGrain, setFloorGrain] = useState(0);
  const [phonePanel, setPhonePanel] = useState<"tool" | "item" | "menu">("tool");
  const [phoneMenu, setPhoneMenu] = useState<"layers" | "job" | "scope">("layers");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuOpenRef = useRef(false);
  menuOpenRef.current = menuOpen;
  const [trayOpen, setTrayOpen] = useState(true);
  const [ortho, setOrtho] = useState(true);
  const [snapMode, setSnapMode] = useState<SnapMode>(1);
  const snapModeRef = useRef<SnapMode>(1);
  snapModeRef.current = snapMode;
  const [markupColor, setMarkupColor] = useState<MarkupColor>("yellow");
  const [highlightShape, setHighlightShape] = useState<"freehand" | "box">("freehand");
  const [penWidth, setPenWidth] = useState(2.5);
  const [markupNote, setMarkupNote] = useState("");
  const [shift, setShift] = useState(false);
  const [tab, setTab] = useState<"job" | "item" | "scope">("item");
  const [past, setPast] = useState<PlanDocument[]>([]);
  const [future, setFuture] = useState<PlanDocument[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [conflict, setConflict] = useState<ProjectRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [toolNotice, setToolNotice] = useState("");
  const [driveNote, setDriveNote] = useState("");
  const canvasRef = useRef<CanvasHandle>(null);
  const selectionRef = useRef(selection);
  const savingRef = useRef(false);
  const queuedRef = useRef(false);
  const conflictRef = useRef(conflict);
  const docRef = useRef(doc);
  const pastRef = useRef(past);
  const futureRef = useRef(future);
  const revisionRef = useRef(initial.revision);
  const gestureBefore = useRef<PlanDocument | null>(null);
  const editBefore = useRef<PlanDocument | null>(null);
  const photoCaptureRef = useRef<HTMLInputElement>(null);
  const pendingPhotoId = useRef<string | null>(null);
  const fieldsRef = useRef({ name, clientName, clientPhone, clientEmail, jobAddress, jobDate, notes });
  selectionRef.current = selection;
  conflictRef.current = conflict;
  docRef.current = doc;
  pastRef.current = past;
  futureRef.current = future;
  fieldsRef.current = { name, clientName, clientPhone, clientEmail, jobAddress, jobDate, notes };

  const level = doc.levels.find((item) => item.id === doc.activeLevelId) ?? doc.levels[0];

  useEffect(() => {
    setSnapMode(readSnapMode());
  }, []);

  useEffect(() => {
    if (tool === "wall") {
      setTab("item");
      setMakeupOpen(true);
    } else {
      setMakeupOpen(false);
    }
  }, [tool]);

  function chooseSnap(mode: SnapMode) {
    setSnapMode(mode);
    writeSnapMode(mode);
  }

  function openPhotoCapture(photoId: string) {
    pendingPhotoId.current = photoId;
    const input = photoCaptureRef.current;
    if (!input) return;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse) input.setAttribute("capture", "environment");
    else input.removeAttribute("capture");
    input.click();
  }

  async function attachCapturedPhotos(files: File[]) {
    const photoId = pendingPhotoId.current;
    pendingPhotoId.current = null;
    if (!photoId || files.length === 0) return;
    try {
      const ids = await uploadCapturedPhotos(initial.id, files);
      commitLevel((draft) => {
        const target = draft.photos.find((item) => item.id === photoId);
        if (target) target.imageIds = [...target.imageIds, ...ids].slice(0, 8);
      });
    } catch {
      /* The pin stays; the card can retry. */
    }
  }

  function refreshScope(document: PlanDocument): PlanDocument {
    return { ...document, scope: mergeSuggestions(document.scope, suggestScope(document)) };
  }

  useEffect(() => {
    if (!selection) {
      setPhonePanel((current) => (current === "item" ? "tool" : current));
      return;
    }
    setTab("item");
    setPhonePanel("item");
  }, [selection]);

  function pushHistory(before: PlanDocument) {
    const next = [...pastRef.current, before].slice(-60);
    pastRef.current = next;
    futureRef.current = [];
    setPast(next);
    setFuture([]);
  }

  function writeDoc(next: PlanDocument) {
    docRef.current = next;
    setDoc(next);
    setDirty(true);
  }

  function commitDoc(mutator: (draft: PlanDocument) => void) {
    endEdit();
    const before = structuredClone(docRef.current);
    const draft = structuredClone(docRef.current);
    mutator(draft);
    writeDoc(refreshScope(draft));
    pushHistory(before);
  }

  function commitLevel(mutator: (level: Level) => void) {
    endEdit();
    const before = structuredClone(docRef.current);
    const draft = structuredClone(docRef.current);
    const target = draft.levels.find((item) => item.id === draft.activeLevelId);
    if (!target) return;
    mutator(target);
    writeDoc(refreshScope(draft));
    pushHistory(before);
  }

  function liveLevel(mutator: (level: Level) => void) {
    if (!editBefore.current) editBefore.current = structuredClone(docRef.current);
    const draft = structuredClone(docRef.current);
    const target = draft.levels.find((item) => item.id === draft.activeLevelId);
    if (!target) return;
    mutator(target);
    writeDoc(refreshScope(draft));
  }

  function endEdit() {
    const before = editBefore.current;
    editBefore.current = null;
    if (!before) return;
    if (JSON.stringify(before) !== JSON.stringify(docRef.current)) pushHistory(before);
  }

  function replaceScope(items: ScopeItem[], history: "step" | "live" | "end") {
    if (history === "end") {
      endEdit();
      return;
    }
    if (history === "live") {
      if (!editBefore.current) editBefore.current = structuredClone(docRef.current);
      writeDoc({ ...docRef.current, scope: items });
      return;
    }
    endEdit();
    const before = structuredClone(docRef.current);
    writeDoc({ ...docRef.current, scope: items });
    pushHistory(before);
  }

  function flashTool(message: string) {
    setToolNotice(message);
    window.setTimeout(() => setToolNotice((current) => (current === message ? "" : current)), 1600);
  }

  function undo() {
    endEdit();
    const items = pastRef.current;
    if (items.length === 0) {
      flashTool("Nothing to undo yet.");
      return;
    }
    const previous = items[items.length - 1];
    pastRef.current = items.slice(0, -1);
    futureRef.current = [docRef.current, ...futureRef.current];
    setPast(pastRef.current);
    setFuture(futureRef.current);
    writeDoc(previous);
    setSelection(null);
  }

  function redo() {
    endEdit();
    const items = futureRef.current;
    if (items.length === 0) {
      flashTool("Nothing to redo yet.");
      return;
    }
    const next = items[0];
    futureRef.current = items.slice(1);
    pastRef.current = [...pastRef.current, docRef.current].slice(-60);
    setPast(pastRef.current);
    setFuture(futureRef.current);
    writeDoc(next);
    setSelection(null);
  }

  function focusPin(next: Selection, x: number, y: number) {
    setSelection(next);
    setTab("item");
    canvasRef.current?.centerOn(x, y);
  }

  function removeSelection() {
    const current = selectionRef.current;
    if (!current) return;
    commitLevel((draft) => {
      if (current.type === "wall") {
        draft.openings = draft.openings.filter((item) => item.wallId !== current.id);
        draft.symbols = draft.symbols.map((item) => (item.wallId === current.id ? { ...item, wallId: null, t: null } : item));
        draft.walls = draft.walls.filter((item) => item.id !== current.id);
      } else if (current.type === "opening") draft.openings = draft.openings.filter((item) => item.id !== current.id);
      else if (current.type === "symbol") draft.symbols = draft.symbols.filter((item) => item.id !== current.id);
      else if (current.type === "manual-room") draft.rooms = draft.rooms.filter((item) => item.id !== current.id);
      else if (current.type === "beam") draft.beams = draft.beams.filter((item) => item.id !== current.id);
      else if (current.type === "post") draft.posts = draft.posts.filter((item) => item.id !== current.id);
      else if (current.type === "span") draft.spans = draft.spans.filter((item) => item.id !== current.id);
      else if (current.type === "stair") draft.stairs = draft.stairs.filter((item) => item.id !== current.id);
      else if (current.type === "landing") draft.landings = draft.landings.filter((item) => item.id !== current.id);
      else if (current.type === "zone") draft.zones = draft.zones.filter((item) => item.id !== current.id);
      else if (current.type === "floor") draft.floors = draft.floors.filter((item) => item.id !== current.id);
      else if (current.type === "callout") draft.callouts = draft.callouts.filter((item) => item.id !== current.id);
      else if (current.type === "dimension") draft.dimensions = draft.dimensions.filter((item) => item.id !== current.id);
      else if (current.type === "note") draft.notes = draft.notes.filter((item) => item.id !== current.id);
      else if (current.type === "photo") draft.photos = draft.photos.filter((item) => item.id !== current.id);
      else if (current.type === "markup") draft.markups = (draft.markups ?? []).filter((item) => item.id !== current.id);
    });
    setSelection(null);
  }

  function nudge(dx: number, dy: number) {
    const current = selectionRef.current;
    if (!current || current.type === "face") return;
    commitLevel((draft) => {
      if (current.type === "wall") {
        const wall = draft.walls.find((item) => item.id === current.id);
        if (!wall) return;
        wall.a = { x: wall.a.x + dx, y: wall.a.y + dy };
        wall.b = { x: wall.b.x + dx, y: wall.b.y + dy };
      } else if (current.type === "symbol") {
        const symbol = draft.symbols.find((item) => item.id === current.id);
        if (!symbol) return;
        symbol.x += dx;
        symbol.y += dy;
        if (symbol.wallId) {
          symbol.wallId = null;
          symbol.t = null;
        }
      } else if (current.type === "manual-room") {
        const room = draft.rooms.find((item) => item.id === current.id);
        if (!room) return;
        room.points = room.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
      } else if (current.type === "beam") {
        const beam = draft.beams.find((item) => item.id === current.id);
        if (!beam) return;
        beam.a = { x: beam.a.x + dx, y: beam.a.y + dy };
        beam.b = { x: beam.b.x + dx, y: beam.b.y + dy };
      } else if (current.type === "dimension") {
        const item = draft.dimensions.find((entry) => entry.id === current.id);
        if (!item) return;
        item.a = { x: item.a.x + dx, y: item.a.y + dy };
        item.b = { x: item.b.x + dx, y: item.b.y + dy };
      } else if (current.type === "zone") {
        const zone = draft.zones.find((item) => item.id === current.id);
        if (!zone) return;
        zone.points = zone.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
      } else if (current.type === "floor") {
        const floor = draft.floors.find((item) => item.id === current.id);
        if (!floor) return;
        floor.points = floor.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
      } else if (current.type === "post" || current.type === "span" || current.type === "stair" || current.type === "landing" || current.type === "callout") {
        const list = draft[current.type === "post" ? "posts" : current.type === "span" ? "spans" : current.type === "stair" ? "stairs" : current.type === "landing" ? "landings" : "callouts"];
        const item = list.find((entry) => entry.id === current.id);
        if (item && "x" in item) {
          item.x += dx;
          item.y += dy;
        }
      } else if (current.type === "note") {
        const note = draft.notes.find((item) => item.id === current.id);
        if (!note) return;
        note.x += dx;
        note.y += dy;
        note.tipX += dx;
        note.tipY += dy;
      } else if (current.type === "photo") {
        const photo = draft.photos.find((item) => item.id === current.id);
        if (!photo) return;
        photo.x += dx;
        photo.y += dy;
      } else if (current.type === "markup") {
        const mark = (draft.markups ?? []).find((item) => item.id === current.id);
        if (!mark) return;
        mark.points = mark.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
      }
    });
  }

  async function save(forceRevision?: number): Promise<boolean> {
    if (conflictRef.current && forceRevision === undefined) return false;
    if (savingRef.current) {
      if (forceRevision === undefined) queuedRef.current = true;
      return false;
    }
    savingRef.current = true;
    queuedRef.current = false;
    const fields = fieldsRef.current;
    const payload = {
      ...fields,
      document: docRef.current,
      baseRevision: forceRevision ?? revisionRef.current,
    };
    setSaveState("saving");
    try {
      const response = await fetch(`/api/projects/${initial.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 409) {
        const body = (await response.json()) as { project: ProjectRecord };
        conflictRef.current = body.project;
        queuedRef.current = false;
        setConflict(body.project);
        setSaveState("conflict");
        return false;
      }
      if (!response.ok) {
        setSaveState("error");
        return false;
      }
      const body = (await response.json()) as { project: ProjectRecord };
      revisionRef.current = body.project.revision;
      setUpdatedBy(body.project.updatedByName);
      setUpdatedAt(body.project.updatedAt);
      setConflict(null);
      const same =
        JSON.stringify(docRef.current) === JSON.stringify(payload.document) &&
        fieldsRef.current.name === payload.name &&
        fieldsRef.current.clientName === payload.clientName &&
        fieldsRef.current.clientPhone === payload.clientPhone &&
        fieldsRef.current.clientEmail === payload.clientEmail &&
        fieldsRef.current.jobAddress === payload.jobAddress &&
        fieldsRef.current.notes === payload.notes;
      if (same) setDirty(false);
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    } finally {
      savingRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        void save();
      }
    }
  }

  useEffect(() => {
    if (!dirty || conflict) return;
    const handle = window.setTimeout(() => void save(), 700);
    return () => window.clearTimeout(handle);
  }, [dirty, doc, name, clientName, clientPhone, clientEmail, jobAddress, notes, conflict]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && dirty) void save();
    };
    const onBefore = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBefore);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBefore);
    };
  }, [dirty]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "Shift") setShift(true);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
        return;
      }
      if (typing) {
        if (event.key === "Escape") target?.blur();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (event.key === "Escape") {
        if (menuOpenRef.current) {
          setMenuOpen(false);
          return;
        }
        canvasRef.current?.cancelChain();
        setSelection(null);
        setTool("select");
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        removeSelection();
        return;
      }
      const step = snapModeRef.current > 0 ? snapModeRef.current : 1;
      if (event.key === "ArrowLeft") { event.preventDefault(); nudge(-step, 0); }
      if (event.key === "ArrowRight") { event.preventDefault(); nudge(step, 0); }
      if (event.key === "ArrowUp") { event.preventDefault(); nudge(0, -step); }
      if (event.key === "ArrowDown") { event.preventDefault(); nudge(0, step); }
      if (event.key === "+" || event.key === "=") canvasRef.current?.zoom(1.15);
      if (event.key === "-" || event.key === "_") canvasRef.current?.zoom(1 / 1.15);
      if ((event.metaKey || event.ctrlKey) && event.key === "0") canvasRef.current?.fit();
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const tools: Record<string, DrawTool> = {
        v: "select",
        h: "pan",
        w: "wall",
        e: "wall",
        n: "window",
        d: "door",
        c: "cabinet",
        p: "plumbing",
        l: "electrical",
        r: "room",
        m: "dimension",
        b: "beam",
        g: "post",
        j: "span",
        t: "stair",
        f: "floor",
        z: "zone",
        k: "callout",
        q: "note",
        i: "photo",
        a: "cased",
        y: "highlight",
      };
      if (tools[key]) {
        setTool(tools[key]);
        setTrayOpen(true);
        if (key === "w") setWallKind("interior");
        if (key === "e") setWallKind("exterior-2x6");
        if (key === "c") setSymbolKind("cabinet-base");
        if (key === "p") setSymbolKind("sink");
        if (key === "l") setSymbolKind("outlet");
      }
      if (key === "o") setOrtho((value) => !value);
      if (key === "enter") canvasRef.current?.cancelChain();
    };
    const up = (event: KeyboardEvent) => {
      if (event.key === "Shift") setShift(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", up);
    };
  }, []);

  async function copyQuote() {
    const text = quoteText(
      { clientName, clientPhone, clientEmail, jobAddress, notes },
      docRef.current,
    );
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function saveToDrive() {
    try {
      const file = await collectPlanFile(initial.id, clientFromProject({ clientName, clientPhone, clientEmail, jobAddress, notes }), docRef.current);
      const result = await savePlanToDrive(file);
      if (result === "cancelled") return;
      setDriveNote(result === "downloaded" ? "Plan file downloaded. Save it to Google Drive." : "Plan file ready for Google Drive.");
    } catch {
      setSaveState("error");
    }
  }

  async function importJson(file: File) {
    let plan;
    try {
      plan = await readPlanFile(file);
    } catch {
      setSaveState("error");
      return;
    }
    const document = await storePlanImages(initial.id, plan);
    const next = {
      name: plan.client.name || "New project",
      clientName: plan.client.name,
      clientPhone: plan.client.phone,
      clientEmail: plan.client.email,
      jobAddress: plan.client.address,
      jobDate: fieldsRef.current.jobDate,
      notes: plan.client.notes,
      document,
      baseRevision: revisionRef.current,
    };
    const response = await fetch(`/api/projects/${initial.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { project: ProjectRecord };
      setConflict(body.project);
      setSaveState("conflict");
      return;
    }
    if (!response.ok) {
      setSaveState("error");
      return;
    }
    const body = (await response.json()) as { project: ProjectRecord };
    revisionRef.current = body.project.revision;
    docRef.current = body.project.document;
    setDoc(body.project.document);
    setName(body.project.clientName || body.project.name);
    setClientName(body.project.clientName);
    setClientPhone(body.project.clientPhone);
    setClientEmail(body.project.clientEmail);
    setJobAddress(body.project.jobAddress);
    setNotes(body.project.notes);
    setDirty(false);
    setSaveState("saved");
    setSelection(null);
  }

  function enterPhoneGroup(group: PhoneGroup) {
    if (group === "select") setTool("select");
    else if (group === "walls") setTool("wall");
    else if (group === "structure") {
      if (groupOf(tool) !== "structure") setTool("beam");
    } else if (group === "stairs") {
      if (groupOf(tool) !== "stairs") setTool("stair");
    } else if (group === "flooring") {
      setTool("floor");
    } else if (group === "openings") {
      if (groupOf(tool) !== "openings") {
        setTool("door");
        setOpeningWidth(null);
      }
    } else if (group === "cabinets") {
      setTool("cabinet");
      if (!SYMBOL_CATALOG.some((item) => item.kind === symbolKind && item.group === "cabinet")) setSymbolKind("cabinet-base");
    } else if (group === "plumbing") {
      setTool("plumbing");
      if (!SYMBOL_CATALOG.some((item) => item.kind === symbolKind && item.group === "plumbing")) setSymbolKind("sink");
    } else if (group === "electrical") {
      setTool("electrical");
      if (!SYMBOL_CATALOG.some((item) => item.kind === symbolKind && item.group === "electrical")) setSymbolKind("outlet");
    } else if (group === "dimensions") setTool("dimension");
    else if (group === "markup") {
      if (groupOf(tool) !== "markup") setTool("highlight");
    }
  }

  function onPhoneGroup(group: PhoneGroup) {
    if (groupOf(tool) === group && phonePanel !== "menu") {
      setTrayOpen((open) => !open);
      return;
    }
    enterPhoneGroup(group);
    setPhonePanel("tool");
    setTrayOpen(true);
  }

  function onPhoneMenu() {
    setMenuOpen((open) => {
      if (!open) setPhoneMenu("job");
      return !open;
    });
  }

  function pickTool(active: boolean, apply: () => void) {
    if (active && trayOpen) {
      setTrayOpen(false);
      return;
    }
    apply();
    setTrayOpen(true);
  }

  const trayTitle = phonePanel === "menu"
    ? "Menu"
    : phonePanel === "item" && selection
      ? itemLabel(selection, level)
      : groupOf(tool) === "walls"
        ? `Walls · ${WALL_LABELS[wallKind]}`
        : tool === "beam"
          ? `Beam · ${(beamSizeText ?? beamSize(beamStyle)).trim() || beamSize(beamStyle)}`
          : tool === "post"
            ? `Post · ${postSize}`
            : tool === "door"
              ? `${DOOR_LABELS[doorStyle]} · ${formatInches(openingWidth ?? DOOR_DEFAULT_WIDTH[doorStyle])}`
              : groupLabel(groupOf(tool));

  const orthoOn = ortho || shift;
  const groups =
    tool === "cabinet" ? SYMBOL_CATALOG.filter((item) => item.group === "cabinet") : tool === "plumbing" ? SYMBOL_CATALOG.filter((item) => item.group === "plumbing") : tool === "electrical" ? SYMBOL_CATALOG.filter((item) => item.group === "electrical") : [];

  return (
    <div className="app editor-app">
      <input
        ref={photoCaptureRef}
        className="sr-file"
        type="file"
        accept="image/*"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          void attachCapturedPhotos(files);
        }}
      />
      <header className="topbar">
        <Link href="/" className="brand">
          <HouseMark />
          <span>
            <strong>Thomas Street Construction</strong>
            <em>Plan Sketch</em>
          </span>
        </Link>
        <LayerMenu
          doc={doc}
          onChange={(next) => {
            const before = structuredClone(docRef.current);
            setSelection(null);
            writeDoc(next);
            pushHistory(before);
          }}
        />
        <input className="name-input" aria-label="Client name" value={clientName} onChange={(event) => { const value = event.target.value; setClientName(value); setName(value.trim() || "New project"); setDirty(true); }} />
        <p className="save-compact" aria-live="polite">{shortSave(saveState, dirty)}</p>
        <div className="top-actions">
          <p className="save-state" aria-live="polite">{driveNote || saveLabel(saveState, dirty, updatedBy, updatedAt)}</p>
          <button type="button" className="btn primary" onClick={() => void saveToDrive()}>Save to Drive</button>
          <button type="button" className="btn" onClick={() => void copyQuote()}>{copied ? "Copied" : "Copy for quote"}</button>
          <button type="button" className="btn" onClick={() => void save().then((ok) => { if (ok) window.open(`/projects/${initial.id}/print`, "_blank", "noopener"); })}>Print</button>
          <details className="menu">
            <summary>Quote package</summary>
            <div>
              <button type="button" onClick={() => downloadWorkbook({ clientName, clientPhone, clientEmail, jobAddress, notes }, docRef.current)}>Excel workbook</button>
              <button type="button" onClick={() => void downloadClientPackage(initial.id, { clientName, clientPhone, clientEmail, jobAddress, notes }, docRef.current)}>Client folder ZIP</button>
              <button type="button" onClick={() => exportSvgPng(canvasRef.current?.exportNode() ?? null, `${slugify(clientName || "plan")}.png`)}>Download PNG</button>
              <button type="button" onClick={() => void saveToDrive()}>Save to Drive</button>
              <label className="file-btn">
                Open from Drive
                <input
                  type="file"
                  accept=".tscplan.json,.tscplan,.json,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importJson(file);
                    event.target.value = "";
                  }}
                />
              </label>
              <button type="button" onClick={() => void fetch(`/api/projects/${initial.id}/duplicate`, { method: "POST" }).then(async (response) => {
                const body = (await response.json()) as { project?: { id?: string } };
                if (body.project?.id) window.location.assign(`/projects/${body.project.id}`);
              })}>Duplicate project</button>
            </div>
          </details>
        </div>
      </header>
      {stage === "preview" ? <p className="banner">This is a preview copy. It does not change the live projects.</p> : null}
      {conflict ? (
        <div className="banner warn">
          <p>{conflict.updatedByName} saved this project while you were editing.</p>
          <button type="button" className="btn" onClick={() => window.location.reload()}>Reload their version</button>
          <button type="button" className="btn primary" onClick={() => void save(conflict.revision)}>Save mine over theirs</button>
        </div>
      ) : null}
      <PhoneStrip
        tool={tool}
        panel={phonePanel}
        trayOpen={trayOpen}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onGroup={onPhoneGroup}
        onUndo={undo}
        onRedo={redo}
        onMenu={onPhoneMenu}
        menuOpen={menuOpen}
      />
      <div className={`editor-body ${trayOpen ? "tray-open" : "tray-shut"}`}>
        <div className="tool-rail" role="toolbar" aria-label="Drawing tools">
          <ToolButton label="Menu" active={menuOpen} onClick={() => {
            setMenuOpen((open) => {
              if (!open) setPhoneMenu("job");
              return !open;
            });
          }}><IconSheets /></ToolButton>
          <ToolButton label="Select" shortcut="V" active={tool === "select"} onClick={() => pickTool(tool === "select", () => setTool("select"))}><IconSelect /></ToolButton>
          <ToolButton label="Pan" shortcut="H" active={tool === "pan"} onClick={() => pickTool(tool === "pan", () => setTool("pan"))}><IconPan /></ToolButton>
          <ToolButton label="Wall" shortcut="W" active={tool === "wall"} onClick={() => pickTool(tool === "wall", () => { setTool("wall"); setTab("item"); setMakeupOpen(true); })}><IconWallThick /></ToolButton>
          <ToolButton label="Window" shortcut="N" active={tool === "window"} onClick={() => pickTool(tool === "window", () => setTool("window"))}><IconWindow /></ToolButton>
          <ToolButton label="Door" shortcut="D" active={tool === "door"} onClick={() => pickTool(tool === "door", () => setTool("door"))}><IconDoor /></ToolButton>
          <ToolButton label="Opening" shortcut="A" active={tool === "cased"} onClick={() => pickTool(tool === "cased", () => setTool("cased"))}><IconDoor /></ToolButton>
          <ToolButton label="Cabinet" shortcut="C" active={tool === "cabinet"} onClick={() => pickTool(tool === "cabinet", () => { setTool("cabinet"); setSymbolKind("cabinet-base"); })}><IconCabinet /></ToolButton>
          <ToolButton label="Plumbing" shortcut="P" active={tool === "plumbing"} onClick={() => pickTool(tool === "plumbing", () => { setTool("plumbing"); setSymbolKind("sink"); })}><IconPlumbing /></ToolButton>
          <ToolButton label="Electrical" shortcut="L" active={tool === "electrical"} onClick={() => pickTool(tool === "electrical", () => { setTool("electrical"); setSymbolKind("outlet"); })}><IconElectrical /></ToolButton>
          <ToolButton label="Dim" shortcut="M" active={tool === "dimension"} onClick={() => pickTool(tool === "dimension", () => setTool("dimension"))}><IconDim /></ToolButton>
          <ToolButton label="Beam" shortcut="B" active={tool === "beam"} onClick={() => pickTool(tool === "beam", () => setTool("beam"))}><IconBeam /></ToolButton>
          <ToolButton label="Post" shortcut="G" active={tool === "post"} onClick={() => pickTool(tool === "post", () => setTool("post"))}><IconSelect /></ToolButton>
          <ToolButton label="Joists" shortcut="J" active={tool === "span"} onClick={() => pickTool(tool === "span", () => setTool("span"))}><IconDim /></ToolButton>
          <ToolButton label="Stairs" shortcut="T" active={tool === "stair" || tool === "landing"} onClick={() => pickTool(tool === "stair" || tool === "landing", () => setTool("stair"))}><IconStair /></ToolButton>
          <ToolButton label="Flooring" shortcut="F" active={tool === "floor"} onClick={() => pickTool(tool === "floor", () => setTool("floor"))}><IconFloor /></ToolButton>
          <ToolButton label="Zone" shortcut="Z" active={tool === "zone"} onClick={() => pickTool(tool === "zone", () => setTool("zone"))}><IconRoom /></ToolButton>
          <ToolButton label="Markup" shortcut="Y" active={tool === "highlight" || tool === "pen" || tool === "note" || tool === "photo" || tool === "callout"} onClick={() => pickTool(tool === "highlight" || tool === "pen" || tool === "note" || tool === "photo" || tool === "callout", () => setTool("highlight"))}><IconMarkup /></ToolButton>
          <ToolButton label="Room" shortcut="R" active={tool === "room"} onClick={() => pickTool(tool === "room", () => setTool("room"))}><IconRoom /></ToolButton>
          <ToolButton label="Ortho" shortcut="O" active={orthoOn} onClick={() => setOrtho((value) => !value)}><IconOrtho /></ToolButton>
          <ToolButton label="Undo" shortcut="⌘Z" active={false} idle={past.length === 0} onClick={undo}><IconUndo /></ToolButton>
          <ToolButton label="Redo" shortcut="⇧⌘Z" active={false} idle={future.length === 0} onClick={redo}><IconRedo /></ToolButton>
        </div>
        <div className="stage">
          <div className="status-row">
            <p>{hint(tool, doorStyle, symbolKind, orthoOn, doc.feetPerSquare, snapMode, wallKind)}</p>
            <SnapPicks value={snapMode} onChange={chooseSnap} />
            <StatusPicks value={placeStatus} onChange={setPlaceStatus} />
          </div>
          {tool === "highlight" || tool === "pen" || tool === "note" || tool === "photo" || tool === "callout" ? (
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
          ) : null}
          {tool === "door" ? (
            <div className="chip-row">
              {DOOR_STYLES.map((style) => (
                <button key={style} type="button" className={doorStyle === style ? "chip on" : "chip"} onClick={() => { setDoorStyle(style); setOpeningWidth(null); }}>{DOOR_LABELS[style]}</button>
              ))}
            </div>
          ) : null}
          {groups.length > 0 ? (
            <div className="chip-row">
              {groups.map((item) => (
                <button key={item.kind} type="button" className={symbolKind === item.kind ? "chip on" : "chip"} onClick={() => setSymbolKind(item.kind)}>{item.short}</button>
              ))}
            </div>
          ) : null}
          {tool === "wall" ? (
            <>
              <div className="chip-row wall-tool-row">
                <WallKindSelect value={wallKind} assemblies={doc.wallAssemblies} onChange={setWallKind} />
                <button
                  type="button"
                  className={makeupOpen ? "chip on" : "chip"}
                  onClick={() => {
                    setMakeupOpen(true);
                    setTab("item");
                    setSelection(null);
                  }}
                >
                  Edit makeup
                </button>
                <button type="button" className="chip" onClick={() => canvasRef.current?.cancelChain()}>Finish wall</button>
              </div>
            </>
          ) : null}
          {tool === "beam" ? (
            <div className="chip-row">
              {BEAM_STYLES.map((style) => (
                <button key={style} type="button" className={beamStyle === style ? "chip on" : "chip"} onClick={() => { setBeamStyle(style); setBeamSizeText(null); }}>{BEAM_LABELS[style]}</button>
              ))}
            </div>
          ) : null}
          {tool === "stair" || tool === "landing" ? (
            <div className="chip-row">
              <button type="button" className={tool === "stair" ? "chip on" : "chip"} onClick={() => setTool("stair")}>Stair run</button>
              <button type="button" className={tool === "landing" ? "chip on" : "chip"} onClick={() => setTool("landing")}>Landing</button>
              <button type="button" className={stairDirection === "up" ? "chip on" : "chip"} onClick={() => setStairDirection("up")}>UP</button>
              <button type="button" className={stairDirection === "down" ? "chip on" : "chip"} onClick={() => setStairDirection("down")}>DOWN</button>
              {RAIL_SIDES.map((side) => (
                <button key={side} type="button" className={stairRails === side ? "chip on" : "chip"} onClick={() => setStairRails(side)}>Rails {side}</button>
              ))}
              <label className="tray-field">Width<input aria-label="Stair width" type="number" min={24} max={72} value={stairWidth} onChange={(event) => setStairWidth(Math.min(72, Math.max(24, Number(event.target.value) || 36)))} /></label>
              <label className="tray-field">Treads<input aria-label="Tread count" type="number" min={2} max={30} value={stairTreads} onChange={(event) => setStairTreads(Math.min(30, Math.max(2, Number(event.target.value) || 6)))} /></label>
              <label className="tray-field">Rise<input aria-label="Rise note" value={stairRise} onChange={(event) => setStairRise(event.target.value)} /></label>
              <label className="tray-field">Run<input aria-label="Run note" value={stairRun} onChange={(event) => setStairRun(event.target.value)} /></label>
            </div>
          ) : null}
          {tool === "floor" ? (
            <div className="chip-row">
              {FLOOR_MATERIALS.map((material) => (
                <button key={material} type="button" className={floorMaterial === material ? "chip on" : "chip"} onClick={() => setFloorMaterial(material)}>{FLOOR_LABELS[material]}</button>
              ))}
              <button type="button" className="chip" onClick={() => setFloorGrain((value) => (value + 90) % 360)}>Turn grain</button>
            </div>
          ) : null}
          {tool === "zone" ? (
            <div className="chip-row">
              {ZONE_KINDS.map((kind) => (
                <button key={kind} type="button" className={zoneKind === kind ? "chip on" : "chip"} onClick={() => setZoneKind(kind)}>{kind}</button>
              ))}
            </div>
          ) : null}
          <PlanCanvas
            ref={canvasRef}
            level={level}
            title={`${name} — ${level.name}`}
            feetPerSquare={doc.feetPerSquare}
            snapInches={snapMode}
            markupColor={markupColor}
            markupWidth={penWidth}
            highlightShape={highlightShape}
            markupNote={markupNote}
            onPhotoPlaced={openPhotoCapture}
            tool={tool}
            wallKind={wallKind}
            beamStyle={beamStyle}
            zoneKind={zoneKind}
            doorStyle={doorStyle}
            symbolKind={symbolKind}
            placeStatus={placeStatus}
            beamSizeText={beamSizeText}
            postSize={postSize}
            postFooting={postFooting}
            openingWidth={openingWidth}
            spanCallout={spanCallout}
            stairWidth={stairWidth}
            stairTreads={stairTreads}
            stairDirection={stairDirection}
            stairRails={stairRails}
            stairRise={stairRise}
            stairRun={stairRun}
            floorMaterial={floorMaterial}
            floorGrain={floorGrain}
            underlays={doc.underlay ? doc.levels.filter((item) => item.id !== level.id && item.visible && item.stack === level.stack && item.order < level.order) : []}
            layers={doc.layers}
            wallAssemblies={doc.wallAssemblies}
            ortho={orthoOn}
            selection={selection}
            onSelect={setSelection}
            onBegin={() => {
              gestureBefore.current = structuredClone(docRef.current);
            }}
            onPreview={(nextLevel) => {
              const next = {
                ...docRef.current,
                levels: docRef.current.levels.map((item) => (item.id === nextLevel.id ? nextLevel : item)),
              };
              writeDoc(next);
            }}
            onEnd={() => {
              const before = gestureBefore.current;
              gestureBefore.current = null;
              writeDoc(refreshScope(docRef.current));
              if (before && JSON.stringify(before) !== JSON.stringify(docRef.current)) pushHistory(before);
            }}
          >
            <details className="pin-index">
              <summary>Notes & photos</summary>
              <ul>
                {level.notes.length + level.photos.length === 0 ? <li>None on this sheet.</li> : null}
                {level.notes.map((note) => (
                  <li key={note.id}>
                    <button type="button" onClick={() => focusPin({ type: "note", id: note.id }, note.x, note.y)}>
                      N{note.n} {note.title || "Note"}
                    </button>
                  </li>
                ))}
                {level.photos.map((photo) => (
                  <li key={photo.id}>
                    <button type="button" onClick={() => focusPin({ type: "photo", id: photo.id }, photo.x, photo.y)}>
                      P{photo.n} {photo.caption || "Photo"}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          </PlanCanvas>
          <div className="level-bar">
            {doc.levels.map((sheet) => (
              <button key={sheet.id} type="button" className={sheet.id === level.id ? "chip on" : "chip"} onClick={() => { setSelection(null); writeDoc({ ...docRef.current, activeLevelId: sheet.id }); }}>
                {sheet.name}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              onClick={() => {
                const sheet = blankLevel(doc.levels.length === 1 ? "Deck" : "Sheet");
                const before = structuredClone(docRef.current);
                writeDoc({ ...docRef.current, activeLevelId: sheet.id, levels: [...docRef.current.levels, sheet] });
                pushHistory(before);
              }}
            >
              Add sheet
            </button>
          </div>
          <div className="zoom-bar">
            <button type="button" className="icon-btn" aria-label="Zoom out" onClick={() => canvasRef.current?.zoom(1 / 1.15)}>−</button>
            <button type="button" className="icon-btn" aria-label="Fit sheet" onClick={() => canvasRef.current?.fit()}><IconFit /></button>
            <button type="button" className="icon-btn" aria-label="Zoom in" onClick={() => canvasRef.current?.zoom(1.15)}>+</button>
          </div>
        </div>
        <aside className={`side panel-${phonePanel} ${trayOpen ? "tray-open" : "tray-shut"} ${phoneMenu === "layers" ? "" : "show-form"}`}>
          <PhoneDock title={trayTitle} open={trayOpen} onToggle={() => setTrayOpen((open) => !open)}>
            <SnapPicks value={snapMode} onChange={chooseSnap} />
            <div className="chip-row sheet-row">
              {doc.levels.map((sheet) => (
                <button key={sheet.id} type="button" className={sheet.id === level.id ? "chip on" : "chip"} onClick={() => { setSelection(null); writeDoc({ ...docRef.current, activeLevelId: sheet.id }); }}>
                  {sheet.name}
                </button>
              ))}
              <button
                type="button"
                className="chip"
                onClick={() => {
                  const sheet = blankLevel(doc.levels.length === 1 ? "Deck" : "Sheet");
                  const before = structuredClone(docRef.current);
                  writeDoc({ ...docRef.current, activeLevelId: sheet.id, levels: [...docRef.current.levels, sheet] });
                  pushHistory(before);
                }}
              >
                Add sheet
              </button>
            </div>
            {phonePanel === "item" ? (
              <div className="phone-tray-body">
                <div className="chip-row">
                  <button type="button" className="chip" onClick={() => setPhonePanel("tool")}>Tool options</button>
                </div>
                <Inspector
                  level={level}
                  selection={selection}
                  onCommit={commitLevel}
                  onLive={liveLevel}
                  onBlurEdit={endEdit}
                  onDelete={removeSelection}
                  projectId={initial.id}
                  wallAssemblies={doc.wallAssemblies}
                  onWallAssemblies={(wallAssemblies) => commitDoc((draft) => { draft.wallAssemblies = wallAssemblies; })}
                  wallKind={wallKind}
                  showWallMakeup={tool === "wall" || makeupOpen}
                  onAddToScope={(input) => {
                    const before = structuredClone(docRef.current);
                    const item: ScopeItem = {
                      id: uid("scope"),
                      origin: "manual",
                      suggestionKey: null,
                      category: (input.category || "Other") as ScopeItem["category"],
                      description: input.description,
                      quantity: 1,
                      unit: "lot",
                      location: level.name,
                      notes: input.notes,
                      done: false,
                      levelId: level.id,
                    };
                    writeDoc({ ...docRef.current, scope: [...docRef.current.scope, item] });
                    pushHistory(before);
                    setTab("scope");
                    setPhoneMenu("scope");
                    setMenuOpen(true);
                  }}
                />
              </div>
            ) : null}
            {phonePanel === "tool" ? (
              <PhoneToolPanel
                tool={tool}
                setTool={setTool}
                wallKind={wallKind}
                setWallKind={setWallKind}
                wallAssemblies={doc.wallAssemblies}
                onWallAssemblies={(wallAssemblies) => commitDoc((draft) => { draft.wallAssemblies = wallAssemblies; })}
                finishWall={() => canvasRef.current?.cancelChain()}
                beamStyle={beamStyle}
                setBeamStyle={setBeamStyle}
                beamSizeText={beamSizeText}
                setBeamSizeText={setBeamSizeText}
                postSize={postSize}
                setPostSize={setPostSize}
                postFooting={postFooting}
                setPostFooting={setPostFooting}
                zoneKind={zoneKind}
                setZoneKind={setZoneKind}
                doorStyle={doorStyle}
                setDoorStyle={setDoorStyle}
                openingWidth={openingWidth}
                setOpeningWidth={setOpeningWidth}
                symbolKind={symbolKind}
                setSymbolKind={setSymbolKind}
                spanCallout={spanCallout}
                setSpanCallout={setSpanCallout}
                stairWidth={stairWidth}
                setStairWidth={setStairWidth}
                stairTreads={stairTreads}
                setStairTreads={setStairTreads}
                stairDirection={stairDirection}
                setStairDirection={setStairDirection}
                stairRails={stairRails}
                setStairRails={setStairRails}
                stairRise={stairRise}
                setStairRise={setStairRise}
                stairRun={stairRun}
                setStairRun={setStairRun}
                floorMaterial={floorMaterial}
                setFloorMaterial={setFloorMaterial}
                floorGrain={floorGrain}
                setFloorGrain={setFloorGrain}
                placeStatus={placeStatus}
                setPlaceStatus={setPlaceStatus}
                orthoOn={orthoOn}
                toggleOrtho={() => setOrtho((value) => !value)}
                level={level}
                onFocusPin={focusPin}
                markupColor={markupColor}
                setMarkupColor={setMarkupColor}
                highlightShape={highlightShape}
                setHighlightShape={setHighlightShape}
                penWidth={penWidth}
                setPenWidth={setPenWidth}
                markupNote={markupNote}
                setMarkupNote={setMarkupNote}
              />
            ) : null}
          </PhoneDock>
          <div className="desktop-panel">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "job"} className={tab === "job" ? "on" : ""} onClick={() => setTab("job")}>Job</button>
            <button type="button" role="tab" aria-selected={tab === "item"} className={tab === "item" ? "on" : ""} onClick={() => setTab("item")}>Item</button>
            <button type="button" role="tab" aria-selected={tab === "scope"} className={tab === "scope" ? "on" : ""} onClick={() => setTab("scope")}>Scope</button>
          </div>
          {tab === "job" ? (
            <div className="job-form">
              <label>Client name<input value={clientName} onChange={(event) => { const value = event.target.value; setClientName(value); setName(value.trim() || "New project"); setDirty(true); }} /></label>
              <label>Phone number<input type="tel" value={clientPhone} onChange={(event) => { setClientPhone(event.target.value); setDirty(true); }} /></label>
              <label>Email<input type="email" value={clientEmail} onChange={(event) => { setClientEmail(event.target.value); setDirty(true); }} /></label>
              <label>Address<input value={jobAddress} onChange={(event) => { setJobAddress(event.target.value); setDirty(true); }} /></label>
              <label>Blueprint notes<textarea rows={4} value={notes} onChange={(event) => { setNotes(event.target.value); setDirty(true); }} /></label>
              <label>
                Sheet name
                <input
                  value={level.name}
                  onChange={(event) => liveLevel((draft) => { draft.name = event.target.value; })}
                  onBlur={endEdit}
                />
              </label>
              <label>
                Sheet
                <select value={level.sheet} onChange={(event) => commitLevel((draft) => { draft.sheet = event.target.value === "deck" ? "deck" : "floor"; })}>
                  <option value="floor">Floor plan</option>
                  <option value="deck">Deck</option>
                </select>
              </label>
              <label>
                1 square =
                <select
                  value={String(doc.feetPerSquare)}
                  onChange={(event) => {
                    const before = structuredClone(docRef.current);
                    writeDoc({ ...docRef.current, feetPerSquare: Number(event.target.value) });
                    pushHistory(before);
                  }}
                >
                  <option value="0.5">6 inches</option>
                  <option value="1">1 ft</option>
                  <option value="2">2 ft</option>
                  <option value="4">4 ft</option>
                </select>
              </label>
              <label>
                Snap
                <select
                  value={String(snapMode)}
                  onChange={(event) => chooseSnap(Number(event.target.value) as SnapMode)}
                >
                  <option value="6">6 inches</option>
                  <option value="1">1 inch</option>
                  <option value="0">Free</option>
                </select>
              </label>
              {doc.levels.length > 1 ? (
                <button type="button" className="btn danger" onClick={() => {
                  const before = structuredClone(docRef.current);
                  const levels = docRef.current.levels.filter((item) => item.id !== level.id);
                  writeDoc({ ...docRef.current, levels, activeLevelId: levels[0].id });
                  pushHistory(before);
                }}>Delete this sheet</button>
              ) : null}
              <details className="layer-list desktop-layers" open>
                <summary>Layers</summary>
                {LAYER_KEYS.map((key) => (
                  <label key={key} className="check-line">
                    <input
                      type="checkbox"
                      checked={doc.layers[key]}
                      onChange={(event) => {
                        const before = structuredClone(docRef.current);
                        writeDoc({ ...docRef.current, layers: { ...docRef.current.layers, [key]: event.target.checked } });
                        pushHistory(before);
                      }}
                    />
                    {LAYER_NAMES[key]}
                  </label>
                ))}
              </details>
              <p className="panel-copy">Created by {initial.createdByName}. You are {viewerName}. Projects are shared with everyone who can open this app.</p>
              <details>
                <summary>Keyboard</summary>
                <p className="panel-copy">V select, H pan, W interior wall, E exterior wall, N window, D door, A opening, M dimension, B beam, G post, J joists, T stair, Z zone, K callout, Q note, I picture, C cabinets, P plumbing, L electrical, R room, O ortho. Shift holds ortho. Arrows nudge. Delete removes the selection. ⌘Z undo, ⇧⌘Z redo.</p>
              </details>
              <p className="panel-copy">Open from Drive replaces this drawing and the client information.</p>
            </div>
          ) : null}
          {tab === "item" ? (
            <Inspector
              level={level}
              selection={selection}
              onCommit={commitLevel}
              onLive={liveLevel}
              onBlurEdit={endEdit}
              onDelete={removeSelection}
              projectId={initial.id}
              wallAssemblies={doc.wallAssemblies}
              onWallAssemblies={(wallAssemblies) => commitDoc((draft) => { draft.wallAssemblies = wallAssemblies; })}
              wallKind={wallKind}
              showWallMakeup={tool === "wall" || makeupOpen}
              onAddToScope={(input) => {
                const before = structuredClone(docRef.current);
                const item: ScopeItem = {
                  id: uid("scope"),
                  origin: "manual",
                  suggestionKey: null,
                  category: (input.category || "Other") as ScopeItem["category"],
                  description: input.description,
                  quantity: 1,
                  unit: "lot",
                  location: level.name,
                  notes: input.notes,
                  done: false,
                  levelId: level.id,
                };
                writeDoc({ ...docRef.current, scope: [...docRef.current.scope, item] });
                pushHistory(before);
                setTab("scope");
              }}
            />
          ) : null}
          {tab === "scope" ? (
            <ScopePanel
              items={doc.scope}
              levels={doc.levels}
              onReplace={replaceScope}
              onSuggest={() => replaceScope(mergeSuggestions(docRef.current.scope, suggestScope(docRef.current)), "step")}
            />
          ) : null}
          </div>
        </aside>
      </div>
      {menuOpen ? (
        <div className="menu-sheet-layer">
          <button type="button" className="menu-sheet-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div className="menu-sheet" role="dialog" aria-modal="true" aria-labelledby="menu-sheet-title">
            <div className="menu-sheet-head">
              <h2 id="menu-sheet-title">Menu</h2>
              <button type="button" className="btn" onClick={() => setMenuOpen(false)}>Close</button>
            </div>
            <div className="menu-sheet-body">
              <div className="menu-account">
                <p>Signed in as {viewerName}</p>
                <p>{viewerEmail}</p>
                <SignOutButton />
              </div>
              <p className="phone-hint">{saveLabel(saveState, dirty, updatedBy, updatedAt)}</p>
              <div className="menu-actions">
                <button type="button" className="btn primary" onClick={() => void saveToDrive()}>Save to Drive</button>
                <label className="file-btn">
                  Open from Drive
                  <input
                    type="file"
                    accept=".tscplan.json,.tscplan,.json,application/json"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void importJson(file);
                      event.target.value = "";
                    }}
                  />
                </label>
                <button type="button" className="btn" onClick={() => void copyQuote()}>{copied ? "Copied" : "Copy for quote"}</button>
                <button type="button" className="btn" onClick={() => void save().then((ok) => { if (ok) window.open(`/projects/${initial.id}/print`, "_blank", "noopener"); })}>Print</button>
                <button type="button" className="btn" onClick={() => exportSvgPng(canvasRef.current?.exportNode() ?? null, `${slugify(clientName || "plan")}.png`)}>PNG</button>
                <button type="button" className="btn" onClick={() => downloadWorkbook({ clientName, clientPhone, clientEmail, jobAddress, notes }, docRef.current)}>Excel</button>
                <button type="button" className="btn" onClick={() => void downloadClientPackage(initial.id, { clientName, clientPhone, clientEmail, jobAddress, notes }, docRef.current)}>ZIP package</button>
              </div>
              <div className="menu-tabs" role="tablist" aria-label="Menu sections">
                <button type="button" role="tab" aria-selected={phoneMenu === "job"} className={phoneMenu === "job" ? "chip on" : "chip"} onClick={() => setPhoneMenu("job")}>Job</button>
                <button type="button" role="tab" aria-selected={phoneMenu === "layers"} className={phoneMenu === "layers" ? "chip on" : "chip"} onClick={() => setPhoneMenu("layers")}>Layers</button>
                <button type="button" role="tab" aria-selected={phoneMenu === "scope"} className={phoneMenu === "scope" ? "chip on" : "chip"} onClick={() => setPhoneMenu("scope")}>Scope</button>
              </div>
              {phoneMenu === "job" ? (
                <div className="job-form menu-job">
                  <label>Client name<input value={clientName} onChange={(event) => { const value = event.target.value; setClientName(value); setName(value.trim() || "New project"); setDirty(true); }} /></label>
                  <label>Phone number<input type="tel" value={clientPhone} onChange={(event) => { setClientPhone(event.target.value); setDirty(true); }} /></label>
                  <label>Email<input type="email" value={clientEmail} onChange={(event) => { setClientEmail(event.target.value); setDirty(true); }} /></label>
                  <label>Address<input value={jobAddress} onChange={(event) => { setJobAddress(event.target.value); setDirty(true); }} /></label>
                  <label>Blueprint notes<textarea rows={4} value={notes} onChange={(event) => { setNotes(event.target.value); setDirty(true); }} /></label>
                  <label>
                    Sheet name
                    <input
                      value={level.name}
                      onChange={(event) => liveLevel((draft) => { draft.name = event.target.value; })}
                      onBlur={endEdit}
                    />
                  </label>
                  <label>
                    Sheet
                    <select value={level.sheet} onChange={(event) => commitLevel((draft) => { draft.sheet = event.target.value === "deck" ? "deck" : "floor"; })}>
                      <option value="floor">Floor plan</option>
                      <option value="deck">Deck</option>
                    </select>
                  </label>
                  <label>
                    1 square =
                    <select
                      value={String(doc.feetPerSquare)}
                      onChange={(event) => {
                        const before = structuredClone(docRef.current);
                        writeDoc({ ...docRef.current, feetPerSquare: Number(event.target.value) });
                        pushHistory(before);
                      }}
                    >
                      <option value="0.5">6 inches</option>
                      <option value="1">1 ft</option>
                      <option value="2">2 ft</option>
                      <option value="4">4 ft</option>
                    </select>
                  </label>
                  <label>
                    Snap
                    <select
                      value={String(snapMode)}
                      onChange={(event) => chooseSnap(Number(event.target.value) as SnapMode)}
                    >
                      <option value="6">6 inches</option>
                      <option value="1">1 inch</option>
                      <option value="0">Free</option>
                    </select>
                  </label>
                </div>
              ) : null}
              {phoneMenu === "layers" ? (
                <div className="layer-list menu-layers">
                  {LAYER_KEYS.map((key) => (
                    <label key={key} className="check-line">
                      <input
                        type="checkbox"
                        checked={doc.layers[key]}
                        onChange={(event) => {
                          const before = structuredClone(docRef.current);
                          writeDoc({ ...docRef.current, layers: { ...docRef.current.layers, [key]: event.target.checked } });
                          pushHistory(before);
                        }}
                      />
                      {LAYER_NAMES[key]}
                    </label>
                  ))}
                </div>
              ) : null}
              {phoneMenu === "scope" ? (
                <ScopePanel
                  items={doc.scope}
                  levels={doc.levels}
                  onReplace={replaceScope}
                  onSuggest={() => replaceScope(mergeSuggestions(docRef.current.scope, suggestScope(docRef.current)), "step")}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      {toolNotice ? <p className="tool-toast" role="status">{toolNotice}</p> : null}
    </div>
  );
}

function ToolButton({
  label,
  shortcut,
  active,
  disabled,
  idle,
  onClick,
  children,
}: {
  label: string;
  shortcut?: string;
  active: boolean;
  disabled?: boolean;
  idle?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`${active ? "tool on" : "tool"}${idle ? " idle" : ""}`} aria-pressed={active} aria-label={shortcut ? `${label} (${shortcut})` : label} title={idle ? `Nothing to ${label.toLowerCase()} yet` : shortcut ? `${label} (${shortcut})` : label} disabled={disabled} onClick={onClick}>
      {children}
      <span>{label}</span>
    </button>
  );
}

const LAYER_NAMES: Record<LayerKey, string> = {
  walls: "Walls",
  structure: "Framing & structure",
  dimensions: "Dimensions",
  openings: "Doors & windows",
  cabinets: "Cabinets",
  plumbing: "Plumbing",
  electrical: "Electrical",
  labels: "Room labels",
  notes: "Notes & photos",
};

function hint(tool: DrawTool, doorStyle: DoorStyle, symbolKind: SymbolKind, orthoOn: boolean, feet: number, snap: number, wallKind: WallKind): string {
  const scale = feet === 0.5 ? "6 in" : feet === 1 ? "1 ft" : `${feet} ft`;
  const snapLabel = snap <= 0 ? "free" : snap === 1 ? "1 in" : `${snap} in`;
  const action =
    tool === "select" ? "Select, then drag."
    : tool === "pan" ? "Drag to move the sheet."
    : tool === "wall" ? `Drag ${WALL_LABELS[wallKind].toLowerCase()} to length, or tap corners.`
    : tool === "window" ? "Tap a wall to set a window."
    : tool === "door" ? `Tap a wall to set a ${DOOR_LABELS[doorStyle].toLowerCase()}.`
    : tool === "cased" ? "Tap a wall for a cased opening."
    : tool === "dimension" ? "Tap two points for a dimension."
    : tool === "beam" ? "Drag a beam to length, or tap two points."
    : tool === "note" ? "Tap the sheet to drop a numbered note."
    : tool === "photo" ? "Tap the sheet to drop a photo pin."
    : tool === "highlight" ? "Drag a highlight strip or box."
    : tool === "pen" ? "Drag to draw with the pen."
    : tool === "callout" ? "Tap the sheet to place a callout."
    : tool === "room" ? "Drag a rectangle where walls do not close."
    : tool === "zone" ? "Drag a deck, porch, or slab."
    : tool === "stair" ? "Drag a stair run to length."
    : tool === "floor" ? "Drag a flooring rectangle, or tap a polygon."
    : tool === "landing" ? "Drag a landing, or tap to place one."
    : tool === "post" ? "Tap to place a post."
    : tool === "span" ? "Tap to place a joist arrow."
    : `Tap to place ${symbolKind.replaceAll("-", " ")}.`;
  return `${action} Ortho ${orthoOn ? "on" : "off"}. Snap ${snapLabel}. 1 square = ${scale}.`;
}

async function uploadCapturedPhotos(projectId: string, files: File[]): Promise<string[]> {
  const ids: string[] = [];
  for (const file of files.slice(0, 8)) {
    const dataUrl = await compressCapturedPhoto(file);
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

function compressCapturedPhoto(file: File): Promise<string> {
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

function shortSave(state: SaveState, dirty: boolean): string {
  if (state === "saving") return "Saving";
  if (state === "error") return "Retry";
  if (state === "conflict") return "Conflict";
  if (dirty) return "Unsaved";
  return "Saved";
}

function saveLabel(state: SaveState, dirty: boolean, name: string, when: string): string {
  if (state === "saving") return "Saving…";
  if (state === "error") return "Could not save. It will retry.";
  if (state === "conflict") return "Someone else saved.";
  if (dirty) return "Waiting to save…";
  return `Saved ${formatWhen(when)} · ${name}`;
}
