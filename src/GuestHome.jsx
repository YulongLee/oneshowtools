import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowsLeftRight, BookOpenText, Coins, FolderOpen, List, MagnifyingGlass, PlugsConnected, Robot, SquaresFour, Pause, Play, Translate, X } from "@phosphor-icons/react";
import { matchPublicTools, orderPublicTools } from "./public-tool-directory.mjs";
import { HOME_ANSWER, toolPublicHref } from "../shared/public-seo.mjs";
import { SearchTopics } from "./SearchTopics.jsx";
import { HomeStorySample } from "./HomeStorySample.jsx";
import { StoryCarousel } from "./StoryCarousel.jsx";

const copyByLanguage = {
  zh: {
    landingNav: { tools: "工具市场", examples: "使用演示", platform: "AI Runtime", agents: "AI Agent", how: "使用方式", pricing: "定价" }, navLabel: "网站导航", menu: "菜单", brandHome: "OneShowTools 首页",
    eyebrow: "在线 AI 工具箱",
    title: ["工作、学习、创作，", "都有顺手的 AI 工具"],
    intro: "不用记住工具名，直接搜索你想做的事。登录后，在工作台查看进度、管理文件。",
    searchLabel: "搜索工具", placeholder: "搜工具，或说说想做的事", search: "搜索", clear: "清除搜索", browse: "浏览所有工具", login: "登录", start: "免费开始",
    popular: "试试搜",
    featured: "热门工具", seeAll: "全部工具",
    directory: "工具目录", categories: "工具分类", all: "全部工具", load: "显示更多工具", reset: "清空筛选", retry: "重新加载",
    loading: "正在加载已上线工具…", error: "工具目录暂时没有加载成功", empty: "目前没有已发布的工具", noMatch: "没有找到匹配的工具", noMatchHint: "试试更短的关键词，或浏览全部工具。", searching: "正在查找相关工具…",
    totalLabel: (count) => `${count} 个已上线工具`, resultsLabel: (count) => `${count} 个匹配工具`, categoryLabel: (count) => `${count} 个工具`,
    external: "独立产品", free: "免费", credits: (count) => `${count} 积分/次`, lifetime: (count) => `${count} 积分兑换`,
    why: "一个账号，管理工具和作品",
    capabilityCards: [["实用 AI 工具", "覆盖创作、学习和产品分析等常见任务。"], ["统一 AI Runtime", "支持多模型接入与统一管理。"], ["AI Agent", "在工作台选择并运行已发布的模板。"], ["统一积分体系", "各工具共享同一账户的积分余额。"], ["文件与任务管理", "登录后可查看任务记录和保存的文件。"]],
    stepsTitle: "如何使用 OneShowTools", steps: [["选择工具", "按分类或搜索找到适合的工具"], ["输入需求", "填写需求或上传素材"], ["AI 处理", "平台将任务交给对应的工具处理"], ["获取结果", "查看、保存或下载结果"]],
    ctaTitle: "工具如何收费？", ctaBody: "部分工具免费，其他工具按次扣除积分或一次兑换。提交前可查看费用。", pricingRules: "积分与退款规则",
    footer: "创作、学习和产品分析工具箱", product: "产品", resources: "资源", company: "公司", support: "支持",
  },
  en: {
    landingNav: { tools: "Tools", examples: "Demos", platform: "AI Runtime", agents: "AI Agents", how: "How it works", pricing: "Pricing" }, navLabel: "Site navigation", menu: "Menu", brandHome: "OneShowTools home",
    eyebrow: "Online AI tools",
    title: ["AI tools for work,", "learning and creativity"],
    intro: "Search by what you want to do, even if you don’t know the tool’s name. Sign in to track tasks and manage files in one workspace.",
    searchLabel: "Search tools", placeholder: "Search tools or tasks", search: "Search", clear: "Clear search", browse: "Browse all tools", login: "Log in", start: "Start free",
    popular: "Try",
    featured: "Popular", seeAll: "All tools",
    directory: "Tool directory", categories: "Tool categories", all: "All tools", load: "Show more tools", reset: "Clear filters", retry: "Retry",
    loading: "Loading published tools…", error: "The tool directory is temporarily unavailable", empty: "No tools have been published yet", noMatch: "No matching tools", noMatchHint: "Try a shorter term or browse all tools.", searching: "Looking for related tools…",
    totalLabel: (count) => `${count} published tools`, resultsLabel: (count) => `${count} matches`, categoryLabel: (count) => `${count} tools`,
    external: "Independent product", free: "Free", credits: (count) => `${count} credits / run`, lifetime: (count) => `${count} credits · lifetime`,
    why: "One account for your tools and files", whySub: "Manage your model connections, tasks, files and credits from the same workspace.",
    capabilityCards: [["Online AI tools", "Create content, learn, and compare products."], ["Unified AI Runtime", "Manage supported model connections in one place."], ["AI Agents", "Run published agent templates from the workspace."], ["One credit system", "Supported tools share one account balance."], ["Files and tasks", "Log in to manage your saved files and task history."]],
    stepsTitle: "How OneShowTools works", steps: [["Choose a tool", "Find a tool by category or search"], ["Describe the task", "Enter your request or upload files"], ["AI processes", "The platform routes work to the right tool"], ["Get the result", "Review, save, or download the result"]],
    ctaTitle: "How much do tools cost?", ctaBody: "Some tools are free. Others show their per-use or one-time credit cost before you submit.", pricingRules: "Credits and refunds",
    footer: "A unified AI tools platform for everyday work.", product: "Product", resources: "Resources", company: "Company", support: "Support",
  },
};
const shortcuts = {
  'ai-music-studio': ['AI 音乐工作室','写词谱曲','Music studio','Create a song'],
  'ai-outfit-changer': ['AI 一键换装','试穿新造型','AI outfits','Try a new look'],
  'word-immersion': ['词浸英语','沉浸式阅读','Word immersion','Read in English'],
  'product-kill-line-analyzer': ['斩杀线','对比产品竞争力','Kill line','Compare products'],
  'hang-la-tier-list-generator': ['夯拉排行榜','制作分级榜单','Tier lists','Rank anything'],
  'mbti-personality-test': ['MBTI 自测','了解性格偏好','MBTI test','Explore personality']
};
const heroSlugs = Object.keys(shortcuts);
function shortcut(tool, en) {
  const row = shortcuts[tool.slug];
  return row ? row.slice(en ? 2 : 0) : en ? [tool.nameEn, tool.descriptionEn] : [tool.nameZh, tool.descriptionZh];
}
const capabilityIcons = [SquaresFour, PlugsConnected, Robot, Coins, FolderOpen];
const taskPrompts = {
  "ai-music-studio": ["写歌", "Make a song"],
  "ai-outfit-changer": ["试穿", "Try on"],
  "word-immersion": ["学英语", "English reading"],
  "product-kill-line-analyzer": ["产品对比", "Kill line"],
};
const PAGE_SIZE = 12;

