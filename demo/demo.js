// The demo host: an adapter that keeps everything in this browser.
const media = new Map();
window.__saves = [];
window.__changes = 0;
window.__frames = [];

const adapter = {
  mediaUrl: (asset) => media.get(asset.ref) ?? asset.ref,
  uploadMedia: async (file, kind) => {
    const ref = `local-${crypto.randomUUID()}`;
    media.set(ref, URL.createObjectURL(file));
    return { ref, name: file.name, kind };
  },
  saveProject: async (project) => { window.__saves.push(structuredClone(project)); return {}; },
  onError: (error) => console.warn("editor:", error),
};

await customElements.whenDefined("video-editor");
const el = document.querySelector("video-editor");
el.addEventListener("ve-change", () => { window.__changes += 1; });
el.addEventListener("ve-stage-frame", (e) => { window.__frames.push(e.detail); });
el.adapter = adapter;
el.options = { autosave: 300 };
el.project = { id: "demo-1", title: "Demo", width: 1280, height: 720, fps: 30, timeline: { assets: [], tracks: [] } };
window.__editor = el;
