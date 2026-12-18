# @boxkutter/video-editor

An embeddable browser video editor. Record from the camera, screen or microphone, or upload media; trim, crop, split, align, fade, add titles and effects; arrange clips on a multi-track timeline; make a finished video. Every feature is an option, every word can be changed, and the look comes from CSS variables, so it can sit inside your own application.

- **Editing and rendering run in the browser.** Nothing is sent anywhere except through *your* adapter. No server-side transcoding, no third-party service.
- **You supply storage** through a small adapter (`mediaUrl`, `uploadMedia`, `saveProject`, `uploadExport`).
- **Three ways in:** a framework-free core, a React component, and a `<video-editor>` web component for everything else (Vue, Angular, Svelte, plain HTML, Capacitor/Ionic shells).
- **Accessible:** every drag has a typed or button equivalent; keyboard, screen-reader labels, live status (WCAG 2.2 AA aimed).

Browsers: current Chrome, Edge, Firefox. Safari cannot yet make the finished video (no canvas filters or WebM recording); the editor says so.

> **Export runs in real time.** The finished video (WebM, recorded with `MediaRecorder` from the
> preview canvas) takes as long to make as the video lasts, and the tab must stay **open, visible and
> in the foreground** for the whole export: a hidden or backgrounded tab slows or stops the browser's
> drawing, and the recording is spoilt. A ten-minute video takes ten minutes. Long videos are better
> rendered on a server from the saved project (`schema/timeline.schema.json`).

## Install

It is not published to a registry: apps in the stack vendor a build of a release tag (`vX.Y.Z`; current 0.7.0).

- **A bundled app** (React, Next.js): `npm pack` at the tag, put the tarball in the app's `vendor/` and depend on
  `"@boxkutter/video-editor": "file:vendor/boxkutter-video-editor-0.7.0.tgz"`. Or install from the repository
  (`npm install github:Apple-Tree-Software/video-editor#v0.7.0`; the `prepare` script builds it).
- **A server-rendered app**: copy `element.js` and `styles.css` from `dist/` unchanged into `server/app/web/static/vendor/video-editor/`, with a `README.md` there
  naming the version, tag and commit.

Used by Frame (the in-browser editor, a copy of 0.6.0) and Pulse and the social kit (tarball 0.7.0).

React is an optional peer dependency (needed only for `/react`).

## React

```tsx
import { VideoEditor } from "@boxkutter/video-editor/react";
import "@boxkutter/video-editor/styles.css";

<VideoEditor
  project={{ title: "Induction", width: 1280, height: 720, fps: 30, timeline: { assets: [], tracks: [] } }}
  adapter={{
    mediaUrl: (asset) => `/media/${asset.ref}`,                       // must support Range requests
    uploadMedia: async (file, kind, onProgress) => ({ ref: await myUpload(file, onProgress), kind }),
    saveProject: async (project) => { await myApi.save(project); },
    uploadExport: async (file, onProgress) => ({ ref: await myUpload(file, onProgress), kind: "video" }),
    onExported: (media) => myApi.attachToCourse(media.ref),
  }}
  options={{ features: { record: { screen: false }, effects: ["grayscale", "blur"], titles: true } }}
  labels={{ play: "Lecture" }}
/>
```

## Web component (no framework)

```html
<script type="module">
  import "@boxkutter/video-editor/element";
  const el = document.querySelector("video-editor");
  el.adapter = { mediaUrl, uploadMedia, saveProject, uploadExport };
  el.project = { title: "Demo", width: 1280, height: 720, fps: 30, timeline: { assets: [], tracks: [] } };
  el.options = { features: { library: false } };
  el.addEventListener("ve-change", (e) => console.log(e.detail));    // the project
</script>
<video-editor></video-editor>
```

Set properties, not attributes. It renders in the light DOM so your CSS variables and `styles.css` apply normally.

