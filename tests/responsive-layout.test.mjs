import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const appSource = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");
const homeSource = await readFile(new URL("../src/GuestHome.jsx", import.meta.url), "utf8");
const homeStyles = await readFile(new URL("../src/guest-home.css", import.meta.url), "utf8");
const carousel = await readFile(new URL("../src/StoryCarousel.jsx", import.meta.url), "utf8");
const workbenchStyles = await readFile(new URL("../src/workbench.css", import.meta.url), "utf8");
const mbtiStyles = await readFile(new URL("../src/mbti-personality-test.css", import.meta.url), "utf8");
const tierListStyles = await readFile(new URL("../src/tier-list-generator.css", import.meta.url), "utf8");

test("every authenticated tool receives the full workspace instead of the account context rail", () => {
  assert.match(appSource, /const isToolWorkspace = Boolean\(routeTool\)/);
  assert.match(appSource, /const usesFullWorkspace =[\s\S]*\|\| isToolWorkspace/);
  assert.match(appSource, /\{!usesFullWorkspace && <aside className="context-panel">/);
});

test("music studio responds to its actual container without horizontal overflow", () => {
  assert.match(styles, /\.music-studio-page \{[^}]*container: music-studio \/ inline-size/);
  assert.match(styles, /@container music-studio \(max-width: 1180px\)/);
  assert.match(styles, /\.music-composer,\.music-library \{ min-width: 0;/);
  assert.match(styles, /\.music-track \{ min-width: 0;[\s\S]*grid-template-columns: 52px minmax\(0,1fr\)/);
});

test("shared tools use the commercial hero, journey, and responsive workspace shell", () => {
  assert.match(appSource, /commercial-tool-page/);
  assert.match(appSource, /commercial-tool-hero/);
  assert.match(appSource, /commercial-tool-journey/);
  assert.match(appSource, /commercial-tool-workspace/);
  assert.match(styles, /\.commercial-tool-page \{[^}]*max-width: none/);
  assert.match(styles, /\.commercial-tool-journey \{[^}]*grid-template-columns: repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media \(max-width: 680px\)[\s\S]*\.commercial-tool-journey \{ grid-template-columns: 1fr;/);
});

test("public homepage lets the search input shrink and stacks the directory on narrow screens", () => {
  assert.match(homeStyles, /\.landing-search \{[^}]*grid-template-columns: auto minmax\(0,1fr\) auto auto/);
  assert.match(homeStyles, /\.landing-search input \{ min-width: 0/);
  assert.match(homeStyles, /@media \(max-width: 900px\)[\s\S]*\.landing-hero \{[^}]*grid-template-columns: minmax\(0,1fr\)/);
  assert.match(homeStyles, /\.home-tool-grid \{ grid-template-columns: minmax\(0,1fr\)/);
  assert.doesNotMatch(homeStyles, /\.commercial-home main \{[^}]*overflow-x:\s*(hidden|clip)/);
});

test("marketplace marquee stays inside the available workspace width", () => {
  assert.match(workbenchStyles, /\.marketplace-page-redesign \.marketplace-primary \{[^}]*grid-template-columns: minmax\(0,1fr\)/);
  assert.match(workbenchStyles, /\.marketplace-page-redesign \.marketplace-featured \{[^}]*max-width: 100%;[^}]*overflow: hidden/);
  assert.match(workbenchStyles, /\.marketplace-page-redesign \.featured-carousel \{[^}]*max-width: 100%;[^}]*overflow: hidden/);
  assert.match(workbenchStyles, /@keyframes featured-marquee/);
  assert.match(workbenchStyles, /\.marketplace-hot-tools > header > div > svg \{[^}]*color: #ff673f;[^}]*background: linear-gradient/);
});

test("smart recommendation header stays concise", () => {
  assert.match(appSource, /Smart recommendations/);
  assert.match(appSource, /智能推荐/);
  assert.doesNotMatch(appSource, /Matched by your intent, not only keywords/);
  assert.doesNotMatch(appSource, /根据任务意图匹配，不只依赖关键词/);
});

test("authenticated pages share one content width and responsive gutter system", () => {
  assert.match(styles, /--workspace-content-max: 1280px/);
  assert.match(styles, /--workspace-gutter: clamp\(20px, 2\.6vw, 44px\)/);
  assert.match(styles, /\.workspace-main :where\([\s\S]*\.marketplace-page-redesign[\s\S]*\.music-studio-page[\s\S]*\.fridge-recipe-page[\s\S]*\.food-analyzer-page[\s\S]*\.ancestor-studio-v2[\s\S]*\) \{[\s\S]*max-width: var\(--workspace-content-max\)/);
  assert.match(styles, /\.fridge-recipe-page,[\s\S]*\.food-analyzer-page,[\s\S]*\.ancestor-studio-v2 \{[\s\S]*padding: 0 0 56px/);
  assert.match(styles, /@media \(max-width: 560px\)[\s\S]*padding: 12px 12px 84px/);
  assert.match(mbtiStyles, /\.mbti-page\{width:min\(1280px,100%\);max-width:1280px;padding:0 0 56px/);
  assert.match(tierListStyles, /\.tier-tool-page\{width:min\(1280px,100%\);max-width:1280px/);
});

test("desktop workspace navigation can collapse without affecting the mobile dock", () => {
  assert.match(appSource, /ost_sidebar_collapsed/);
  assert.match(appSource, /aria-label=\{sidebarCollapsed/);
  assert.match(appSource, /setSidebarCollapsed\(\(value\) => !value\)/);
  assert.match(styles, /\.platform-shell\.sidebar-collapsed \{ grid-template-columns: 0 minmax\(0,1fr\); \}/);
  assert.match(styles, /@media \(max-width: 600px\)[\s\S]*\.sidebar-toggle \{ display:none; \}/);
});

test("original branded homepage retains live catalog discovery and reduced-motion support", () => {
  assert.match(appSource, /<GuestHome locale=\{locale\} tools=\{tools\}/);
  assert.match(homeSource, /catalogStatus === "loading"/);
  assert.match(homeSource, /catalogStatus === "error"/);
  assert.match(homeSource, /onClick=\{onReload\}/);
  assert.match(homeSource, /copy\.noMatch/);
  assert.match(homeSource, /copy\.totalLabel\(publicTools\.length\)/);
  assert.match(homeSource, /className="landing-orbit"/);
  assert.match(homeSource, /<StoryCarousel .*items=\{examples\}/);
  assert.match(carousel, /className="landing-product-stories"/);
  assert.match(homeSource, /href=\{toolPublicHref\(tool\)\}/);
  assert.match(homeSource, /HOME_ANSWER/);
  assert.match(homeStyles, /prefers-reduced-motion: reduce[\s\S]*\.orbit-tool-layer[^}]*animation: none/);
  assert.doesNotMatch(homeSource, /活跃用户|用户满意度|autoPlay|requestAnimationFrame/);
});

test("featured tools keep moving without automatic audio, hidden links or interaction interruptions", () => {
  assert.match(homeStyles, /\.orbit-tool-layer \{ animation: home-orbit [\d.]+s linear infinite/);
  assert.match(homeStyles, /\.landing-orbit:hover \.orbit-tool-layer \{ animation-play-state: paused/);
  assert.match(homeStyles, /\.story-viewport [^{]*\{[^}]*touch-action: pan-y pinch-zoom/);
  assert.match(carousel, /prefers-reduced-motion: reduce/);
  assert.match(carousel, /inert=\{page !== index\}/);
  assert.match(carousel, /visible && !hovered && !focused && !playing && !touching/);
  assert.match(carousel, /clearTimeout\(timer\)/);
  assert.doesNotMatch(carousel, /\.play\(|autoPlay/);
});
