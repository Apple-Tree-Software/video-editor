/**
 * The editor's state with undo and redo (ADR 0068). Pure, so it is unit-tested
 * (tests/videoState.test.ts). A drag or a slider produces many small changes: `live` shows each
 * without touching the history, and `commit` records the state from before the gesture as one
 * undo step. A plain `edit` is one step.
 */

import type { Timeline } from "./timeline";

/** The project's own settings beside its timeline: its title, picture size and frame rate. */
export interface ProjectMeta {
  title: string;
  width: number;
  height: number;
  fps: number;
}

/**
 * One undo or redo step: the timeline to go back to, and the settings too when the step changed
 * them (a whole project applied with `applyProject`). A step without `meta` leaves the settings as
 * they are, so renaming the project is not undone by undoing a clip edit.
 */
export interface HistoryEntry {
  timeline: Timeline;
  meta?: ProjectMeta;
  /** What the step did, for the Undo and Redo buttons' tooltips (for example "Apply template"). */
  label?: string;
}

export interface EditorState {
  timeline: Timeline;
  /** Title, size and frame rate. Changed by the settings (not an undo step) or by `apply` (one step). */
  meta: ProjectMeta;
  past: HistoryEntry[];
  future: HistoryEntry[];
  selected: string | null;
  /** Bumped by every change to the project, so autosave knows there is something to save. */
  revision: number;
}

export type EditorAction =
  | { type: "edit"; timeline: Timeline; select?: string | null }
  | { type: "live"; timeline: Timeline }
  | { type: "commit"; before: Timeline }
  | { type: "select"; id: string | null }
  | { type: "undo" }
  | { type: "redo" }
  /** Title, size or frame rate from the settings: saved, but not an undo step. */
  | { type: "meta"; meta: Partial<ProjectMeta> }
  /**
   * A whole project put in place of the open one (`applyProject`). As one undo step (undo restores
   * the timeline and the settings exactly), or replacing the history altogether.
   */
  | { type: "apply"; timeline: Timeline; meta: ProjectMeta; asUndoStep: boolean; label?: string };

export const HISTORY_LIMIT = 100;

const NO_META: ProjectMeta = { title: "", width: 1280, height: 720, fps: 30 };

export function initialState(timeline: Timeline, meta: ProjectMeta = NO_META): EditorState {
  return { timeline, meta, past: [], future: [], selected: null, revision: 0 };
}

function stillThere(timeline: Timeline, id: string | null): string | null {
  if (!id) return null;
  return timeline.tracks.some((t) => t.clips.some((c) => c.id === id)) ? id : null;
}

function sameMeta(a: ProjectMeta, b: ProjectMeta): boolean {
  return a.title === b.title && a.width === b.width && a.height === b.height && a.fps === b.fps;
}

/** The step that takes `state` back to where it is now, carrying the settings when `entry` changes them. */
function opposite(state: EditorState, entry: HistoryEntry): HistoryEntry {
  return { timeline: state.timeline, ...(entry.meta ? { meta: state.meta } : {}), ...(entry.label ? { label: entry.label } : {}) };
}

export function reduce(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "edit":
      if (action.timeline === state.timeline) return state;
      return {
        ...state,
        timeline: action.timeline,
        past: [...state.past, { timeline: state.timeline }].slice(-HISTORY_LIMIT),
        future: [],
        selected: action.select === undefined ? stillThere(action.timeline, state.selected) : action.select,
        revision: state.revision + 1,
      };
    case "live":
      return { ...state, timeline: action.timeline, selected: stillThere(action.timeline, state.selected), revision: state.revision + 1 };
    case "commit":
      if (action.before === state.timeline) return state;
      return { ...state, past: [...state.past, { timeline: action.before }].slice(-HISTORY_LIMIT), future: [] };
    case "select":
      return { ...state, selected: action.id };
    case "meta": {
      const meta = { ...state.meta, ...action.meta };
      if (sameMeta(meta, state.meta)) return state;
      return { ...state, meta, revision: state.revision + 1 };
    }
    case "apply": {
      const base = { ...state, timeline: action.timeline, meta: action.meta, selected: stillThere(action.timeline, state.selected), revision: state.revision + 1 };
      if (!action.asUndoStep) return { ...base, past: [], future: [] };
      const entry: HistoryEntry = { timeline: state.timeline, ...(sameMeta(action.meta, state.meta) ? {} : { meta: state.meta }), ...(action.label ? { label: action.label } : {}) };
      return { ...base, past: [...state.past, entry].slice(-HISTORY_LIMIT), future: [] };
    }
    case "undo": {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        timeline: previous.timeline,
        meta: previous.meta ?? state.meta,
        past: state.past.slice(0, -1),
        future: [opposite(state, previous), ...state.future],
        selected: stillThere(previous.timeline, state.selected),
        revision: state.revision + 1,
      };
    }
    case "redo": {
      const next = state.future[0];
      if (!next) return state;
      return {
        timeline: next.timeline,
        meta: next.meta ?? state.meta,
        past: [...state.past, opposite(state, next)],
        future: state.future.slice(1),
        selected: stillThere(next.timeline, state.selected),
        revision: state.revision + 1,
      };
    }
  }
}

/**
 * Where a picture of `width` × `height` shows when fitted whole ("contain") into a box of
 * `boxWidth` × `boxHeight` CSS pixels: its offset and size in the box, and CSS pixels per picture
 * pixel. The preview canvas letterboxes the picture this way (`object-fit: contain`).
 */
export function containRect(boxWidth: number, boxHeight: number, width: number, height: number): { x: number; y: number; width: number; height: number; scale: number } {
  if (!(boxWidth > 0) || !(boxHeight > 0) || !(width > 0) || !(height > 0)) return { x: 0, y: 0, width: 0, height: 0, scale: 0 };
  const scale = Math.min(boxWidth / width, boxHeight / height);
  const w = width * scale;
  const h = height * scale;
  return { x: (boxWidth - w) / 2, y: (boxHeight - h) / 2, width: w, height: h, scale };
}

/** Standard picture sizes offered in the project settings. */
export const SIZES: { id: string; label: string; width: number; height: number }[] = [
  { id: "hd", label: "Widescreen HD, 1280 × 720", width: 1280, height: 720 },
  { id: "fhd", label: "Widescreen full HD, 1920 × 1080", width: 1920, height: 1080 },
  { id: "square", label: "Square, 1080 × 1080", width: 1080, height: 1080 },
  { id: "portrait", label: "Portrait (phones), 1080 × 1920", width: 1080, height: 1920 },
  { id: "sd", label: "Standard, 960 × 720 (4:3)", width: 960, height: 720 },
];

export function sizeId(width: number, height: number, sizes: readonly { id: string; width: number; height: number }[] = SIZES): string {
  return sizes.find((s) => s.width === width && s.height === height)?.id ?? "custom";
}

/** A centred crop of the given shape for a source of the given size (fractions of the source). */
export function cropToRatio(sourceWidth: number, sourceHeight: number, ratio: number): { x: number; y: number; w: number; h: number } {
  if (!sourceWidth || !sourceHeight || !ratio) return { x: 0, y: 0, w: 1, h: 1 };
  const sourceRatio = sourceWidth / sourceHeight;
  if (Math.abs(sourceRatio - ratio) < 0.001) return { x: 0, y: 0, w: 1, h: 1 };
  if (sourceRatio > ratio) {
    const w = ratio / sourceRatio;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = sourceRatio / ratio;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}
