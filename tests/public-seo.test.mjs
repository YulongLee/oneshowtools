import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { CORE_KEYWORDS, CORE_TOOLS, TARGET_KEYWORDS, injectSeoDocument, llmsText, pageSeo, publicToolList, seoDiscovery, sitemapXml } from "../shared/public-seo.mjs";
import { KEYWORD_PLAN, SEARCH_TOPICS } from "../shared/search-topics.mjs";
import { HOME_KEYWORDS, INTERVIEW_URL, TOOL_SEARCH_CONTENT } from "../shared/tool-search-content.mjs";
import { matchPublicTools } from "../src/public-tool-directory.mjs";

const template = await readFile(new URL("../index.html", import.meta.url), "utf8");
const render = (path, tools = CORE_TOOLS, manuals = [], options) => injectSeoDocument(template, path, tools, manuals, options);
const schemas = (html) => [...html.matchAll(/<script[^>]*type="application\/ld\+json">([^<]+)<\/script>/g)].map((match) => JSON.parse(match[1]));

test("all twenty planned keywords have exactly one primary destination, and each tool phrase matches site search", () => {
  assert.equal(CORE_KEYWORDS.length, 20);
  assert.equal(new Set(CORE_KEYWORDS).size, 20);
  const home = render("/");
  for (const keyword of HOME_KEYWORDS) assert.ok(home.includes(keyword), keyword);
  for (const [slug, guide] of Object.entries(TOOL_SEARCH_CONTENT)) {
    const html = render("/tools/" + slug);
    for (const keyword of guide.keywords) {
      assert.ok(html.includes(keyword), keyword);
      assert.equal(matchPublicTools(CORE_TOOLS, keyword)[0]?.slug, slug, keyword);
    }
  }
});

test("500 distinct target queries each have one owner and exact tool queries lead there", () => {
  const normalize = (term) => term.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, "");
  assert.equal(TARGET_KEYWORDS.length, 500);
  assert.equal(new Set(TARGET_KEYWORDS.map(normalize)).size, 500);
  assert.equal(KEYWORD_PLAN.filter(({ slug }) => slug === "interview-assistant").length, 1);
  assert.deepEqual(KEYWORD_PLAN.filter(({ core }) => core).map(({ query }) => query), CORE_KEYWORDS);
  for (const [focus, count] of [["both", 140], ["baidu", 180], ["google", 180]]) {
    assert.equal(KEYWORD_PLAN.filter((term) => term.focus === focus).length, count);
  }
  for (const { slug, query } of KEYWORD_PLAN) {
    assert.ok(normalize(query), query);
    if (slug !== "home") assert.equal(matchPublicTools(CORE_TOOLS, query)[0]?.slug, slug, query);
  }
});

test("topics answer user questions on the correct public pages and are absent from hidden pages", () => {
  const internal = CORE_TOOLS.filter((tool) => tool.runtimeKind !== "external-link");
  assert.deepEqual(Object.keys(SEARCH_TOPICS).sort(), ["home", ...internal.map(({ slug }) => slug)].sort());
  const full = llmsText(CORE_TOOLS, true);
  const questions = new Set();
  for (const [slug, topics] of Object.entries(SEARCH_TOPICS)) {
    const path = slug === "home" ? "/" : "/tools/" + slug;
    const html = render(path);
    const hidden = render(path, []);
    assert.doesNotMatch(html, /name="keywords"/);
    assert.equal(html.match(/<details>/g)?.length, topics.length);
    for (const { question, answer, both, baidu, google } of topics) {
      assert.deepEqual([both.length, baidu.length, google.length], [2, 3, 3]);
      assert.ok(question.includes(both[0]), question);
      questions.add(question);
      assert.ok(html.includes("<summary>" + question + "</summary>"), question);
      assert.ok(html.includes(answer) && full.includes(answer), question);
      if (slug !== "home") assert.ok(!hidden.includes(question) && !llmsText([], true).includes(question));
    }
  }
  assert.equal(questions.size, 60);
});