function ToolLink({ tool, onRun, className, children, style }) {
  return <a className={className} style={style} href={toolPublicHref(tool)} onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onRun(tool);
  }}>{children}</a>;
}

function ToolOrbit({ featuredTools, isEn, onRun, ToolIcon }) {
  return <div className="landing-orbit" aria-label={isEn ? 'Featured tools' : '精选工具'}>
    <svg viewBox="0 0 600 420" aria-hidden="true">
      <g fill="none" stroke="#b6c8ff" transform="rotate(-16 300 210)">
        <ellipse cx="300" cy="210" rx="295" ry="128" />
        <ellipse cx="300" cy="210" rx="240" ry="165" strokeDasharray="4 6" />
        <ellipse cx="300" cy="210" rx="191" ry="104" stroke="#dce6ff" />
      </g>
      <g fill="#8198ef" stroke="white" strokeWidth="2">
        <circle cx="291" cy="43" r="5" />
        <circle cx="128" cy="348" r="5" />
        <circle cx="522" cy="270" r="6" />
      </g>
    </svg>
    <div className="orbit-core"><img src="/brand/oneshowtools-mark-512.png" alt="" /></div>
    <div className="orbit-tool-layer">{featuredTools.map((tool, index) =>
      <ToolLink key={tool.id} className="orbit-card" tool={tool} onRun={onRun}
        style={{ "--phase": `${index * 360 / featuredTools.length - 123}deg` }}>
        <ToolIcon tool={tool} size={34} loading="eager" /><span>{isEn ? tool.nameEn : tool.nameZh}</span>
      </ToolLink>
    )}</div>
  </div>;
}

// RMS levels from the preview track, in 300 ms intervals.
const levels = [4,10,9,12,14,13,13,8,7,9,7,7,6,7,6,5,5,6,6,5,5,7,8,7,10,8,9,7,9,7,9,9,10,13,16,19,30,7,3,6];
const clipSeconds = 12;

