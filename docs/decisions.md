# Decisions

Choices made in this package that are not obvious from the code. Newest last.

1. **Release tags were added afterwards (0.6.0).** Versions 0.1.0 to 0.5.3 are tagged on the commit
   that set `package.json`'s version (each commit is named after its version). **v0.5.4 is on
   `5cf222a`**, not the bump commit `999c113`: the 0.5.4 build the apps vendor (Frame's
   `static/vendor/video-editor/element.js` is minified and has no `process.env`) was made after
   `5cf222a`, which defined `process.env.NODE_ENV` and minified `element.js`; `999c113` builds an
   `element.js` that fails in a plain page. The commits after it (`8b566f4`, `5dfef41`) only remove
   hosted CI and change the README. From 0.6.0 every release is tagged when it is made.
2. **The overlay layer is the picture, not the stage.** `stageOverlay` renders into a layer the size
   and place of the displayed picture, so a host's percentages are fractions of the picture and no
   letterbox maths is needed. `StageFrame.rect` is therefore always at x = 0, y = 0; it is kept as a
   rect so the shape can grow (an overlay box larger than the picture) without a breaking change.
   `scale` is CSS px per project pixel, also set as `--ve-stage-scale` on the layer.
3. **Measured with a ResizeObserver** on the screen and the canvas, plus a layout effect when the
   project's size changes (that changes the canvas's drawing size, not its box). No polling. While a
   file is reviewed the screen is hidden; the last frame is kept and the layer hides with the screen.
4. **Placed through the CSSOM** (`style.setProperty`), like the editor's other sizes, so a strict CSP
   with `style-src 'self'` allows it. The browser check runs under such a policy and fails on any
   violation.
5. **Pointer events off by default**, so dragging titles on the stage works through the overlay; a
   child opts in with `pointer-events: auto` or `.ve-stage__interactive`. The layer sits under the
   snap guides (z-index 1 and 2).
6. **The web component's overlay is a slot-like convention**, not a shadow-DOM slot: the element
   renders in the light DOM and React replaces its children, so `slot="stage-overlay"` children are
   taken out when it connects and moved into the layer; `stageOverlayLayer` takes content added later,
   and `ve-stage-frame` gives the numbers. A render-function property was not offered: a non-React
   host cannot return React nodes.
7. **`applyProject` name and options shape are shared with the image and audio editors**:
   `applyProject(project, { asUndoStep?: boolean; label?: string }): Promise<void>`. It resolves once
   the editor has rendered the new project, and rejects (changing nothing) when the width, height or
   frame rate is not a positive number. The open project's `id` is kept: `applyProject` changes the
   content of the project being edited, not which stored project it is.
8. **Title, size and frame rate moved into the reducer** (`EditorState.meta`) so that an applied
   project is undone exactly, settings included. History entries became `{ timeline, meta?, label? }`;
   `meta` is recorded only by an `apply` step that changed the settings, so undoing a clip edit never
   undoes a rename. Changing the settings in the editor stays a saved change that is not an undo step,
   as before 0.6.0 (typing a title is not a series of undo steps).
9. **The playhead is clamped to the new end** when an applied project is shorter, the zoom is left
   alone and the selection is kept where the clip id still exists, as with any edit.
10. **vitest 3.2.7 → 5.1.2** to clear `npm audit` (critical advisories in vite and tinypool via
    vitest 3), matching the image editor and social kit.
