import { HOME_KEYWORDS, INTERVIEW_URL, TOOL_SEARCH_CONTENT } from "./tool-search-content.mjs";
import { KEYWORD_PLAN, SEARCH_TOPICS } from "./search-topics.mjs";
import { LEGAL_VERSION, legalDocuments, resolveLegalDocument } from "./legal-documents.mjs";

export const SITE_URL = "https://oneshowtools.com";
export const SITE_NAME = "OneShowTools";
const OPERATOR = "杭州临平知界智能技术";
const BRAND = "OneShow AI Lab";
const BRAND_URL = "https://www.oneshowailab.com/";
export const DEFAULT_SOCIAL_IMAGE = SITE_URL + "/dashboard/oneshowtools-ai-toolkit-900.png";
export const CORE_KEYWORDS = [...HOME_KEYWORDS, ...Object.values(TOOL_SEARCH_CONTENT).flatMap(({ keywords }) => keywords)];
export const TARGET_KEYWORDS = KEYWORD_PLAN.map(({ query }) => query);
export const CORE_TOOLS = Object.entries(TOOL_SEARCH_CONTENT).map(([slug, guide]) => ({
  slug,
  nameZh: guide.title.split("｜")[0],
  descriptionZh: guide.intro,
  ...(guide.externalUrl ? { runtimeKind: "external-link", runtimeUrl: guide.externalUrl } : {}),
}));
const LEGAL_LINKS = [
  ["/legal/terms", "用户服务协议"],
  ["/legal/privacy", "隐私政策"],
  ["/legal/credits", "积分与退款规则"],
];
const HOME_TITLE = "在线 AI 工具箱｜图片、音乐、学习与产品分析 - OneShowTools";
const HOME_DESCRIPTION = "OneShowTools 是面向中文用户的在线 AI 工具箱。按任务查找实用 AI 工具：图片转可编辑 PPT、AI 音乐生成、拍照识别食物热量、英语阅读及性价比排名。";
export const HOME_ANSWER = "OneShowTools 是面向中文用户的在线 AI 工具箱，可以按任务找到图片、音乐、饮食、学习和产品分析工具。例如，字迹可将图片里的文字重建为 PPTX 文本框，音乐工作室支持按提示生成配乐，性价比排名工具能按每小时价格排序。";

const esc = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const jsonLd = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const safeSlug = (slug) => typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const BRAND_TITLE = " - " + SITE_NAME;
const excerpt = (value, count = 120) => value.length > count ? value.slice(0, count).trimEnd() + "…" : value;
const md = (text) => String(text).replace(/\s+/g, " ").replace(/([\\[\]<>])/g, "\\$1").trim();

export function toolPublicHref(tool) {
  if (tool.runtimeKind === "external-link" && tool.slug === "interview-assistant") {
    try {
      const target = new URL(tool.runtimeUrl);
      if (target.origin === new URL(INTERVIEW_URL).origin && !target.username && !target.password) return target.href;
    } catch { /* keep the local link for an invalid configuration */ }
  }
  return "/tools/" + encodeURIComponent(tool.slug);
}

export function publicToolList(tools = CORE_TOOLS) {
  return [...new Map(tools.filter((tool) => safeSlug(tool.slug) && (tool.active == null || Boolean(tool.active))
    && (!tool.publicationState || tool.publicationState === "published")).map((tool) => {
      const guide = TOOL_SEARCH_CONTENT[tool.slug];
      return [tool.slug, {
        ...tool,
        nameZh: tool.nameZh || tool.name_zh || guide?.keywords[0] || tool.slug,
        descriptionZh: tool.descriptionZh || tool.description_zh || guide?.intro || "",
        guide,
      }];
    })).values()];
}

export function relatedPublicTools(slug, tools) {
  const bySlug = new Map(publicToolList(tools).map((tool) => [tool.slug, tool]));
  return (TOOL_SEARCH_CONTENT[slug]?.related || []).flatMap((related) => bySlug.has(related) ? [bySlug.get(related)] : []);
}

function cleanPathname(pathname) {
  return pathname === "/index.html" ? "/" : String(pathname || "/").replace(/\/$/, "") || "/";
}