function MusicPreview({ isEn }) {
  const audio = useRef(null);
  useEffect(() => {
    const element = audio.current;
    return () => element.pause();
  }, []);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [failed, setFailed] = useState(false);
  const Icon = playing ? Pause : Play;
  const action = playing ? (isEn ? "Pause" : "暂停") : (isEn ? "Listen" : "试听");
  function toggle() {
    setFailed(false);
    if (audio.current.paused) audio.current.play().catch(() => setFailed(true));
    else audio.current.pause();
  }
  return <div className="home-player">
    <audio ref={audio} src="/landing/city-after-dark-preview.mp3" preload="none"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onEnded={() => setElapsed(0)} onTimeUpdate={e => setElapsed(e.currentTarget.currentTime)} />
    <button type="button" onClick={toggle}><Icon weight="fill" size={16} />
      {failed ? copyByLanguage[isEn ? "en" : "zh"].retry : action}
    </button>
    <span className="home-wave" aria-hidden="true">
      {levels.map((height, index) => <i key={index} data-played={index * .3 < elapsed} style={{height}} />)}
    </span>
    <span className="home-time" aria-label={isEn ? "Time remaining" : "剩余时间"}>0:{String(clipSeconds - Math.min(clipSeconds, Math.floor(elapsed))).padStart(2, "0")}</span>
  </div>;
}

function OutfitPreview({ isEn }) {
  const [view, setView] = useState(0);
  const names = isEn ? ["Compare", "Original", "Result"] : ["前后对比", "原图", "换装后"];
  return <>
    <div className="home-look" data-view={view}>
      <img width="1200" height="800" src="/landing/live-capabilities-showcase.webp"
        alt={isEn ? ["White and navy outfits side by side", "White outfit", "Navy outfit"][view]
          : ["白色休闲装和深蓝连体裤对比", "白色休闲装", "深蓝连体裤"][view]} />
    </div>
    <div className="home-looks" role="group" aria-label={isEn ? "Outfit preview" : "换装预览"}>
      {names.map((name, i) => <button key={name} type="button" aria-pressed={view === i} onClick={() => setView(i)}>
        {i === 0 && <ArrowsLeftRight size={16} />}{name}
      </button>)}
    </div>
  </>;
}

function Sample({ isEn, music, tool, onRun }) {
  return <article className={music ? "home-sample song" : "home-sample fashion"}>
    <h3>{isEn ? tool.nameEn : tool.nameZh}</h3>
    <p>{music ? (isEn ? "A night drive, set to music" : "把城市夜色写成一首歌") : (isEn ? "From casual to formal" : "同一张照片，两套穿搭")}</p>
    {music ? <MusicPreview isEn={isEn} /> : <OutfitPreview isEn={isEn} />}
    <ToolLink tool={tool} onRun={onRun}>
      {isEn ? "Try it" : music ? "创作音乐" : "试试换装"}<ArrowRight size={16} />
    </ToolLink>
  </article>;
}

