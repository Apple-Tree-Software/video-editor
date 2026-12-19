# Changelog

## 0.7.1
- **A later clip plays and exports with its picture.** Playing (and so exporting) now loads the media of the clips showing
  or starting within two seconds as it goes (`clipsToLoad` in the core), each ready at its first picture. Before, only the
  clips near the playhead when Play was pressed had media, so a clip further along (the second half of a split, the next
  shot) played and exported as black and silent.
- Effect strengths from 0 to 1 (black and white, warm tone, invert) read as percentages ("Warm tone: 40%"), like the rest.

## 0.7.0
- **Fonts as files.** `FontChoice.faces` (`{ url, weight?, style? }[]`): the editor registers one FontFace per same-origin file
  under the first family of `family` (the stack's font library declares `bf-<slug>`), loads it when a title first uses it and
  before every export (`fontsReady`), so preview and export draw with the same files. A host that loads its own stylesheet needs
  nothing new. New helpers `fontFaceRequests` and `primaryFamily`; addresses are quoted into `url("...")`.

## 0.6.0
- **Drawing over the preview.** `stageOverlay?: (frame: StageFrame) => ReactNode` (and
  `onStageFrame?: (frame, layer) => void`) on `<VideoEditor>`: a layer kept exactly over the
  displayed picture (not the letterbox) by a `ResizeObserver` and on project size changes; it ignores
  the pointer unless a child opts in (`ve-stage__interactive`); placed through the CSSOM, so it works
  under a strict CSP. The web component moves `slot="stage-overlay"` children into it, exposes
  `stageOverlayLayer` and `stageFrame`, and fires `ve-stage-frame`.
- **`applyProject(project, { asUndoStep, label })`** on the handle and the web component: changes the
  open project (title, size, frame rate, timeline) in place, as one undo step (default) or clearing
  the history. Keeps the playhead (clamped), zoom and selection; saves like any edit.
- The title, size and frame rate now live in the editor's state (`EditorState.meta`, the `meta` and
  `apply` actions); history entries are `HistoryEntry` objects (`{ timeline, meta?, label? }`), not
  bare timelines. Undo and Redo show the step's label as a tooltip (`undoNamed`, `redoNamed`).
- `containRect` in the core: where a picture shows when fitted into a box.
- The README says plainly that export runs in real time and needs the tab in the foreground.
- A browser check (`npm run browser-check`, `demo/`) under a strict CSP; vitest 5.1.2 (npm audit clean).
- Releases are tagged from now on; v0.1.0 to v0.5.4 were tagged afterwards (see docs/decisions.md).

## 0.5.4
- The preview's surround is dark grey, not black, so the video frame's edges always show (a picture
  fitted into a frame of another shape has visible black bars inside the frame, not everywhere).
- Placement has **Fit** (all of the picture shows) and **Fill the frame** (it covers the frame, edges
  cut); the size slider goes up to 4×. A file's size is always read when it is added, or read from the
  file when an older project lacks it.
- Reviewing a file fits it whole into the screen, whatever its size (a 720p or larger file was cut off).
- Selecting a clip, or changing its settings, leaves the review and shows the timeline again.

## 0.5.3
- Reviewing a library file has its own transport, like the timeline's: to start, back and forward a
  second (Shift: five), play and pause, a position slider with the time, and sound on or off; Space
  plays and pauses, the arrow keys step, Escape goes back. Clicking the picture plays or pauses.
- Fixed: the timeline's transport stayed on show (doing nothing) while a file was reviewed.

## 0.5.2
- Insert or replace now sits in the timeline toolbar, beside Snap (it was above the media tabs). The
  timeline's settings (insert or replace, Snap, Zoom, help) keep together at the right and wrap as one.

## 0.5.1
- Zooming the timeline keeps the playhead in the middle of the visible part, instead of drifting to the start.

## 0.5.0
- **Titles**: fonts (`options.text.fonts`, the host loads them; the system fonts by default), colour
  swatches (`options.text.colours`, plus any colour), capitals, letter and line spacing, an outline,
  a soft or hard shadow or a glow, a box with its own opacity and rounded corners.
- **Title animations**: comes in and goes out (fade, rise, drop, slide, pop, zoom, bounce, blur,
  wipe, typewriter, word by word), each with its own length, the same in the preview and the export.
