import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, BookOpenText, MagnifyingGlass, Play, Pause, SquaresFour, UserFocus, Waveform, X } from "@phosphor-icons/react";
import { matchPublicTools, orderPublicTools } from "./public-tool-directory.mjs";
import { HOME_ANSWER, toolPublicHref } from "../shared/public-seo.mjs";
import "./guest-home.css";

const copyByLanguage = {
  zh: {
    nav: ["工具目录", "AI Runtime", "AI Agent", "使用方式", "积分"], navLabel: "网站导航", menu: "菜单", brandHome: "OneShowTools 首页",
    title: ["找到工具，", "把事情做完"], intro: "写一首歌、给照片换装，或把图片变成可编辑的 PPT。在一个地方找到做这些事的在线工具。",
    searchLabel: "搜索工具", placeholder: "试试「做一首歌」或「图片转 PPT」", search: "搜索", clear: "清除搜索", browse: "浏览全部工具", login: "登录", start: "开始使用",
    preview: "工具示例", musicInput: "一句灵感", musicOutput: "一段配乐", outfitInput: "一张人像", outfitOutput: "一套新穿搭", track: "城市夜行", trackDescription: "AI 生成的纯音乐片段", play: "试听配乐", pause: "暂停试听", audioFailed: "音频暂时无法播放",
    before: "人像示意", after: "换装示意", openMusic: "打开音乐工作室", openOutfit: "打开换装工具",
    directory: "工具目录", directoryHint: "按任务搜索，或选一个分类开始", categories: "工具分类", all: "全部工具", load: "显示更多工具", reset: "清空筛选", retry: "重新加载",
    loading: "正在加载已上线工具…", error: "工具目录暂时没有加载成功", empty: "目前没有已发布的工具", noMatch: "没有找到匹配的工具", noMatchHint: "试试更短的关键词，或浏览全部工具。", searching: "正在查找相关工具…",
    totalLabel: (count) => `${count} 个已上线工具`, resultsLabel: (count) => `${count} 个匹配工具`, categoryLabel: (count) => `${count} 个工具`,
    external: "独立产品", free: "免费", credits: (count) => `${count} 积分/次`, lifetime: (count) => `${count} 积分兑换`,
    workTitle: "工具各有专长，结果统一管理", workIntro: "从生成文件到查找历史，不用在多个账号之间切换。",
    features: [
      ["platform", "AI Runtime", "部分 AI 工具由平台托管模型运行，支持的工具可在工作台查看模型配置。"],
      ["agents", "AI Agent", "发布后的 Agent 模板可从工作台运行。任务进度和结果保存在任务中心。"],
      ["records", "任务与文件", "登录后可以查看处理记录，管理保存到账户的文件。"],
    ],
    how: "使用方式", steps: [["选工具", "按工具名称、任务或分类查找。"], ["提供素材", "填写需求，或上传工具支持的文件。"], ["检查结果", "处理完成后先预览，再保存或下载。"]],
    pricing: "积分怎么用", pricingBody: "免费工具可直接打开。需要消耗积分的工具会在提交前显示费用。", pricingRules: "查看积分与退款规则",
    guides: "产品使用资料", footer: "一个账号，管理工具、任务和文件。", product: "产品", more: "更多信息", terms: "用户协议", privacy: "隐私政策",
  },
  en: {
    nav: ["Tools", "AI Runtime", "AI Agents", "How it works", "Credits"], navLabel: "Site navigation", menu: "Menu", brandHome: "OneShowTools home",
    title: ["Find the tool.", "Finish the task."], intro: "Make a song, change an outfit in a photo, or turn an image into an editable slide. Find the right online tool in one place.",
    searchLabel: "Search tools", placeholder: "Try “make a song” or “outfit”", search: "Search", clear: "Clear search", browse: "Browse all tools", login: "Log in", start: "Get started",
    preview: "Tool examples", musicInput: "An idea", musicOutput: "A soundtrack", outfitInput: "A portrait", outfitOutput: "A new outfit", track: "City After Dark", trackDescription: "AI-generated instrumental excerpt", play: "Play music sample", pause: "Pause music sample", audioFailed: "The sample couldn't be played",
    before: "Portrait illustration", after: "Outfit illustration", openMusic: "Open Music Studio", openOutfit: "Open Outfit Changer",
    directory: "Tool directory", directoryHint: "Search by task or pick a category to get started", categories: "Tool categories", all: "All tools", load: "Show more tools", reset: "Clear filters", retry: "Retry",
    loading: "Loading published tools…", error: "The tool directory is temporarily unavailable", empty: "No tools have been published yet", noMatch: "No matching tools", noMatchHint: "Try a shorter term or browse all tools.", searching: "Looking for related tools…",
    totalLabel: (count) => `${count} published tools`, resultsLabel: (count) => `${count} matches`, categoryLabel: (count) => `${count} tools`,
    external: "Independent product", free: "Free", credits: (count) => `${count} credits / run`, lifetime: (count) => `${count} credits · lifetime`,
    workTitle: "Different tools, one place for your work", workIntro: "Keep the files you generate and the tasks behind them under one account.",
    features: [
      ["platform", "AI Runtime", "The platform runs managed models for supported tools. Model settings are in the workspace."],
      ["agents", "AI Agents", "Run published agent templates in the workspace. Progress and results stay in your task history."],
      ["records", "Tasks and files", "Log in to find past work and manage the files saved to your account."],
    ],
    how: "How it works", steps: [["Choose a tool", "Search by name or task, or browse the directory."], ["Provide the input", "Describe what you need or upload a supported file."], ["Check the result", "Review the result before saving or downloading it."]],
    pricing: "How credits work", pricingBody: "Open free tools from the directory. Tools that use credits show the cost before you submit.", pricingRules: "Credits and refunds",
    guides: "Product guides", footer: "One account for tools, tasks and files.", product: "Product", more: "More information", terms: "Terms", privacy: "Privacy",
  },
};
const previewBars = [10, 17, 13, 21, 32, 23, 16, 25, 35, 26, 20, 30, 39, 30, 19, 14, 24, 32, 20, 26, 38, 23, 18, 31, 24, 33, 16, 20, 27, 17, 11, 15, 9, 13, 7];
const navTargets = ["#tools", "#platform", "#agents", "#how", "#pricing"];
const PAGE_SIZE = 12;