export function pageSeo(pathname = "/", tools = CORE_TOOLS, manuals = [], { privateView = false, adminPreview = false } = {}) {
  const path = cleanPathname(pathname);
  if (path === "/") return { kind: "home", pathname: path, title: HOME_TITLE, description: HOME_DESCRIPTION, noindex: privateView };

  const legal = resolveLegalDocument(path);
  if (legal) {
    const document = legalDocuments["zh-CN"][legal];
    return { kind: "legal", pathname: path, title: document.title, description: document.intro, document, noindex: privateView };
  }

  const match = path.match(/^\/(tools|help)\/([a-z0-9-]+)$/);
  if (match) {
    const [, type, slug] = match;
    const tool = publicToolList(tools).find((item) => item.slug === slug);
    if (type === "tools" && tool) {
      const href = toolPublicHref(tool);
      if (href.startsWith("https://")) return { kind: "external", pathname: path, title: tool.guide?.title || tool.nameZh, description: tool.guide?.intro || tool.descriptionZh, noindex: true, redirect: href };
      const guide = tool.guide;
      return { kind: "tool", tool, pathname: path, title: (guide?.title || tool.nameZh) + BRAND_TITLE, description: excerpt(guide?.intro || tool.descriptionZh), noindex: privateView };
    }
    if (type === "help" && tool) {
      const manual = manuals.find((entry) => entry.slug === slug);
      if (manual) return { kind: "manual", manual, tool, pathname: path, title: manual.titleZh + BRAND_TITLE, description: manual.summaryZh, noindex: privateView };
    }
    return { kind: "unavailable", pathname: path, title: "页面暂不可用" + BRAND_TITLE, description: "该工具或说明不存在，或者暂未公开。可返回 OneShowTools 工具目录查看已上线工具。", noindex: true, status: adminPreview ? 200 : 404 };
  }
  return { kind: "private", pathname: path, title: SITE_NAME, description: "OneShowTools 工作台", noindex: true };
}

function toolLinks(tools) {
  return tools.map((tool) => '<li><a href="' + esc(toolPublicHref(tool)) + '"><strong>' + esc(tool.nameZh) + '</strong></a><span>' + esc(tool.descriptionZh) + '</span></li>').join("");
}
const siteLinks = LEGAL_LINKS.map(([href, text]) => '<a href="' + href + '">' + text + '</a>').join("");
const shell = (article) => '<main id="seo-static-shell" class="seo-static-shell"><header><a href="/"><strong>OneShowTools</strong></a><nav><a href="/#tools">工具目录</a></nav></header>' + article + '<footer>' + siteLinks + '</footer></main>';

function topicSection(slug) {
  const topics = SEARCH_TOPICS[slug];
  if (!Array.isArray(topics)) return "";
  return '<section><h2>常见问题</h2>' + topics.map(({ question, answer }) =>
    '<details><summary>' + esc(question) + '</summary><p>' + esc(answer) + '</p></details>').join("") + '</section>';
}

function homeShell(tools) {
  return shell('<article><h1>OneShowTools 在线 AI 工具箱</h1><p>' + esc(HOME_ANSWER) + '</p>'
    + '<section id="tools"><h2>在线 AI 工具目录</h2><p>按用途选择工具。运行前可在对应页面确认是否需要登录和消耗积分。</p><ul>' + toolLinks(tools) + '</ul></section>'
    + '<section><h2>如何选用实用 AI 工具？</h2><p>需要编辑图片里的文字，先看输出是可编辑 PPTX、SVG 还是成品 PNG。需要比较消费方案，单看小时价格可用性价比排名，同时看价格和功能可用斩杀线。</p></section>'
    + topicSection("home")
    + '<section><h2>关于 OneShowTools</h2><p>OneShowTools 由' + OPERATOR + '运营，是 <a href="' + BRAND_URL + '">' + BRAND + '</a> 旗下的工具平台。涉及个人信息的素材，请先查看隐私政策。</p></section></article>');
}

function toolShell(tool, tools) {
  const guide = tool.guide;
  const related = relatedPublicTools(tool.slug, tools);
  return shell('<article><h1>' + esc(guide?.title || tool.nameZh) + '</h1><p>' + esc(guide?.intro || tool.descriptionZh) + '</p>'
    + (guide?.steps ? '<section><h2>使用步骤</h2><ol>' + guide.steps.map((step) => '<li>' + esc(step) + '</li>').join("") + '</ol><p>' + esc(guide.example) + '</p></section>'
      + '<section><h2>' + esc(guide.question) + '</h2><p>' + esc(guide.answer) + '</p></section>' : "")
    + topicSection(tool.slug)
    + (related.length ? '<section><h2>相关工具</h2><ul>' + toolLinks(related) + '</ul></section>' : "") + '</article>');
}

