/**
 * `<video-editor>`: the editor as a web component, for hosts with no React (plain HTML, Vue,
 * Angular, Svelte, Capacitor or Ionic shells). React is bundled in. Import this file once, then:
 *
 *   const el = document.querySelector("video-editor");
 *   el.adapter = { mediaUrl, uploadMedia, saveProject, uploadExport };   // required, set as properties
 *   el.project = { title, width, height, fps, timeline };
 *   el.options = { features: { record: false } };                         // optional
 *   el.labels = { play: "Lecture" };                                      // optional
 *
 * The editor renders in the light DOM (not a shadow root) so the host's CSS variables and the
 * package's styles.css apply as usual and screen readers see a normal page. Set properties, not
 * attributes: they carry functions and objects. It fires a `ve-change` event with the project.
 *
 * Over the preview: children given `slot="stage-overlay"` (present when the element connects, or
 * added later to `stageOverlayLayer`) are moved into a layer kept exactly over the displayed picture,
 * and a `ve-stage-frame` event carries the `StageFrame` each time the picture moves or resizes.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { ApplyProjectOptions, EditorAdapter, Project, StageFrame } from "../core/adapter";
import type { EditorOptions } from "../core/config";
import type { LabelOverrides } from "../core/labels";
import { VideoEditor, type VideoEditorHandle } from "../react/VideoEditor";

export type { ApplyProjectOptions, StageFrame };

export class VideoEditorElement extends HTMLElement {
  private root: Root | null = null;
  private handle: VideoEditorHandle | null = null;
  private _adapter: EditorAdapter | null = null;
  private _project: Project | null = null;
  private _options: EditorOptions | undefined;
  private _labels: LabelOverrides | undefined;
  private projectKey = 0;
  private overlayNodes: Element[] = [];
  private layer: HTMLElement | null = null;
  private frame: StageFrame | null = null;

  get adapter(): EditorAdapter | null { return this._adapter; }
  set adapter(value: EditorAdapter | null) { this._adapter = value; this.render(); }
  /** The project the editor was opened with (setting it opens that project afresh, history and all). `getProject()` gives the project as it is now. */
  get project(): Project | null { return this._project; }
  set project(value: Project | null) { this._project = value; this.projectKey += 1; this.render(); }
  get options(): EditorOptions | undefined { return this._options; }
  set options(value: EditorOptions | undefined) { this._options = value; this.render(); }
  get labels(): LabelOverrides | undefined { return this._labels; }
  set labels(value: LabelOverrides | undefined) { this._labels = value; this.render(); }
  /** The layer over the preview's picture (null until the editor has shown it). Append overlay content here. */
  get stageOverlayLayer(): HTMLElement | null { return this.layer; }
  /** Where the preview's picture is now (null until the editor has shown it). */
  get stageFrame(): StageFrame | null { return this.frame; }

  /** The project as it is now. */
  getProject(): Project | null { return this.handle?.getProject() ?? null; }
  /** Save now through the adapter. */
  save(): Promise<void> { return this.handle?.save() ?? Promise.resolve(); }
  /**
   * Put `project` in place of the open one without opening the editor again: one undo step by
   * default, or `{ asUndoStep: false }` to clear the history. Before the editor is showing, it is the
   * same as setting `project`.
   */
  applyProject(project: Project, options?: ApplyProjectOptions): Promise<void> {
    if (this.handle) return this.handle.applyProject(project, options);
    this.project = project;
    return Promise.resolve();
  }

  connectedCallback() {
    // React replaces the element's children, so the host's overlay content is taken out first.
    for (const node of Array.from(this.children)) {
      if (node.getAttribute("slot") === "stage-overlay") { node.remove(); this.overlayNodes.push(node); }
    }
    this.render();
  }
  disconnectedCallback() { this.root?.unmount(); this.root = null; this.layer = null; this.frame = null; }

  private placeOverlay = (frame: StageFrame, layer: HTMLElement) => {
    this.frame = frame;
    if (this.layer !== layer) {
      this.layer = layer;
      for (const node of this.overlayNodes) layer.append(node);
    }
    this.dispatchEvent(new CustomEvent("ve-stage-frame", { detail: frame }));
  };

  private render() {
    if (!this.isConnected || !this._adapter || !this._project) return;
    this.root ??= createRoot(this);
    const adapter: EditorAdapter = {
      ...this._adapter,
      onChange: (project) => {
        this._adapter?.onChange?.(project);
        this.dispatchEvent(new CustomEvent("ve-change", { detail: project }));
      },
    };
    this.root.render(createElement(VideoEditor, { key: this.projectKey, ref: (h: VideoEditorHandle | null) => { this.handle = h; }, project: this._project, adapter, options: this._options, labels: this._labels, onStageFrame: this.placeOverlay }));
  }
}

export function defineVideoEditor(tag = "video-editor"): void {
  if (!customElements.get(tag)) customElements.define(tag, VideoEditorElement);
}

defineVideoEditor();
