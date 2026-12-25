# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js (App Router) on Grok Build private hosting, with the platform Postgres database and the generated app-identity helper. Chosen because projects must persist across devices for a signed-in crew, and the host already supplies sign-in.

Inferred from the brief: the request required server persistence, Grok Bot sign-in via the app identity helper, and a private publish. It did not name a framework.

## Users

Chris, owner of Thomas Street Construction LLC, draws during a walkthrough or back at a desk and hands the result to his assistant to build a quote. Crew leads open the same projects on their own devices. Inferred role for the assistant: reads the export, does not need a separate estimating tool here.

## Product Purpose

TSC Plan Sketch is a 2D floor-plan drafting tool for residential jobs, in the spirit of a Chief Architect floor plan view, plus a scope-of-work list that can be printed or pasted into a chat. Success means Chris can draft walls, structure, openings, and fixtures to scale, pin notes and jobsite photos on the sheet, generate and edit a scope, reload and still have it, then print and copy the text. It stays in 2D. It has no prices.

## Positioning

The drawing and the scope list are one project. Scope lines can be suggested from the sketch (wall lengths, openings, fixtures, cabinets, room area) and then edited by hand. Pricing happens later, outside this app.

## Operating Context

Residential construction in Wayland and Grand Rapids, Michigan: decks, remodeling, framing, interior work, cabinets, tile. Used on a laptop and on a tablet or phone, often one-handed, sometimes with dirty gloves nearby, so targets stay large. Plans are shared company sketches, not private notes.

## Capabilities and Constraints

- Projects have a client name, job address, date, and notes. Create, rename, duplicate, delete. Record who created and who last edited.
- Data is stored on the server for everyone who can open the app. No separate login. The host gate is the only sign-in.
- Grid is zoomable and pannable. Default scale is 1 square = 1 ft, with 6 inch snapping. Scale is configurable. Live dimensions and wall labels are in feet and inches.
- Multiple sheets per project (for example Basement, Main, Deck).
- Wall types drawn to scale: exterior 2×6 and 2×4, interior, half wall, hatched foundation and retaining, deck railing, and dashed room dividers. Snap. Orthogonal lock via Shift or a touch toggle.
- Structure: beams and headers with a size callout, posts and columns with an optional footing, joist direction arrows, stairs and landings, deck/porch/slab zones, cased openings, and callout markers.
- Automatic dimension strings and a manual point-to-point dimension. Room labels show size and area.
- Layer visibility for walls, structure, dimensions, openings, cabinets, plumbing, electrical, room labels, and notes.
- Numbered note pins and photo pins on the sheet. Photos upload from the device, are stored on the server, and print in a field-notes appendix.
- Select, move, edit length, delete.
- Room names with area for a closed room, plus a manual rectangle when the walls do not close.
- Symbols that can snap to walls: windows; doors (interior, exterior, sliding, pocket, bifold, garage) with width and swing; cabinets (base, upper, tall/pantry, island, vanity) with width and depth; plumbing (sink, toilet, tub, shower, water heater, hose bib, washer box, supply, drain); electrical (outlet, GFCI, 220V, switch, 3-way, light, recessed light, fan, panel, smoke/CO). Optional note. Status new, existing, remove, or relocate, color-coded.
- Scope lines: trade, description, quantity, unit (ea, LF, SF, hr, lot), location, notes. Reorder and check off. One action refreshes suggestions from the drawing. No pricing fields.
- Print/PDF view, copy-for-quote plain text, JSON export/import, PNG of the drawing.
- Undo, redo, autosave, desktop keyboard shortcuts.
- No licensing claims anywhere.
- A sample kitchen and bath remodel ships with the app.

## Brand Commitments

The product name is TSC Plan Sketch. The header carries the words Thomas Street Construction. The company is Thomas Street Construction LLC. The drawing is a light architectural sheet with line weights, hatches, and dimension strings. The toolbars, palettes, and inspector stay dark navy with a brass accent, and touch targets stay large.

## Evidence on Hand

No logo file, photo, or real client list was provided. The Henderson kitchen and bath project is synthetic sample data, labeled as a sample in the project notes. Do not invent license numbers, prices, reviews, or real client identities.

## Product Principles

- A walkthrough sketch should be drawable in a few taps, then readable by someone who was not in the room.
- The plan records what is there and what will change. It does not pretend to be a permit set.
- Scope is a list a person edits. The drawing can fill it in; it does not own the final wording.
- Shared job files beat personal scratch copies. The server is the record, and the name on the edit is part of the record.
- Nothing on the page is a price and nothing on the page is a license.

## Accessibility & Inclusion

Large touch targets, keyboard use on a desktop, and text that stays readable on the paper sheet and on the dark chrome. Inferred from the request that the app must work on a laptop and on a touch tablet or phone. No other formal standard was named.