function shellFor(page, tools) {
  switch (page.kind) {
    case "home": return homeShell(tools);
    case "tool": return toolShell(page.tool, tools);
    case "legal": return shell('<article><h1>' + esc(page.document.title) + '</h1><p>' + esc(page.document.intro) + '</p><p>生效及更新日期：<time datetime="' + LEGAL_VERSION + '">' + LEGAL_VERSION + '</time></p>'
      + page.document.sections.map(([title, body]) => '<section><h2>' + esc(title) + '</h2><p>' + esc(body) + '</p></section>').join("") + '</article>');
    case "manual": return shell('<article><h1>' + esc(page.manual.titleZh) + '</h1><p>' + esc(page.description) + '</p><p><a href="' + esc(toolPublicHref(page.tool)) + '">打开' + esc(page.tool.nameZh) + '</a></p>'
      + String(page.manual.contentZh || "").split(/\n{2,}/).filter(Boolean).map((text) => '<p>' + esc(text) + '</p>').join("") + '</article>');
    case "external": return shell('<article><h1>' + esc(page.title) + '</h1><p>' + esc(page.description) + '</p><p><a href="' + esc(page.redirect) + '">前往面试稳官网</a></p></article>');
    default: return shell('<article><h1>' + esc(page.title) + '</h1><p>' + esc(page.description) + '</p><a href="/#tools">返回工具目录</a></article>');
  }
}

function schemasFor(page, tools) {
  if (page.noindex) return [];
  const canonical = SITE_URL + page.pathname;
  const organization = { "@type": "Organization", "@id": SITE_URL + "/#organization", name: SITE_NAME, url: SITE_URL + "/", logo: SITE_URL + "/brand/oneshowtools-mark-512.png", legalName: OPERATOR, brand: { "@type": "Brand", name: BRAND, url: BRAND_URL } };
  const website = { "@type": "WebSite", "@id": SITE_URL + "/#website", url: SITE_URL + "/", name: SITE_NAME, inLanguage: "zh-CN", publisher: { "@id": organization["@id"] } };
  const webPage = { "@type": "WebPage", "@id": canonical + "#webpage", url: canonical, name: page.title, description: page.description, inLanguage: "zh-CN", isPartOf: { "@id": website["@id"] } };
  const entities = [organization, website, webPage];
  if (page.kind === "home") {
    webPage["@type"] = "CollectionPage";
    webPage.mainEntity = { "@type": "ItemList", itemListElement: tools.filter((tool) => toolPublicHref(tool).startsWith("/")).map((tool, index) => ({
      "@type": "ListItem", position: index + 1, name: tool.nameZh, url: SITE_URL + toolPublicHref(tool),
    })) };
  }
  if (page.kind === "tool") {
    const { tool } = page;
    const app = { "@type": tool.runtimeKind === "desktop-product" ? "SoftwareApplication" : "WebApplication", "@id": canonical + "#app", name: tool.nameZh, url: canonical, description: tool.guide?.intro || tool.descriptionZh, applicationCategory: "UtilitiesApplication", inLanguage: "zh-CN", provider: { "@id": organization["@id"] } };
    if (app["@type"] === "WebApplication") app.browserRequirements = "Requires JavaScript";
    if (typeof tool.creditCost === "number" && tool.creditCost > 0) app.isAccessibleForFree = false;
    if (tool.guide?.features) app.featureList = tool.guide.features;
    webPage.mainEntity = { "@id": app["@id"] };
    entities.push(app);
  }
  if (page.kind === "tool" || page.kind === "manual") entities.push({ "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL + "/" },
    { "@type": "ListItem", position: 2, name: page.kind === "manual" ? page.manual.titleZh : page.tool.nameZh, item: canonical },
  ] });
  if (page.kind === "legal") webPage.dateModified = LEGAL_VERSION;
  return entities.map((entity) => ({ "@context": "https://schema.org", ...entity }));
}