function ToolLink({ tool, onRun, className, children }) {
  return <a className={className} href={toolPublicHref(tool)} onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onRun(tool);
  }}>{children}</a>;
}

function OutfitSketch({ suit }) {
  return <svg viewBox="0 0 112 91" aria-hidden="true" className="home-outfit-sketch">
    <rect width="112" height="91" fill={suit ? "#dce7ec" : "#e9e6df"} />
    <path d="M0 75h112M56 0v91" stroke="#fff" opacity=".54" fill="none" />
    <path d="M48 51v9l8 8 8-8v-9" fill="#ba856a" />
    <path d="M27 91l4-16a13 13 0 0 1 8-9l10-5 7 6 7-6 11 5a13 13 0 0 1 8 9l4 16Z" fill={suit ? "#344b62" : "#789088"} />
    {suit ? <><path d="m49 61 7 6 7-6-3 30h-8Z" fill="#f5f5ed" /><path d="m56 67 3 5-3 16-3-16Z" fill="#77634e" /><path d="m49 61-6 7 5 4-3 5 7 14M63 61l6 7-5 4 3 5-7 14" fill="none" stroke="#688092" /></>
      : <path d="M48 61q8 13 16 0M35 91l3-14m39 14-3-14" fill="none" stroke="#526e66" strokeWidth="1.5" />}
    <path d="M42 31c0-16 28-16 28 0v9c0 10-7 17-14 17s-14-7-14-17Z" fill="#cf9e7e" />
    <path d="M41 35c-4-11 4-19 12-19 11-2 20 4 18 16-5-1-8-4-10-8-4 6-12 9-20 11Z" fill="#2c373d" />
    <path d="M50 38h2m8 0h2m-9 9q3 2 6 0" fill="none" stroke="#604d49" strokeWidth="1.1" strokeLinecap="round" />
  </svg>;
}

