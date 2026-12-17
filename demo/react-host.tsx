// A React host using the stageOverlay prop and the handle. Bundled by check.mjs (esbuild) into
// demo/build/react-host.js.
import { createRef } from "react";
import { createRoot } from "react-dom/client";
import { VideoEditor, type VideoEditorHandle } from "../src/react";

const handle = createRef<VideoEditorHandle>();
(window as unknown as { __handle: typeof handle }).__handle = handle;
createRoot(document.getElementById("app")!).render(
  <VideoEditor
    ref={handle}
    project={{ title: "React demo", width: 1280, height: 720, fps: 30, timeline: { assets: [], tracks: [] } }}
    adapter={{ mediaUrl: (a) => a.ref }}
    stageOverlay={(frame) => (
      <>
        <div className="demo-safe" data-testid="safe" />
        <span className="demo-react-frame" data-testid="frame">{`${frame.projectWidth}x${frame.projectHeight} ${Math.round(frame.rect.width)}x${Math.round(frame.rect.height)} ${frame.scale.toFixed(4)}`}</span>
      </>
    )}
  />,
);