- **Text tab**: ready-made styles (`options.text.presets`, `TextPreset`), grouped professional,
  social and fun, drawn in their own look. Drag one onto the timeline to add a title there or onto a
  title to restyle it; choose one to add it at the playhead.
- **Move things on the preview**: drag a title or picture; with Snap on it settles on the centre
  lines (guides show). Quick places (top, middle, lower third, bottom, left, centre, right).
- **Playhead**: drag it from the ruler or the line (one seek per frame); a slider for the keyboard
  (arrows, Shift, Page Up/Down to the previous or next edge, Home, End).
- **Snap on/off** (timeline toolbar): on, the playhead, moved clips and drops settle exactly on the
  nearest clip start, end or join; off, they stay exactly where they are let go.
- **Insert or replace** (`core/edits.ts`): insert opens a gap (splitting a clip it lands in) and moves
  what follows along; replace swaps the clip there for the new media, keeping its place, length and
  settings. Applies to drops and to Add.
- **Library tiles**: choosing one shows it in the preview to look at or listen to; its Add button puts
  it on the timeline at the playhead; dragging places it.
- Timeline schema: new optional `text` fields (`font`, `uppercase`, `letter_spacing`, `line_height`,
  `outline`, `shadow`, `shadow_color`, `box_opacity`, `box_radius`, `animation`). Older timelines
  draw exactly as before.

## 0.4.0
- **Media on tabs**: Project, Library, Upload, Record and Effects. Recording is a tab of its own (it
  carries on while you look at another tab). Upload also takes files dropped onto it.
- **The library in place**: a new `adapter.listMedia(kinds)` lists the host's files (`LibraryItem`:
  `group`, `groupNote`, `thumbnailUrl`) as tiles inside the editor, so no separate window is needed.
  `libraryKey` lists them again. `pickMedia` still works for hosts without `listMedia`.
- **Drag and drop onto the timeline**: library tiles and the project's files land on the track and at
  the time where they are dropped (snapped like a moved clip), with a marker showing where. Choosing a
  tile instead adds it at the playhead.
- **Looks and transitions** (`core/styles.ts`): ready-made looks (black and white, warm, vivid, bright,
  moody, faded film, soft focus) and fades (in, out, both, dip through black at a cut), dropped onto a
  clip or applied to the selected one. They are made of a clip's existing effects and fades, so the
  timeline schema is unchanged.
- `barStart`: content at the start of the top bar, before the title (for example a link back to the
  host's list of videos), so hosts need not spend a row above the editor on it.
- The media column is a little wider (`--ve-media-side`, default `clamp(16.5rem, 22vw, 21rem)`) so its tabs fit on one row.
- `probeUrl(url, kind)`: length and size of a file the host holds (used for library files of unknown length).

## 0.3.0
- **Workspace layout** (default, `options.layout: "workspace"`), like a desktop video editor: a slim top
  bar (title edited in place, picture size and frame rate in a popover, undo/redo, saving, Export), then
  media, preview and clip settings side by side with the timeline across the bottom. The workspace is the
  host's height (`--ve-height`; timeline `--ve-timeline-height`, side columns `--ve-side`) and each part
  scrolls on its own, so selecting a clip or opening a section never moves the others. Narrow screens
  stack the parts (preview, timeline, media, settings). `layout: "stacked"` keeps one column.
- The preview fills its area without cropping; the position slider sits in the transport bar.
- Export opens over the workspace and stays mounted while it runs.
- Recording folds away in the media panel; the timeline's help is behind "How to edit".
- Transport: icon buttons for to-start, back and forward (their words are the buttons' labels and tooltips).
- Shorter timeline tool words (`Split`, `Delete`, `Delete + close gap`, `Close gaps`, `+ Video track`, `+ Audio track`), each with a tooltip (`*Help` labels).
- New labels: `projectBar`, `videoSettings`, `fps`, `history`, `export`, `close`, `howToEdit`, and the `*Help` tooltips.

## 0.2.1
- CSS: form controls never wider than their panel (the file input overflowed the media panel); the editor sets its own `box-sizing`, so it lays out the same in any host.

## 0.2.0
- `MediaRef.url`: a direct URL to play a file, used instead of `mediaUrl` (for a just-made export the host is still processing).
- The editor follows a changed `existingExport` (a host that finishes the video on its server can show the processed file).
- `prepare` script: installing from git builds the package.
- CSS: `align-items: flex-end` instead of `end` (wider support).

## 0.1.0
- Initial version.