export function injectSeoDocument(html, pathname = "/", tools = CORE_TOOLS, manuals = [], options) {
  const published = publicToolList(tools);
  const page = pageSeo(pathname, published, manuals, options);
  const canonical = page.redirect || SITE_URL + page.pathname;
  const dynamic = '<meta property="og:type" content="website" /><meta property="og:site_name" content="OneShowTools" /><meta property="og:locale" content="zh_CN" />'
    + '<meta property="og:title" content="' + esc(page.title) + '" /><meta property="og:description" content="' + esc(page.description) + '" /><meta property="og:url" content="' + esc(canonical) + '" /><meta property="og:image" content="' + DEFAULT_SOCIAL_IMAGE + '" />'
    + '<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="' + esc(page.title) + '" /><meta name="twitter:description" content="' + esc(page.description) + '" /><meta name="twitter:image" content="' + DEFAULT_SOCIAL_IMAGE + '" />'
    + schemasFor(page, published).map((schema) => '<script data-page="' + esc(page.pathname) + '" class="ost-public-schema" type="application/ld+json">' + jsonLd(schema) + '</script>').join("\n");
  return String(html)
    .replace(/<title>[\s\S]*?<\/title>/i, () => '<title>' + esc(page.title) + '</title>')
    .replace(/<meta\s+name="description"[^>]*>/i, () => '<meta name="description" content="' + esc(page.description) + '" />')
    .replace(/<meta\s+name="robots"[^>]*>/i, () => '<meta name="robots" content="' + (page.noindex ? "noindex,follow" : "index,follow") + '" />')
    .replace(/<link\s+rel="canonical"[^>]*>/i, () => page.noindex && !page.redirect ? "" : '<link rel="canonical" href="' + esc(canonical) + '" />')
    .replace("<!-- seo:dynamic -->", () => dynamic)
    .replace(/<!-- seo:static:start -->[\s\S]*?<!-- seo:static:end -->/, () => '<!-- seo:static:start -->' + shellFor(page, published) + '<!-- seo:static:end -->');
}

export function sitemapXml(tools = CORE_TOOLS, manuals = []) {
  const published = publicToolList(tools);
  const urls = [["/"], ...published.filter((tool) => toolPublicHref(tool).startsWith("/")).map((tool) => [toolPublicHref(tool)]),
    ...LEGAL_LINKS.map(([path]) => [path, LEGAL_VERSION]),
    ...manuals.filter((manual) => published.some((tool) => tool.slug === manual.slug)).map((manual) => {
      const date = manual.updatedAt == null ? null : new Date(manual.updatedAt);
      return ["/help/" + manual.slug, date && Number.isFinite(date.getTime()) ? date.toISOString() : null];
    })];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(([path, lastmod]) => "  <url><loc>" + esc(SITE_URL + path) + "</loc>" + (lastmod ? "<lastmod>" + lastmod + "</lastmod>" : "") + "</url>").join("\n")
    + "\n</urlset>\n";
}

export function llmsText(tools = CORE_TOOLS, full = false) {
  const published = publicToolList(tools);
  const urlFor = (tool) => toolPublicHref(tool).startsWith("/") ? SITE_URL + toolPublicHref(tool) : toolPublicHref(tool);
  const rows = published.map((tool) => "- [" + md(tool.nameZh) + "](" + urlFor(tool) + "): " + md(tool.guide ? excerpt(tool.guide.intro, 160) : tool.descriptionZh)).join("\n");
  const facts = full ? [...SEARCH_TOPICS.home, ...published.filter(({ guide }) => guide?.question)
    .flatMap(({ slug, guide }) => [guide, ...(SEARCH_TOPICS[slug] ?? [])])]
    .map(({ question, answer }) => "### " + question + "\n\n" + answer).join("\n\n") : "";
  return "# OneShowTools\n\n> " + HOME_DESCRIPTION + "\n\n## 核心工具\n\n" + rows
    + "\n\n## 平台说明\n\n- [OneShowTools 首页](" + SITE_URL + "/): 查找已上线工具。\n"
    + LEGAL_LINKS.map(([path, title]) => "- [" + title + "](" + SITE_URL + path + ")").join("\n")
    + (full ? "\n\n## 关键事实\n\n" + HOME_ANSWER + "\n\n运营方：" + OPERATOR + "。登录与积分要求以各个工具页面为准。\n\n" + facts : "") + "\n";
}

export function seoDiscovery(pathname, tools = CORE_TOOLS, manuals = []) {
  if (pathname === "/sitemap.xml") return { type: "application/xml; charset=utf-8", body: sitemapXml(tools, manuals) };
  if (pathname === "/llms.txt" || pathname === "/llms-full.txt") return { type: "text/plain; charset=utf-8", body: llmsText(tools, pathname === "/llms-full.txt") };
  return null;
}