| Member | |
|---|---|
| `adapter`, `project`, `options`, `labels` | Properties. Setting `project` opens it afresh (new history). |
| `getProject(): Project \| null` | The project as it is now. |
| `save(): Promise<void>` | Save now through the adapter. |
| `applyProject(project: Project, options?: { asUndoStep?: boolean; label?: string }): Promise<void>` | Change the open project in place (see [Changing the open project](#changing-the-open-project)). |
| `stageOverlayLayer: HTMLElement \| null` | The layer over the preview's picture; append your own overlay content to it. |
| `stageFrame: StageFrame \| null` | Where the picture is now. |
| children with `slot="stage-overlay"` | Moved into the overlay layer when the element connects. |
| event `ve-change` | `detail`: the project, after every change. |
| event `ve-stage-frame` | `detail`: a `StageFrame`, whenever the picture moves or changes size. |

## Core (any UI)

`@boxkutter/video-editor` exports the timeline model and operations (`addAssetClip`, `splitClip`, `trimStart`, `moveClip`, `alignClip`, `setEffect`, …), the undo state (`reduce`), the player/renderer (`VideoEngine`), recording (`openCapture`, `Recorder`), configuration (`resolveConfig`) and labels. Build any interface on it. The project data is described by `schema/timeline.schema.json`, so native apps and server-side renderers can read and write the same projects.

## Mobile

- **Capacitor, Ionic, Cordova, PWA, WebView shells:** use the web component or React component. Grant the shell camera and microphone permission. Screen recording needs a browser that offers `getDisplayMedia`; turn it off elsewhere with `features.record.screen: false`.
- **React Native, Flutter, native:** use the timeline schema and the core's rules as the shared format. A native UI and a native recorder/renderer implement the same data; the web editor can open projects they make and the reverse. A native adapter is not included.

## The adapter

| Function | Needed for | Notes |
|---|---|---|
| `mediaUrl(asset)` | everything | A URL the browser can play. Same origin, or CORS-enabled with `options.crossOrigin: "anonymous"`. Must support `Range`. |
| `uploadMedia(file, kind, onProgress)` | upload, recording | Return `{ ref, kind }`. Throw to refuse; the message is shown. Missing: upload and recording are off. |
| `uploadExport(file, onProgress, project)` | making the video | Missing: no export. Return a `MediaRef`; give it a `url` (for example `URL.createObjectURL(file)`) when your server still has to process the file, then pass the processed file as `existingExport` once it exists. |
| `saveProject(project)` | autosave, Save | Missing: no saving UI. |
| `pickMedia(kinds)` | `features.library` | Your own media library. |
| `onChange`, `onExported`, `onError` | | Hooks for your app. |

## Options

Pass only what differs from the defaults (`DEFAULT_CONFIG`).

```ts
options={{
  features: {
    upload: true | { kinds: ["video","audio"], accept: "video/mp4" },
    record: true | { camera: true, screen: false, microphone: true },
    library, split, trim, crop: true | { presets: [["Banner", 3]] },
    speed, fades, volume, placement,
    effects: true | ["grayscale", "blur"],
    titles, tracks, arrange, history, zoom, export,
    preview, mediaPanel, inspector, projectBar,
  },
  limits: { maxDurationMs, maxTracks, maxClips, maxAssets, maxUploadBytes },
  canvas: { width, height, fps, sizes: [...], fpsChoices: [...] },
  autosave: 1500 | false,
  zoom: 60,
  crossOrigin: "anonymous",
}}
```

## Layout

By default the editor is a **workspace**, like a desktop video editor: a slim top bar, then media, preview
and clip settings side by side with the timeline across the bottom, each scrolling on its own. Give it a
height with `--ve-height` (default `calc(100vh - 2rem)`); `--ve-timeline-height`, `--ve-media-side` (the media column) and `--ve-side` (the clip settings) size the
timeline and the side columns. Below 62rem wide the parts stack. `options.layout: "stacked"` puts everything
in one column.

## Fitting it in

- **Words:** `labels={{ ... }}` replaces any text (see `DEFAULT_LABELS`), including translations; `{name}` style placeholders are kept.
- **Look:** set `--ve-accent`, `--ve-bg`, `--ve-text`, `--ve-border`, `--ve-radius`, `--ve-font` and the rest listed at the top of `styles.css` on any ancestor. Dark mode follows `prefers-color-scheme`, or set `data-theme="dark" | "light"` on `.ve-root`.
- **Your own styles:** skip `styles.css`, target the `.ve-*` classes, or pass `classNames={{ button: "btn", buttonSecondary: "btn btn-outline", input: "form-control", panel: "card" }}`.
- **Library:** give the adapter `listMedia(kinds)` (resolving to `LibraryItem[]`: `ref`, `kind`, `name`, `durationMs`, `group`, `groupNote`, `thumbnailUrl`) and switch on `features.library`: the files appear on a Library tab inside the editor, to drag onto the timeline or add at the playhead. Change the `libraryKey` prop to list them again. Without `listMedia`, `pickMedia` opens your own chooser.
- **Looks and transitions:** an Effects tab offers ready-made looks and fades (`LOOKS`, `TRANSITIONS`, `applyLook`, `applyTransition` in the core), dropped onto a clip. They only set a clip's effects and fades.
- **Titles:** `options.text` takes `fonts` (`FontChoice`: `id`, `label`, CSS `family`, `category`; load the fonts yourself, for example self-hosted web fonts, or give `faces: [{ url, weight?, style? }]` and the editor loads each file with the FontFace API under the first family of `family`; either way it waits for each before drawing and before an export, so the preview and the exported video match), `presets` (`TextPreset`) and `colours` (`NamedColour`). Defaults use system fonts only.
- **Extra UI:** `header` (above the editor), `barStart` (at the start of the top bar, before the title: a link back to your list, say) and `exportActions(media, project)` (after the video is made, for "use in a course" style buttons).
- **Imperative:** `ref` gives a `VideoEditorHandle`: `getProject()`, `save()` and `applyProject(project, options?)`.

## API

```ts
interface VideoEditorHandle {
  getProject(): Project;
  save(): Promise<void>;
  applyProject(project: Project, options?: ApplyProjectOptions): Promise<void>;
}
interface ApplyProjectOptions { asUndoStep?: boolean; label?: string }

// <VideoEditor> props, besides project, adapter, options, labels, classNames, className,
// exportActions, existingExport, header, barStart and libraryKey:
stageOverlay?: (frame: StageFrame) => ReactNode;
onStageFrame?: (frame: StageFrame, layer: HTMLElement) => void;

interface StageFrame {
  rect: { x: number; y: number; width: number; height: number }; // the picture in the layer, CSS px (x, y are 0)
  scale: number;          // CSS px per project pixel
  projectWidth: number;
  projectHeight: number;
}
```

`StageFrame` and `ApplyProjectOptions` are exported from the core (`@boxkutter/video-editor`) as well as from `/react` and `/element`.

### Drawing over the preview

`stageOverlay` draws your own content (safe zones for a social network, a grid, a watermark preview)
over the preview's **picture**, not its letterbox. The editor renders it into a layer
(`.ve-stage__overlay`) that it keeps exactly over the displayed picture: placed again when the editor
or the page resizes (a `ResizeObserver`, no polling) and when the project's size changes. Inside the
layer, percentages and `inset` are fractions of the picture, and a project pixel (px, py) is at
(px × `scale`, py × `scale`); the layer also carries `--ve-stage-scale` for CSS.

```tsx
<VideoEditor {...props} stageOverlay={(frame) => <div className="my-safe-zone" />} />
/* .my-safe-zone { position: absolute; inset: 8% 6% 20% 6%; outline: 2px dashed gold; } */
```

The layer ignores the pointer (`pointer-events: none`), so clicking and dragging titles on the stage
works through it. A child that needs the pointer takes it back with `pointer-events: auto`, or the
class `ve-stage__interactive`. The layer is placed through the CSSOM, never with inline `style`
attributes, so it works under a strict Content-Security-Policy (`style-src 'self'`). It is not
shown while a file is being reviewed in the preview. `onStageFrame` is called with each new frame and
the layer element, for hosts that draw imperatively.

With the web component, give the element children with `slot="stage-overlay"` (they are moved into
the layer), or append to `el.stageOverlayLayer`; listen for `ve-stage-frame` for the numbers.

```html
<video-editor>
  <div slot="stage-overlay" class="my-safe-zone"></div>
</video-editor>
```

### Changing the open project

`applyProject(project, { asUndoStep, label })` puts a project (its title, size, frame rate and
timeline) in place of the open one without opening the editor again: for applying a template, a
resize to another format, or a project your server has changed. The playhead stays (moved back to
the new end if it was past it), as do the zoom and the selection where the clip still exists.

- `asUndoStep: true` (default): **one** undo step. Undo goes back exactly to the project before,
  title, size and frame rate included; Redo applies it again. `label` shows on the Undo and Redo
  buttons' tooltips ("Undo: Apply template").
- `asUndoStep: false`: replace the project and clear the undo history.

Either way it is an edit: the project is unsaved, `adapter.onChange` and `ve-change` fire, and
autosave saves it. The project's `id` stays the open one's (to open another stored project, change the
component's `key` or set the element's `project`). The promise resolves once the editor shows the new
project, and rejects if the width, height or frame rate is not a positive number. Changing the title,
size or frame rate from the editor's own settings is saved but is not an undo step, as before; undoing
a clip edit never undoes a rename.

## Limits

- Making the video runs in real time: it takes as long as the video lasts and needs the tab open, visible and in the foreground throughout (see the note at the top). Render long videos on a server.
- Output is WebM where the browser supports it. Messages from the engine itself (for example "Export cancelled.") are English.
- Media files are not validated by the package; validate on your server (type, size, malware scan). Your server should also validate the saved timeline against the schema.

## Development

```bash
npm install
npm run typecheck && npm test && npm run build
npm run browser-check   # headless Chromium on demo/ under a strict CSP (npx playwright install chromium once)
```

`node demo/serve.mjs` serves the demo page (the web component) at http://127.0.0.1:8080/.

`~/Code/stack/bin/check video-editor` runs typecheck, tests and build. Release: bump `version`, run the checks, tag `vX.Y.Z` and push the tag (there is no hosted CI); apps then vendor it as in Install.
