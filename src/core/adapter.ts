/**
 * How the editor talks to the host application. The editor never knows where media or projects
 * live: the host supplies these functions. Only `uploadMedia` and `mediaUrl` are needed to edit;
 * the rest are optional, and each missing one turns its feature off (no `uploadExport`, no export).
 */

import type { Asset, AssetKind, Timeline } from "./timeline";

/** A file the host already holds, offered by `pickMedia` or returned by an upload. */
export interface MediaRef {
  /** The host's own identifier: stored in the timeline and given back to `mediaUrl`. */
  ref: string;
  name?: string;
  kind: AssetKind;
  /** Known length in milliseconds, so the editor need not probe the file. */
  durationMs?: number;
  /**
   * A URL to play this file directly, used instead of `mediaUrl`. For a host that processes the
   * finished video on its server (transcoding, review), `uploadExport` can return the just-made
   * video as a local object URL here, to show it until the processed file exists.
   */
  url?: string;
}

/** A file offered in the editor's own library tab (`listMedia`). */
export interface LibraryItem extends MediaRef {
  /** A heading the item is listed under (for example "Media library"). Items keep the order given. */
  group?: string;
  /** A line shown under the group's heading (taken from the group's first item). */
  groupNote?: string;
  /** A small picture for the tile; pictures without one use their own file. */
  thumbnailUrl?: string;
}

export interface Project {
  id?: string;
  title: string;
  width: number;
  height: number;
  fps: number;
  timeline: Timeline;
}

/**
 * Where the preview's picture is on screen. The overlay layer is sized and placed to match the
 * picture exactly, so `rect` is the picture inside the layer: `x` and `y` are 0 and `width` and
 * `height` are the layer's size, in CSS pixels. `scale` is CSS pixels per project pixel, so a point
 * at project pixel (px, py) is at (px × scale, py × scale) in the layer. The layer also carries it
 * as the CSS variable `--ve-stage-scale`.
 */
export interface StageFrame {
  rect: { x: number; y: number; width: number; height: number };
  scale: number;
  projectWidth: number;
  projectHeight: number;
}

/** How `applyProject` puts a project in place of the open one. */
export interface ApplyProjectOptions {
  /** One undo step (default): Undo goes back exactly to the project before. `false` replaces the project and clears the history. */
  asUndoStep?: boolean;
  /** What the step did, shown on the Undo and Redo buttons' tooltips (for example "Apply template"). */
  label?: string;
}

export interface SaveResult {
  /** The host's version marker (for its own conflict checks). Opaque to the editor. */
  version?: string | number;
}

export interface EditorAdapter {
  /** Store a file the person added or recorded; resolve with the host's reference to it. */
  uploadMedia?: (file: File, kind: AssetKind, onProgress: (fraction: number) => void) => Promise<MediaRef>;
  /** A URL the browser can play for an asset. Must support Range requests for seeking. */
  mediaUrl: (asset: Pick<Asset, "ref" | "kind" | "name">) => string;
  /**
   * List the host's media library, shown inside the editor (a Library tab) so files can be added or
   * dragged straight onto the timeline. Takes precedence over `pickMedia`. Called again when the
   * editor's `libraryKey` changes.
   */
  listMedia?: (kinds: AssetKind[]) => Promise<LibraryItem[]>;
  /** Choose from the host's own media library in the host's own window (used when there is no `listMedia`). */
  pickMedia?: (kinds: AssetKind[]) => Promise<MediaRef[]>;
  /** Save the project (called by autosave and Save). Throw to report a failure. */
  saveProject?: (project: Project) => Promise<SaveResult | void>;
  /** Store the finished video. Without this the Export feature is off. */
  uploadExport?: (file: File, onProgress: (fraction: number) => void, project: Project) => Promise<MediaRef>;
  /** Called after a successful export, with the stored file. */
  onExported?: (media: MediaRef, project: Project) => void | Promise<void>;
  /** Called with every change to the project (after the editor's own state has updated). */
  onChange?: (project: Project) => void;
  /** Called with a problem the editor could not handle, for the host's own logging. */
  onError?: (error: Error) => void;
}
