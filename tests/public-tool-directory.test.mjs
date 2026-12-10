import assert from "node:assert/strict";
import test from "node:test";
import { matchPublicTools, orderPublicTools } from "../src/public-tool-directory.mjs";
import { requestedByteRange } from "../server/byte-range.mjs";

const catalog = [
  { slug: "image-text-editor", nameZh: "字迹 · AI 视觉结构重建", nameEn: "Visual Reconstruction", publicationState: "published" },
  { slug: "ai-music-studio", nameZh: "AI 音乐工作室", nameEn: "AI Music Studio", publicationState: "published" },
  { slug: "ai-outfit-changer", nameZh: "AI 一键换装", nameEn: "AI Outfit Changer", publicationState: "published" },
  { slug: "private-music", nameZh: "音乐内测", publicationState: "testing" },
  { slug: "offline-tool", publicationState: "offline" },
];
const slugs = (tools) => tools.map(({ slug }) => slug);

test("homepage directory pinning respects publication status and does not invent tools", () => {
  assert.deepEqual(slugs(orderPublicTools(catalog)), ["ai-music-studio", "ai-outfit-changer", "image-text-editor"]);
  assert.equal(catalog[0].slug, "image-text-editor");
  assert.deepEqual(orderPublicTools([]), []);
});

test("homepage search matches both tool names and task language without a model", () => {
  const tools = orderPublicTools(catalog);
  assert.deepEqual(slugs(matchPublicTools(tools, "我想做一首歌")), ["ai-music-studio"]);
  assert.deepEqual(slugs(matchPublicTools(tools, "图片转 ＰＰＴ")), ["image-text-editor"]);
  assert.deepEqual(slugs(matchPublicTools(tools, "AI Outfit Changer")), ["ai-outfit-changer"]);
  assert.deepEqual(matchPublicTools(tools, "没有这个工具"), []);
  assert.deepEqual(matchPublicTools(tools, ""), tools);
});

test("related results never include private tools or outrank direct matches", () => {
  const tools = orderPublicTools(catalog);
  const matches = matchPublicTools(tools, "AI 音乐工作室", [
    { slug: "private-music", confidence: .99 },
    { slug: "ai-outfit-changer", confidence: .8 },
    { slug: "image-text-editor", confidence: .21 },
  ]);
  assert.deepEqual(slugs(matches), ["ai-music-studio", "ai-outfit-changer"]);
});

test("the audio preview supports open-ended, suffix and unsatisfiable byte ranges", () => {
  assert.deepEqual(requestedByteRange("bytes=0-1", 25), { start: 0, end: 1 });
  assert.deepEqual(requestedByteRange("bytes=3-", 25), { start: 3, end: 24 });
  assert.deepEqual(requestedByteRange("bytes=-2", 25), { start: 23, end: 24 });
  assert.equal(requestedByteRange("bytes=25-", 25), false);
  assert.equal(requestedByteRange(undefined, 25), null);
});