export function GuestHome({ locale, tools, manuals = [], categories, labels, catalogStatus, onReload, onAuth, onLocale, onRun, searchRelated, Brand, ToolIcon }) {
  const isEn = locale === "en";
  const copy = copyByLanguage[isEn ? "en" : "zh"];
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [related, setRelated] = useState({ query: "", results: [], pending: false });
  const directory = useRef(null);
  const mobileMenu = useRef(null);
  const searchInput = useRef(null);
  const publicTools = useMemo(() => orderPublicTools(tools), [tools]);
  const categoryRows = categories.filter(({ id, accepts }) => id === "all" || publicTools.some((tool) => accepts.includes(tool.category)));
  const activeCategory = categoryRows.find(({ id }) => id === category);
  const categoryTools = activeCategory && category !== "all" ? publicTools.filter((tool) => activeCategory.accepts.includes(tool.category)) : publicTools;
  const matches = matchPublicTools(categoryTools, query, related.query === query ? related.results : []);
  const pending = related.query === query && related.pending;
  const catalogReady = catalogStatus === "ready";

  useEffect(() => {
    if (!query || query.length < 2 || !catalogReady) return undefined;
    const controller = new AbortController();
    let active = true;
    setRelated({ query, results: [], pending: true });
    searchRelated(query, controller.signal)
      .then((results) => { if (active) setRelated({ query, results, pending: false }); })
      .catch(() => { if (active) setRelated({ query, results: [], pending: false }); });
    return () => { active = false; controller.abort(); };
  }, [query, catalogReady, searchRelated]);

  const initialSection = useRef(window.location.hash);
  useEffect(() => {
    // The samples and shortcuts above the anchor arrive with the catalog.
    if (catalogStatus === "loading" || !initialSection.current) return;
    const hash = initialSection.current;
    initialSection.current = "";
    if (window.location.hash !== hash) return;
    if (hash === "#tools") directory.current?.scrollIntoView({ block: "start" });
    else if (Object.hasOwn(copy.landingNav, hash.slice(1)) || hash === "#resources") document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [catalogStatus, copy]);

  useEffect(() => {
    function dismissMenu(event) {
      const menu = mobileMenu.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", dismissMenu);
    document.addEventListener("focusin", dismissMenu);
    return () => {
      document.removeEventListener("pointerdown", dismissMenu);
      document.removeEventListener("focusin", dismissMenu);
    };
  }, []);

  function goToDirectory() {
    if (window.location.hash !== "#tools") window.history.replaceState(window.history.state, "", "#tools");
    directory.current?.focus({ preventScroll: true });
    directory.current?.scrollIntoView({ block: "start" });
  }
  function resetFilters() {
    setInput(""); setQuery(""); setCategory("all"); setLimit(PAGE_SIZE); setRelated({ query: "", results: [], pending: false });
  }
  function browseAll(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (mobileMenu.current) mobileMenu.current.open = false;
    resetFilters();
    goToDirectory();
  }
  function searchFor(value) {
    const next = value.trim();
    setInput(value);
    if (!next) { resetFilters(); goToDirectory(); return; }
    if (next !== query) setRelated({ query: next, results: [], pending: next.length >= 2 && catalogReady });
    setQuery(next); setCategory("all"); setLimit(PAGE_SIZE);
    goToDirectory();
  }
  function submit(event) {
    event.preventDefault();
    searchFor(input);
  }
  const price = (tool) => {
    const count = Number(tool.creditCost || 0).toLocaleString(locale);
    if (tool.runtimeKind === "external-link") return copy.external;
    if (tool.runtimeKind === "desktop-product") return copy.lifetime(count);
    return Number(tool.creditCost || 0) > 0 ? copy.credits(count) : copy.free;
  };

  const featuredTools = [...heroSlugs.map((slug) => publicTools.find((tool) => tool.slug === slug)).filter(Boolean), ...publicTools.filter((tool) => !heroSlugs.includes(tool.slug))].slice(0, 6);
  const prompts = featuredTools.filter(tool => taskPrompts[tool.slug]);
  const examples = featuredTools.filter(tool => heroSlugs.includes(tool.slug));
  const navLinks = (mobile = false) => Object.entries(copy.landingNav).map(([id, label]) => {
    if (id === "examples" && (!catalogReady || !examples.length)) return null;
    return <a key={id} href={`#${id}`} onClick={id === "tools" ? browseAll : mobile ? () => { mobileMenu.current.open = false; } : undefined}>{label}</a>;
  });
  const suggestions = catalogReady && input.trim() ? matchPublicTools(publicTools, input.trim(), []).slice(0, 4) : [];

  return <div className="guest-shell commercial-home" lang={isEn ? "en" : "zh-Hans"}>
    <header className="guest-header commercial-header">
      <a href="/" aria-label={copy.brandHome}><Brand /></a>
      <nav className="landing-desktop-nav" aria-label={copy.navLabel}>{navLinks()}</nav>
      <div>
        <button type="button" className="locale-button" onClick={onLocale}><Translate size={16} />{labels.language}</button>
        <button type="button" className="landing-login" onClick={onAuth}>{copy.login}</button>
        <button type="button" className="primary-button" onClick={onAuth}>{copy.start}</button>
        <details className="landing-mobile-menu" ref={mobileMenu} onKeyDown={(event) => {
          if (event.key === "Escape" && mobileMenu.current.open) {
            mobileMenu.current.open = false;
            mobileMenu.current.querySelector("summary")?.focus();
          }
        }}>
          <summary aria-label={copy.menu}><List size={20} /></summary>
          <nav aria-label={copy.navLabel}>{navLinks(true)}
            <button type="button" onClick={() => { mobileMenu.current.open = false; onAuth(); }}>{copy.login}</button>
            <button type="button" onClick={() => { mobileMenu.current.open = false; onLocale(); }}>{isEn ? "简体中文" : "English"}</button>
          </nav>
        </details>
      </div>
    </header>
    <main id="top">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="home-eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title[0]}<br /><span>{copy.title[1]}</span></h1>
          <p>{copy.intro}</p>
          <form onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }} onKeyDown={e => { if (e.key === "Escape") setFocused(false); }} className="landing-search" role="search" onSubmit={submit}>
            <MagnifyingGlass size={21} aria-hidden="true" />
            <input ref={searchInput} type="text" inputMode="search" enterKeyHint="search" maxLength={120} aria-label={copy.searchLabel} placeholder={copy.placeholder} value={input} onChange={(event) => { setInput(event.target.value); setFocused(true); }} />
            {input && <button className="landing-search-clear" type="button" aria-label={copy.clear} onClick={() => { resetFilters(); searchInput.current?.focus(); }}><X size={16} /></button>}
            <button type="submit" aria-label={copy.search}>{copy.search}<ArrowRight size={16} /></button>
            {focused && suggestions.length > 0 && <div className="home-suggest">{suggestions.map(tool => <ToolLink key={tool.id} tool={tool} onRun={onRun}><ToolIcon tool={tool} size={18} />{isEn ? tool.nameEn : tool.nameZh}</ToolLink>)}</div>}
          </form>
          {catalogReady && prompts.length > 0 && <div className="landing-popular">
            <span>{copy.popular}</span>
            {prompts.map(tool => {
              const task = taskPrompts[tool.slug][isEn ? 1 : 0];
              return <button type="button" key={tool.id} onClick={() => searchFor(task)}>{task}</button>;
            })}
          </div>}
        </div>
        <ToolOrbit featuredTools={catalogReady ? featuredTools : []} isEn={isEn} onRun={onRun} ToolIcon={ToolIcon} />
      </section>

      {catalogReady && featuredTools.length > 0 && <section className="landing-section landing-hot-tools">
        <header><h2>{copy.featured}</h2><a href="#tools" onClick={browseAll}>{copy.seeAll}<ArrowRight size={16} /></a></header>
        <div className="landing-hot-list">{featuredTools.map(tool => <ToolLink key={tool.id} tool={tool} onRun={onRun}>
          <ToolIcon tool={tool} size={28} /><span><strong>{shortcut(tool,isEn)[0]}</strong><small>{shortcut(tool,isEn)[1]}</small></span>
        </ToolLink>)}</div>
      </section>}
      {catalogReady && examples.length > 0 &&
        <StoryCarousel key={examples.map(tool => tool.slug).join(",")} items={examples} isEn={isEn}>
          {tool => tool.slug === "ai-music-studio" || tool.slug === "ai-outfit-changer"
            ? <Sample key={tool.id} isEn={isEn} music={tool.slug === "ai-music-studio"} tool={tool} onRun={onRun} />
            : <HomeStorySample key={tool.id} tool={tool} isEn={isEn} onRun={onRun} ToolLink={ToolLink} ToolIcon={ToolIcon} />}
        </StoryCarousel>}

      <section className="landing-section landing-directory" id="tools" aria-labelledby="home-directory-title">
        <header className="home-section-heading" tabIndex={-1} ref={directory}>
          <h2 id="home-directory-title">{copy.directory}</h2>
          {query && <button className="query-reset" onClick={resetFilters}><span>{query}</span><X size={16} /><span>{copy.reset}</span></button>}
          {catalogReady && <span className="home-count" role="status">{query ? (pending ? copy.searching : copy.resultsLabel(matches.length)) : category === "all" ? copy.totalLabel(publicTools.length) : copy.categoryLabel(matches.length)}</span>}
        </header>
        {catalogReady && publicTools.length > 0 && <nav className="home-filters" aria-label={copy.categories}>
          {categoryRows.map(({ id }) => <button key={id} type="button" aria-pressed={category === id} onClick={() => { setCategory(id); setLimit(PAGE_SIZE); }}>{id === "all" ? copy.all : labels[id]}</button>)}
        </nav>}
        {catalogStatus === "loading" ? <p className="home-state" role="status">{copy.loading}</p>
          : catalogStatus === "error" ? <div className="home-state"><p role="status">{copy.error}</p><button type="button" className="home-button home-secondary" onClick={onReload}>{copy.retry}</button></div>
          : publicTools.length === 0 ? <p className="home-state" role="status">{copy.empty}</p>
          : matches.length > 0 ? <ul className="home-tool-grid">{matches.slice(0, limit).map((tool) => <li key={tool.id}><ToolLink tool={tool} onRun={onRun} className="home-tool-link">
            <ToolIcon tool={tool} size={22} weight="regular" />
            <div className="home-tool-copy"><strong>{isEn ? tool.nameEn : tool.nameZh}</strong><p>{isEn ? tool.descriptionEn : tool.descriptionZh}</p><small>{price(tool)}</small></div><ArrowRight size={16} aria-hidden="true" />
          </ToolLink></li>)}</ul>
          : pending ? <p className="home-state" role="status">{copy.searching}</p>
          : <div className="home-state"><strong>{copy.noMatch}</strong><p>{copy.noMatchHint}</p><button type="button" className="home-button home-secondary" onClick={resetFilters}>{copy.reset}</button></div>}
        {catalogReady && matches.length > limit && <button className="home-button home-secondary home-more" type="button" onClick={() => setLimit((current) => current + PAGE_SIZE)}>{copy.load}<ArrowDown size={16} /></button>}
      </section>

      <section className="landing-section landing-capabilities">
        <header><h2>{copy.why}</h2><p>{isEn ? copy.whySub : HOME_ANSWER}</p></header>
        <div className="home-benefits">{copy.capabilityCards.map(([title, body], index) => {
          const Icon = capabilityIcons[index];
          return <article key={title} id={index === 1 ? "platform" : index === 2 ? "agents" : undefined}>
            <Icon size={20} /><div><h3>{title}</h3><p>{body}</p></div>
          </article>;
        })}</div>
      </section>

      <section id="how" className="landing-section landing-how">
        <h2>{copy.stepsTitle}</h2>
        <ol>{copy.steps.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}</ol>
      </section>

      <section id="pricing" className="landing-section landing-pricing">
        <div><h2>{copy.ctaTitle}</h2><p>{copy.ctaBody} <a href="/legal/credits">{copy.pricingRules}</a></p></div>
        <div className="home-actions">
          <a href="#tools" onClick={browseAll}>{copy.browse}</a>
          <button className="primary-button" onClick={onAuth}>{copy.start}<ArrowRight size={16} /></button>
        </div>
      </section>
      {!isEn && <SearchTopics slug="home" />}
      {manuals.length > 0 && <section id="resources" className="landing-section landing-resources"><header><div><span><BookOpenText size={18} weight="duotone" /></span><h2>{isEn ? "Product guides" : "产品使用资料"}</h2></div><p>{isEn ? "Step-by-step guides maintained by the OneShowTools team." : "由 OneShowTools 团队持续维护的产品使用说明。"}</p></header><div>{manuals.map((manual) => <a key={manual.toolId} href={manual.url || `/help/${manual.slug}`}><span><BookOpenText size={21} weight="duotone" /></span><div><strong>{isEn ? (manual.titleEn || manual.titleZh) : manual.titleZh}</strong><p>{isEn ? (manual.summaryEn || manual.summaryZh) : manual.summaryZh}</p></div><ArrowRight size={16} /></a>)}</div></section>}
    </main>
    <footer className="landing-footer"><div className="footer-brand"><Brand /><p>{copy.footer}</p></div><div><strong>{copy.product}</strong><a href="#tools" onClick={browseAll}>{copy.landingNav.tools}</a><a href="#platform">AI Runtime</a><a href="#agents">AI Agent</a></div><div><strong>{copy.resources}</strong><a href="#how">{copy.landingNav.how}</a><button onClick={onAuth}>{isEn ? "Account" : "账户中心"}</button></div><div><strong>{copy.company}</strong><a href="https://www.oneshowailab.com/" target="_blank" rel="noreferrer">OneShow AI Lab</a></div><div><strong>{copy.support}</strong><button onClick={onAuth}>{copy.login}</button><button onClick={onLocale}>{labels.language}</button><a href="/legal/terms">{isEn ? "Terms" : "用户协议"}</a><a href="/legal/privacy">{isEn ? "Privacy" : "隐私政策"}</a><a href="/legal/credits">{isEn ? "Credits & refunds" : "积分与退款"}</a></div><div className="landing-footer-record"><span>© 2026 OneShowTools. All rights reserved.</span><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026052190号-2</a><a className="public-security-record" href="https://beian.mps.gov.cn/#/query/webSearch?code=33010602014865" target="_blank" rel="noopener noreferrer" aria-label="浙公网安备 33010602014865号，前往全国互联网安全管理服务平台查询"><img src="/gongan-beian.svg" alt="" />浙公网安备 33010602014865号</a></div></footer>
  </div>;
}