test("the authoritative catalog controls homepage, sitemap, llms files and related links without phantom tools", () => {
  const active = CORE_TOOLS.find((tool) => tool.slug === "value-ranking-tool");
  const absent = CORE_TOOLS.find((tool) => tool.slug === "product-kill-line-analyzer");
  const tools = [active, { ...absent, active: 0 }, { slug: "fortune-cat", publicationState: "testing" }];
  const manuals = [{ slug: active.slug, titleZh: "时长和费用整理说明", updatedAt: Date.UTC(2026, 11, 10) }, { slug: absent.slug }];
  assert.equal(publicToolList([]).length, 0);
  for (const document of [render("/", tools), render("/tools/" + active.slug, tools), sitemapXml(tools, manuals), llmsText(tools, true)]) {
    assert.doesNotMatch(document, /\/tools\/(?:product-kill-line-analyzer|fortune-cat)/);
  }
  assert.match(sitemapXml(tools, manuals), /\/help\/value-ranking-tool/);
  assert.match(sitemapXml(tools, manuals), /<lastmod>2026-12-10T00:00:00\.000Z<\/lastmod>/);
  assert.doesNotMatch(sitemapXml(tools), /<changefreq>|<priority>|2026-11-06/);
});

test("distinct tool pages have useful content, precise schema features and canonical URLs", () => {
  const titles = new Set();
  for (const tool of CORE_TOOLS.filter((item) => item.runtimeKind !== "external-link")) {
    const path = "/tools/" + tool.slug;
    const page = pageSeo(path);
    const html = render(path);
    assert.ok(!titles.has(page.title), page.title);
    titles.add(page.title);
    assert.ok(html.includes('rel="canonical" href="https://oneshowtools.com' + path + '"'));
    const app = schemas(html).find((entity) => entity["@type"] === "WebApplication");
    assert.ok(app);
    assert.equal(app["@id"], "https://oneshowtools.com" + path + "#app");
    const guide = TOOL_SEARCH_CONTENT[tool.slug];
    if (guide) {
      assert.deepEqual(app.featureList, guide.features);
      assert.ok(html.includes(guide.example));
      assert.ok(html.includes(guide.answer));
    }
    assert.doesNotMatch(html, /name="keywords"|FAQPage|HowTo/);
  }
  assert.equal(schemas(render("/")).find((item) => item["@type"] === "CollectionPage").mainEntity.itemListElement.length, CORE_TOOLS.length - 1);
});

test("missing tools, private views, external redirects and legal pages get distinct metadata", () => {
  const missing = "/tools/never-published";
  assert.equal(pageSeo(missing).status, 404);
  assert.equal(pageSeo(missing, [], [], { adminPreview: true }).status, 200);
  for (const html of [render(missing), render("/admin"), render("/", CORE_TOOLS, [], { privateView: true })]) {
    assert.match(html, /content="noindex,follow"/);
    assert.doesNotMatch(html, /rel="canonical"|application\/ld\+json/);
  }
  assert.doesNotMatch(render(missing), /<h1>OneShowTools 在线 AI 工具箱/);
  const privacy = render("/legal/privacy");
  assert.match(privacy, /<h1>OneShowTools 隐私政策<\/h1>/);
  assert.match(privacy, /我们处理的信息/);
  const interview = pageSeo("/tools/interview-assistant");
  assert.equal(interview.redirect, INTERVIEW_URL);
  assert.doesNotMatch(sitemapXml(), /\/tools\/interview-assistant/);
  assert.match(llmsText(), /https:\/\/mianshiwen\.cn\//);
  assert.match(render("/"), /href="https:\/\/mianshiwen\.cn\/"/);
});

test("crawler files declare the right content types and preserve private path exclusions", async () => {
  const robots = await readFile(new URL("../public/robots.txt", import.meta.url), "utf8");
  assert.match(robots, /Sitemap: https:\/\/oneshowtools\.com\/sitemap\.xml/);
  assert.match(robots, /User-agent: OAI-SearchBot/);
  assert.match(robots, /Disallow: \/admin\nDisallow: \/api\//);
  assert.match(robots, /User-agent: CCBot\nDisallow: \//);
  assert.equal(seoDiscovery("/sitemap.xml").type, "application/xml; charset=utf-8");
  assert.equal(seoDiscovery("/llms.txt").type, "text/plain; charset=utf-8");
  assert.match(seoDiscovery("/llms-full.txt").body, /## 关键事实/);
  assert.doesNotMatch(render("/"), /gameforcast\.top/);
});