function ExamplePanel({ copy, music, outfit, onRun }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!music && !outfit) return null;
  async function toggleAudio() {
    if (!audio.current) return;
    if (!audio.current.paused) return audio.current.pause();
    setFailed(false);
    try { await audio.current.play(); } catch { setFailed(true); }
  }
  return <aside className="home-examples" aria-label={copy.preview}>
    <div className="home-examples-heading"><span>{copy.preview}</span><SquaresFour size={18} aria-hidden="true" /></div>
    {music && <article className="home-example">
      <div className="home-example-path"><Waveform size={18} aria-hidden="true" /><span>{copy.musicInput}</span><ArrowRight size={16} aria-hidden="true" /><strong>{copy.musicOutput}</strong></div>
      <div className="home-track">
        <button type="button" onClick={toggleAudio} aria-label={playing ? copy.pause : copy.play}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
        <div><strong>{copy.track}</strong><small role="status">{failed ? copy.audioFailed : copy.trackDescription}</small></div>
        <svg className="home-wave" viewBox="0 0 175 44" aria-hidden="true">{previewBars.map((height, index) => <rect key={index} x={index * 5} y={22 - height / 2} width="2" height={height} rx="1" />)}</svg>
        <audio ref={audio} preload="none" src="/landing/city-after-dark-preview.mp3" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      </div>
      <ToolLink tool={music} onRun={onRun} className="home-example-link">{copy.openMusic}<ArrowRight size={16} /></ToolLink>
    </article>}
    {outfit && <article className="home-example">
      <div className="home-example-path"><UserFocus size={18} aria-hidden="true" /><span>{copy.outfitInput}</span><ArrowRight size={16} aria-hidden="true" /><strong>{copy.outfitOutput}</strong></div>
      <div className="home-outfit-comparison">
        <figure><OutfitSketch /><figcaption>{copy.before}</figcaption></figure>
        <ArrowRight size={18} aria-hidden="true" />
        <figure><OutfitSketch suit /><figcaption>{copy.after}</figcaption></figure>
      </div>
      <ToolLink tool={outfit} onRun={onRun} className="home-example-link">{copy.openOutfit}<ArrowRight size={16} /></ToolLink>
    </article>}
  </aside>;
}

