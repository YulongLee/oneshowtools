import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const testDataDirectory = await mkdtemp(join(tmpdir(), "oneshowtools-kill-line-"));
process.env.DATA_DIR = testDataDirectory;
process.env.APP_URL = "http://localhost";
const { db } = await import(`../server/database.mjs?kill-line=${Date.now()}`);

test.after(async () => { await rm(testDataDirectory, { recursive: true, force: true }); });

test("product kill line is publicly launched", () => {
  const tool = db.prepare("SELECT id, active, runtime_status, credit_cost, runtime_kind FROM tools WHERE slug = 'product-kill-line-analyzer'").get();
  assert.deepEqual({ ...tool }, { id: "tool_product_kill_line", active: 1, runtime_status: "ready", credit_cost: 0, runtime_kind: "builtin-kill-line" });
  const version = db.prepare("SELECT lifecycle_state, visibility FROM tool_versions WHERE tool_id = ? ORDER BY version DESC LIMIT 1").get(tool.id);
  assert.deepEqual({ ...version }, { lifecycle_state: "published", visibility: "public" });
  const setting = JSON.parse(db.prepare("SELECT value_json FROM platform_settings WHERE key = 'tool_product_kill_line_publication_v1'").get().value_json);
  assert.equal(setting.published, true);
});

test("kill line workspace contains the commercial P0 analysis flow", async () => {
  const source = await readFile(new URL("../src/KillLineAnalyzer.jsx", import.meta.url), "utf8");
  for (const contract of ["linear", "log", "manual", "formula", "功能评分", "演示模式", "聚焦", "导出高清 PNG", "导出可编辑 SVG"]) assert.match(source, new RegExp(contract));
  assert.doesNotMatch(source, /interview:\s*\{/);
  assert.match(source, /const newProject = \(key = "blank"\)/);
  assert.match(source, /localStorage\.setItem\(STORAGE_KEY/);
});

test("legacy official interview demo products are removed without deleting custom products", async () => {
  const source = await readFile(new URL("../src/KillLineAnalyzer.jsx", import.meta.url), "utf8");
  assert.match(source, /product\.description === "Demo 产品"/);
  assert.match(source, /product\.note === "示例数据，仅用于功能演示"/);
  assert.match(source, /retainedProducts\.length \? retainedProducts : \[blankProduct\(0\), blankProduct\(1\)\]/);
});

test("products can be hidden from the curve without deleting their data", async () => {
  const source = await readFile(new URL("../src/KillLineAnalyzer.jsx", import.meta.url), "utf8");
  assert.match(source, /visible:\s*true/);
  assert.match(source, /filter\(\(product\) => product\.visible !== false\)/);
  assert.match(source, /从图表隐藏/);
  assert.match(source, /显示到图表/);
  assert.match(source, /EyeSlash/);
});

test("nearby product markers are spread apart and retain their true-coordinate anchors", async () => {
  const source = await readFile(new URL("../src/KillLineAnalyzer.jsx", import.meta.url), "utf8");
  assert.match(source, /function spreadChartPoints/);
  assert.match(source, /minDistance = 108/);
  assert.match(source, /kill-point-leader/);
  assert.match(source, /kill-point-anchor/);
  assert.match(source, /kill-point-label/);
});

test("killed products preserve the original uploaded logo colors", async () => {
  const styles = await readFile(new URL("../src/kill-line-analyzer.css", import.meta.url), "utf8");
  assert.match(styles, /\.kill-point\.is-killed\{filter:none\}/);
  assert.match(styles, /\.kill-point\.is-killed \.kill-point-label rect\{fill:#fffafa;stroke:#fecaca\}/);
});

test("kill line uses its dedicated marketplace icon", async () => {
  const icons = await readFile(new URL("../src/ProductToolIcon.jsx", import.meta.url), "utf8");
  const icon = await readFile(new URL("../public/tool-icons-v2/product-kill-line-analyzer-v1.png", import.meta.url));
  assert.match(icons, /"product-kill-line-analyzer": "\/tool-icons-v2\/product-kill-line-analyzer-v1\.png"/);
  assert.equal(icon.subarray(1, 4).toString(), "PNG");
  assert.ok(icon.length > 10_000);
});
