import { describe, expect, it } from "vitest";
import { containRect, initialState, reduce, type ProjectMeta } from "../src/core/state";
import { addTitle, emptyTimeline } from "../src/core/timeline";

const meta: ProjectMeta = { title: "First", width: 1280, height: 720, fps: 30 };

describe("applying a whole project", () => {
  it("is one undo step that restores the timeline and the settings exactly, and redo applies it again", () => {
    const a = addTitle(emptyTimeline(), 0, "A");
    let s = reduce(initialState(emptyTimeline(), meta), { type: "edit", timeline: a.timeline, select: a.clipId });
    const before = s;
    const b = addTitle(emptyTimeline(), 500, "B");
    const portrait = { title: "Second", width: 1080, height: 1920, fps: 25 };
    s = reduce(s, { type: "apply", timeline: b.timeline, meta: portrait, asUndoStep: true, label: "Apply template" });
    expect(s.timeline).toBe(b.timeline);
    expect(s.meta).toEqual(portrait);
    expect(s.past).toHaveLength(2);
    expect(s.past[1]).toEqual({ timeline: a.timeline, meta, label: "Apply template" });
    expect(s.selected).toBeNull(); // the selected clip is not in the new timeline
    expect(s.revision).toBe(before.revision + 1);

    s = reduce(s, { type: "undo" });
    expect(s.timeline).toBe(before.timeline);
    expect(s.meta).toEqual(meta);
    expect(s.past).toEqual(before.past);
    expect(s.future[0]?.label).toBe("Apply template");

    s = reduce(s, { type: "redo" });
    expect(s.timeline).toBe(b.timeline);
    expect(s.meta).toEqual(portrait);
    s = reduce(s, { type: "undo" });
    s = reduce(s, { type: "undo" });
    expect(s.timeline.tracks.every((t) => t.clips.length === 0)).toBe(true);
    expect(s.meta).toEqual(meta);
  });

  it("keeps the selection when the clip is still there", () => {
    const a = addTitle(emptyTimeline(), 0, "A");
    let s = reduce(initialState(emptyTimeline(), meta), { type: "edit", timeline: a.timeline, select: a.clipId });
    const moved = { ...a.timeline, tracks: a.timeline.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => ({ ...c, start_ms: 1000 })) })) };
    s = reduce(s, { type: "apply", timeline: moved, meta, asUndoStep: true });
    expect(s.selected).toBe(a.clipId);
    // the settings did not change, so the step does not carry them
    expect(s.past[s.past.length - 1]).toEqual({ timeline: a.timeline });
  });

  it("without asUndoStep replaces the project and clears the history", () => {
    let s = reduce(initialState(emptyTimeline(), meta), { type: "edit", timeline: addTitle(emptyTimeline(), 0).timeline });
    s = reduce(s, { type: "undo" });
    expect(s.future).toHaveLength(1);
    const next = addTitle(emptyTimeline(), 0, "New").timeline;
    s = reduce(s, { type: "apply", timeline: next, meta: { ...meta, title: "New" }, asUndoStep: false });
    expect(s.timeline).toBe(next);
    expect(s.meta.title).toBe("New");
    expect(s.past).toHaveLength(0);
    expect(s.future).toHaveLength(0);
    expect(reduce(s, { type: "undo" })).toBe(s);
  });

  it("does not undo a rename when a clip edit is undone", () => {
    let s = reduce(initialState(emptyTimeline(), meta), { type: "edit", timeline: addTitle(emptyTimeline(), 0).timeline });
    s = reduce(s, { type: "meta", meta: { title: "Renamed" } });
    s = reduce(s, { type: "undo" });
    expect(s.meta.title).toBe("Renamed");
    s = reduce(s, { type: "redo" });
    expect(s.meta.title).toBe("Renamed");
  });

  it("counts a settings change as a change to save, but not as an undo step", () => {
    const s0 = initialState(emptyTimeline(), meta);
    const s1 = reduce(s0, { type: "meta", meta: { width: 1080, height: 1080 } });
    expect(s1.revision).toBe(1);
    expect(s1.past).toHaveLength(0);
    expect(s1.meta).toEqual({ ...meta, width: 1080, height: 1080 });
    expect(reduce(s1, { type: "meta", meta: { width: 1080 } })).toBe(s1); // no change, no revision
  });
});

describe("where the preview's picture shows", () => {
  it("fits the picture whole into the box, centred", () => {
    expect(containRect(800, 450, 1280, 720)).toEqual({ x: 0, y: 0, width: 800, height: 450, scale: 0.625 });
    const portrait = containRect(800, 450, 1080, 1920);
    expect(portrait.height).toBe(450);
    expect(portrait.width).toBeCloseTo(253.125);
    expect(portrait.x).toBeCloseTo((800 - 253.125) / 2);
    expect(portrait.y).toBe(0);
    const wide = containRect(400, 400, 1920, 1080);
    expect(wide.x).toBe(0);
    expect(wide.y).toBeCloseTo((400 - 225) / 2);
  });

  it("gives an empty rect for a hidden box or a project with no size", () => {
    expect(containRect(0, 0, 1280, 720)).toEqual({ x: 0, y: 0, width: 0, height: 0, scale: 0 });
    expect(containRect(800, 450, 0, 720).width).toBe(0);
  });
});