export function GuestHome({ locale, tools, manuals, categories, labels, catalogStatus, onReload, onAuth, onLocale, onRun, searchRelated, Brand, ToolIcon }) {
  const isEn = locale === "en";
  const copy = copyByLanguage[isEn ? "en" : "zh"];
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [related, setRelated] = useState({ query: "", results: [], pending: false });
  const directory = useRef(null);
  const mobileMenu = useRef(null);
  const searchInput = useRef(null);
  const publicTools = useMemo(() => orderPublicTools(tools), [tools]);
  const music = publicTools.find((tool) => tool.slug === "ai-music-studio");
  const outfit = publicTools.find((tool) => tool.slug === "ai-outfit-changer");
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

  useEffect(() => {
    // Scroll once on opening a directory deep link.
    if (window.location.hash === "#tools") directory.current?.scrollIntoView({ block: "start" });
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
  function submit(event) {
    event.preventDefault();
    const next = input.trim();
    if (!next) { resetFilters(); goToDirectory(); return; }
    if (next !== query) setRelated({ query: next, results: [], pending: next.length >= 2 && catalogReady });
    setQuery(next); setCategory("all"); setLimit(PAGE_SIZE);
    goToDirectory();
  }
  const navLinks = (mobile = false) => copy.nav.map((label, index) => <a key={label} href={navTargets[index]} onClick={index === 0 ? browseAll : mobile ? () => { mobileMenu.current.open = false; } : undefined}>{label}</a>);
  const price = (tool) => {
    const count = Number(tool.creditCost || 0).toLocaleString(locale);
    if (tool.runtimeKind === "external-link") return copy.external;
    if (tool.runtimeKind === "desktop-product") return copy.lifetime(count);
    return Number(tool.creditCost || 0) > 0 ? copy.credits(count) : copy.free;
  };

  return <div className="home-page" lang={isEn ? "en" : "zh-Hans"}>
    <header className="home-header"><div className="home-wrap home-header-inner">
      <a className="home-brand" href="/" aria-label={copy.brandHome}><Brand /></a>
      <nav className="home-nav" aria-label={copy.navLabel}>{navLinks()}</nav>
      <div className="home-account">
        <button type="button" className="home-language" onClick={onLocale} aria-label={isEn ? "切换简体中文" : "Switch to English"}>{isEn ? "中文" : "EN"}</button>
        <button type="button" className="home-login" onClick={onAuth}>{copy.login}</button>
        <button type="button" className="home-button home-primary home-start" onClick={onAuth}>{copy.start}</button>
        <details className="home-mobile-menu" ref={mobileMenu} onKeyDown={(event) => { if (event.key === "Escape" && mobileMenu.current.open) { mobileMenu.current.open = false; mobileMenu.current.querySelector("summary")?.focus(); } }}>
          <summary>{copy.menu}</summary><nav aria-label={copy.navLabel}>{navLinks(true)}
            <button type="button" onClick={() => { mobileMenu.current.open = false; onAuth(); }}>{copy.login}</button>
            <button type="button" onClick={() => { mobileMenu.current.open = false; onLocale(); }}>{isEn ? "简体中文" : "English"}</button>
          </nav>
        </details>
      </div>
    </div></header>
    <main>
      <section className="home-hero">
        <div className={`home-wrap home-hero-inner${music || outfit ? "" : " home-hero-no-preview"}`}>
          <div className="home-hero-copy">
            <h1>{copy.title[0]}<br />{copy.title[1]}</h1>
            <p>{copy.intro}</p>
            <form className="home-tool-search" role="search" onSubmit={submit}>
              <MagnifyingGlass size={20} aria-hidden="true" />
              <input ref={searchInput} type="text" inputMode="search" enterKeyHint="search" maxLength={120} aria-label={copy.searchLabel} placeholder={copy.placeholder} value={input} onChange={(event) => setInput(event.target.value)} />
              {input && <button className="home-search-clear" type="button" aria-label={copy.clear} onClick={() => { resetFilters(); searchInput.current.focus(); }}><X size={16} /></button>}
              <button type="submit" className="home-button home-primary">{copy.search}</button>
            </form>
            <a className="home-browse" href="#tools" onClick={browseAll}>{copy.browse}<ArrowDown size={16} /></a>
          </div>
          <ExamplePanel copy={copy} music={music} outfit={outfit} onRun={onRun} />
        </div>
      </section>
      <section className="home-wrap home-section" id="tools" aria-labelledby="home-directory-title">
        <header className="home-section-heading" tabIndex={-1} ref={directory}>
          <div><h2 id="home-directory-title">{copy.directory}</h2><p>{copy.directoryHint}</p></div>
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
      <section className="home-work"><div className="home-wrap home-section">
        <header className="home-section-heading"><div><h2>{isEn ? copy.workTitle : "OneShowTools 在线 AI 工具箱"}</h2><p>{isEn ? copy.workIntro : HOME_ANSWER}</p></div></header>
        <div className="home-feature-grid">{copy.features.map(([id, title, body]) => <article id={id} key={id}><h3>{title}</h3><p>{body}</p></article>)}</div>
      </div></section>
      <section id="how" className="home-wrap home-section">
        <header className="home-section-heading"><h2>{copy.how}</h2></header>
        <ol className="home-steps">{copy.steps.map(([title, body], index) => <li key={title}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
      </section>
      <section id="pricing" className="home-wrap home-pricing">
        <div><h2>{copy.pricing}</h2><p>{copy.pricingBody}</p><a href="/legal/credits">{copy.pricingRules}</a></div>
        <button type="button" className="home-button home-primary" onClick={onAuth}>{copy.start}<ArrowRight size={16} /></button>
      </section>
      {manuals.length > 0 && <section id="resources" className="home-wrap home-section"><header className="home-section-heading"><h2>{copy.guides}</h2></header>
        <ul className="home-guides">{manuals.map((manual) => <li key={manual.toolId}><a href={manual.url || `/help/${manual.slug}`}><BookOpenText size={18} aria-hidden="true" />{isEn ? (manual.titleEn || manual.titleZh) : manual.titleZh}<ArrowRight size={16} aria-hidden="true" /></a></li>)}</ul>
      </section>}
    </main>
    <footer className="home-footer"><div className="home-wrap">
      <div className="home-footer-grid"><div><a className="home-brand" href="/" aria-label={copy.brandHome}><Brand /></a><p>{copy.footer}</p></div>
        <div><strong>{copy.product}</strong>{navLinks().slice(0, 4)}</div>
        <div><strong>{copy.more}</strong><a href="#pricing">{copy.pricing}</a><a href="/legal/terms">{copy.terms}</a><a href="/legal/privacy">{copy.privacy}</a><a href="https://www.oneshowailab.com/" target="_blank" rel="noreferrer">OneShow AI Lab</a></div>
      </div>
      <div className="home-record"><span>© 2026 OneShowTools</span><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026052190号-2</a><a href="https://beian.mps.gov.cn/#/query/webSearch?code=33010602014865" target="_blank" rel="noopener noreferrer"><img src="/gongan-beian.svg" alt="" />浙公网安备 33010602014865号</a></div>
    </div></footer>
  </div>;
}
