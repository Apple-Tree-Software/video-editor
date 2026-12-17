// Headless browser check of the built element (and a small React host) on the demo pages, under a
// strict CSP. It asserts results, not just "no error": the overlay layer sits exactly over the
// displayed picture and follows resizes and size changes, lets the pointer through to the stage
// (but not for a child that opts in), and applyProject replaces the project as one undo step (or
// clears the history), keeps the playhead, zoom and selection, and saves like any edit. It fails on
// any console error or CSP violation.
//
// Run `npm run build` first; `npx playwright install chromium` once. Every step runs even when an
// earlier one fails, so one run lists every problem. ONLY=<regular expression> runs matching steps.
import { chromium } from "playwright";
import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { addTitle, emptyTimeline, updateClip } from "../dist/core.js";
import { serve } from "./serve.mjs";

const results = [];
let failures = 0;
const only = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
const step = async (name, fn) => {
  if (only && !name.startsWith("load") && !only.test(name)) return;
  const t0 = Date.now();
  try { await fn(); results.push(`ok   ${name} (${Date.now() - t0} ms)`); }
  catch (e) { failures += 1; results.push(`FAIL ${name}: ${String(e?.message ?? e).split("\n")[0]}`); await shot(name).catch(() => {}); }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol;

// The React host is bundled from source, so the React path (the stageOverlay prop) is checked too.
await build({
  entryPoints: [new URL("./react-host.tsx", import.meta.url).pathname],
  outfile: new URL("./build/react-host.js", import.meta.url).pathname,
  bundle: true, format: "esm", jsx: "automatic", minify: true, logLevel: "error",
  define: { "process.env.NODE_ENV": '"production"' },
});

const server = await serve(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.setDefaultTimeout(10000);
const problems = [];
const watch = (p) => {
  p.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  p.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
};
watch(page);
const out = (f) => new URL(`../test-results/${f}`, import.meta.url).pathname;
await mkdir(out(""), { recursive: true });
let current = page;
const shot = (name) => current.screenshot({ path: out(`fail-${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`) });
const pause = (ms = 250) => current.waitForTimeout(ms);
const cspWatch = (p) => p.addInitScript(() => {
  window.__csp = [];
  document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sample}`));
});

/** The overlay layer's box and where the picture shows in the canvas (object-fit: contain), in page px. */
const geometry = (p = page) => p.evaluate(() => {
  const c = document.querySelector(".ve-stage__canvas");
  const l = document.querySelector(".ve-stage__overlay");
  const r = c.getBoundingClientRect();
  const k = Math.min(r.width / c.width, r.height / c.height);
  const picture = { left: r.left + (r.width - c.width * k) / 2, top: r.top + (r.height - c.height * k) / 2, width: c.width * k, height: c.height * k };
  const lr = l.getBoundingClientRect();
  return { picture, layer: { left: lr.left, top: lr.top, width: lr.width, height: lr.height }, canvas: { width: c.width, height: c.height }, scale: k, cssScale: l.style.getPropertyValue("--ve-stage-scale") };
});
const assertAligned = (g, what) => {
  for (const key of ["left", "top", "width", "height"]) assert(near(g.layer[key], g.picture[key]), `${what}: the layer's ${key} is ${g.layer[key].toFixed(1)}, the picture's ${g.picture[key].toFixed(1)}`);
};
const titleValue = () => page.locator(".ve-topbar__title").inputValue();
const undo = page.locator(".ve-topbar__group[role=group]").getByRole("button", { name: "Undo", exact: true });
const redo = page.locator(".ve-topbar__group[role=group]").getByRole("button", { name: "Redo", exact: true });
const time = () => page.locator(".ve-stage .ve-transport__time").first().textContent();

// Projects made with the package's own core.
const a = addTitle(emptyTimeline(), 0, "First title"); // 0–4 s
const long = updateClip(a.timeline, a.clipId, { duration_ms: 10000 }); // 0–10 s, same clip id
const portrait = { id: "other-id", title: "Portrait", width: 1080, height: 1920, fps: 25, timeline: addTitle(emptyTimeline(), 0, "Second").timeline };
const square = { title: "Square", width: 1080, height: 1080, fps: 30, timeline: a.timeline };

try {
  await cspWatch(page);
  await step("load the element page under a strict CSP", async () => {
    await page.goto(`${base}/`);
    await page.locator(".ve-stage__overlay[data-ready=true]").waitFor();
  });

  await step("the host's slotted overlay is in the layer, which sits exactly over the picture", async () => {
    assert(await page.locator(".ve-stage__overlay > [data-testid=safe]").count() === 1, "the slot=stage-overlay child is not in the overlay layer");
    const g = await geometry();
    assertAligned(g, "16:9");
    assert(near(Number(g.cssScale), g.scale, 0.001), `--ve-stage-scale is ${g.cssScale}, expected ${g.scale}`);
    const frame = await page.evaluate(() => window.__editor.stageFrame);
    assert(frame && frame.projectWidth === 1280 && frame.projectHeight === 720 && frame.rect.x === 0 && frame.rect.y === 0, `stageFrame: ${JSON.stringify(frame)}`);
    assert(near(frame.rect.width, g.picture.width) && near(frame.scale, g.scale, 0.001), `stageFrame does not match the picture: ${JSON.stringify(frame)}`);
    assert(await page.evaluate(() => window.__frames.length) >= 1, "no ve-stage-frame event");
    assert(await page.evaluate(() => window.__editor.stageOverlayLayer === document.querySelector(".ve-stage__overlay")), "stageOverlayLayer is not the layer");
  });

  await step("the layer follows the picture when the page narrows and widens", async () => {
    const events = await page.evaluate(() => window.__frames.length);
    await page.setViewportSize({ width: 1100, height: 760 });
    await pause(300);
    const g = await geometry();
    assertAligned(g, "narrow");
    assert(await page.evaluate(() => window.__frames.length) > events, "no ve-stage-frame event after the resize");
    await page.setViewportSize({ width: 1400, height: 900 });
    await pause(300);
    assertAligned(await geometry(), "wide again");
  });

  await step("the layer lets the pointer through to the stage, except for a child that opts in", async () => {
    const g = await geometry();
    const hit = (x, y) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.className ?? e?.tagName; }, [x, y]);
    const centre = await hit(g.picture.left + g.picture.width / 2, g.picture.top + g.picture.height / 2);
    assert(String(centre).includes("ve-stage__canvas"), `the centre of the picture hits ${centre}, not the canvas`);
    const pin = await page.locator(".demo-pin").boundingBox();
    const onPin = await hit(pin.x + pin.width / 2, pin.y + pin.height / 2);
    assert(String(onPin).includes("demo-pin"), `the opted-in button is not hit: ${onPin}`);
  });

  await step("applyProject is one undo step covering the title, size, frame rate and timeline", async () => {
    await page.evaluate((p) => window.__editor.applyProject(p, { label: "Apply template" }), { ...square, timeline: long });
    // set a playhead and a zoom to keep, and select the clip
    await page.locator(".ve-stage .ve-transport__position").first().fill("8000");
    await page.locator(".ve-zoom input").fill("150");
    await page.locator(".ve-clip").first().click();
    assert(await page.locator(".ve-clip[aria-pressed=true]").count() === 1, "the clip is not selected");
    const changes = await page.evaluate(() => window.__changes);

    await page.evaluate((p) => window.__editor.applyProject(p, { label: "Apply template" }), portrait);
    await pause(150);
    const now = await page.evaluate(() => window.__editor.getProject());
    assert(now.width === 1080 && now.height === 1920 && now.fps === 25 && now.title === "Portrait", `getProject after apply: ${JSON.stringify({ ...now, timeline: "…" })}`);
    assert(now.id === "demo-1", `the id changed to ${now.id}`);
    assert(JSON.stringify(now.timeline) === JSON.stringify(portrait.timeline), "the timeline is not the applied one");
    assert(await titleValue() === "Portrait", `title field: ${await titleValue()}`);
    assert(await page.locator(".ve-topbar__meta").textContent() === "1080 × 1920 · 25 fps", "the top bar shows the old size");
    const g = await geometry();
    assert(g.canvas.width === 1080 && g.canvas.height === 1920, `canvas is ${g.canvas.width}×${g.canvas.height}`);
    assertAligned(g, "portrait");
    assert(near(g.layer.width / g.layer.height, 1080 / 1920, 0.01), "the layer is not 9:16");
    assert(await page.evaluate(() => window.__editor.stageFrame.projectHeight) === 1920, "stageFrame has the old size");
    assert(await page.evaluate(() => window.__changes) > changes, "no ve-change (adapter.onChange) after applyProject");
    assert(await page.locator(".ve-zoom input").inputValue() === "150", "the zoom changed");
    assert((await time()).startsWith("0:04"), `the playhead was not moved back to the new end: ${await time()}`);
    assert(await undo.getAttribute("title") === "Undo: Apply template", `Undo's title: ${await undo.getAttribute("title")}`);

    await undo.click();
    await pause(150);
    const back = await page.evaluate(() => window.__editor.getProject());
    assert(back.width === 1080 && back.height === 1080 && back.fps === 30 && back.title === "Square", `undo did not restore the settings: ${JSON.stringify({ ...back, timeline: "…" })}`);
    assert(JSON.stringify(back.timeline) === JSON.stringify(long), "undo did not restore the timeline");
    assert(await titleValue() === "Square", "undo did not restore the title field");
    assertAligned(await geometry(), "square after undo");
    assert(await redo.getAttribute("title") === "Redo: Apply template", "Redo's title");

    await redo.click();
    await pause(150);
    const again = await page.evaluate(() => window.__editor.getProject());
    assert(again.width === 1080 && again.height === 1920 && again.title === "Portrait", "redo did not apply the project again");
    assertAligned(await geometry(), "portrait after redo");
  });

  await step("applyProject keeps the selection when the clip is still there", async () => {
    await page.evaluate((p) => window.__editor.applyProject(p, { asUndoStep: false }), { ...square, timeline: long });
    await page.locator(".ve-clip").first().click();
    assert(await page.locator(".ve-clip[aria-pressed=true]").count() === 1, "the clip is not selected");
    await page.evaluate((p) => window.__editor.applyProject(p), { ...square, title: "Square, moved", timeline: updateClip(long, a.clipId, { start_ms: 500 }) });
    await pause(150);
    assert(await page.locator(".ve-clip[aria-pressed=true]").count() === 1, "the selection was lost");
  });

  await step("applyProject with asUndoStep: false clears the history; autosave saves it", async () => {
    const saves = await page.evaluate(() => window.__saves.length);
    await page.evaluate((p) => window.__editor.applyProject(p, { asUndoStep: false }), { ...portrait, title: "No history" });
    await pause(150);
    assert(await undo.isDisabled() && await redo.isDisabled(), "Undo or Redo is still enabled");
    await page.waitForFunction((n) => window.__saves.length > n && window.__saves.at(-1).title === "No history", saves, { timeout: 5000 });
    const saved = await page.evaluate(() => window.__saves.at(-1));
    assert(saved.width === 1080 && saved.height === 1920 && saved.id === "demo-1", `saved: ${JSON.stringify({ ...saved, timeline: "…" })}`);
  });

  await step("applyProject refuses a project without a size", async () => {
    const error = await page.evaluate(() => window.__editor.applyProject({ title: "Bad", width: 0, height: 720, fps: 30, timeline: { assets: [], tracks: [] } }).then(() => null, (e) => e.message));
    assert(error && error.includes("applyProject"), `no rejection: ${error}`);
    assert((await page.evaluate(() => window.__editor.getProject())).title === "No history", "the bad project was applied");
  });

  await step("the layer stays over the picture in the stacked layout", async () => {
    await page.evaluate(() => { window.__editor.options = { autosave: 300, layout: "stacked" }; });
    await pause(300);
    assertAligned(await geometry(), "stacked, portrait");
    await page.evaluate(() => window.__editor.applyProject({ ...window.__editor.getProject(), width: 1280, height: 720 }));
    await pause(300);
    assertAligned(await geometry(), "stacked, 16:9");
    await page.evaluate(() => { window.__editor.options = { autosave: 300 }; });
    await pause(300);
    assertAligned(await geometry(), "workspace again");
  });

  await step("element page: no console errors or CSP violations", async () => {
    const csp = await page.evaluate(() => window.__csp);
    assert(problems.length === 0 && csp.length === 0, [...problems, ...csp].join("\n"));
  });

  // The React host: the stageOverlay prop.
  const react = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  current = react;
  watch(react);
  await cspWatch(react);
  await step("load the React host under a strict CSP", async () => {
    await react.goto(`${base}/demo/react.html`);
    await react.locator("[data-testid=frame]").waitFor();
  });

  await step("React: stageOverlay draws over the picture with the frame it is given", async () => {
    const g = await geometry(react);
    assertAligned(g, "React 16:9");
    const text = await react.locator("[data-testid=frame]").textContent();
    assert(text === `1280x720 ${Math.round(g.picture.width)}x${Math.round(g.picture.height)} ${g.scale.toFixed(4)}`, `frame text: ${text}`);
    await react.setViewportSize({ width: 1000, height: 700 });
    await pause(300);
    const g2 = await geometry(react);
    assertAligned(g2, "React narrow");
    const text2 = await react.locator("[data-testid=frame]").textContent();
    assert(text2.startsWith("1280x720") && text2.endsWith(g2.scale.toFixed(4)), `frame after resize: ${text2}`);
  });

  await step("React: the handle's applyProject changes the size and the overlay follows", async () => {
    await react.evaluate((p) => window.__handle.current.applyProject(p), portrait);
    await pause(150);
    const g = await geometry(react);
    assertAligned(g, "React portrait");
    assert((await react.locator("[data-testid=frame]").textContent()).startsWith("1080x1920"), "the overlay's frame has the old size");
    await react.getByRole("button", { name: "Undo", exact: true }).click();
    await pause(150);
    assert((await react.locator("[data-testid=frame]").textContent()).startsWith("1280x720"), "undo did not bring the size back");
  });

  await step("React page: no console errors or CSP violations", async () => {
    const csp = await react.evaluate(() => window.__csp);
    assert(problems.length === 0 && csp.length === 0, [...problems, ...csp].join("\n"));
  });
} catch (e) {
  results.push(`FAIL (stopped): ${e?.message ?? e}`);
  failures += 1;
} finally {
  await page.screenshot({ path: out("demo.png") }).catch(() => {});
  await browser.close();
  server.close();
}
console.log(results.join("\n"));
console.log(`\n${results.filter((r) => r.startsWith("ok")).length} passed, ${failures} failed`);
if (problems.length) console.log(`\nProblems:\n${problems.join("\n")}`);
await writeFile(out("browser-check.txt"), `${results.join("\n")}\n${problems.join("\n")}\n`);
process.exit(failures || problems.length ? 1 : 0);
