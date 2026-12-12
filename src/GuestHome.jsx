import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, BookOpenText, CheckCircle, CheckSquare, CreditCard, Crown, DownloadSimple, FolderOpen, MagnifyingGlass, NotePencil, PlugsConnected, Robot, ShieldCheck, Sparkle, SquaresFour, Translate, UserCircle, X } from "@phosphor-icons/react";
import { matchPublicTools, orderPublicTools } from "./public-tool-directory.mjs";
import { HOME_ANSWER, toolPublicHref } from "../shared/public-seo.mjs";

const copyByLanguage = {
  zh: {
    landingNav: ["工具市场", "AI Runtime", "AI Agent", "使用方式", "定价"], navLabel: "网站导航", menu: "菜单", brandHome: "OneShowTools 首页",
    badge: "一个账户 · 无缝使用 AI 能力", title: ["一个账号，使用", "所有 AI 工具"],
    intro: "AI 音乐、图片处理、英语阅读、食物热量分析、产品对比… 在一个平台找到你需要的在线工具。",
    searchLabel: "搜索工具", placeholder: "搜索工具，或输入你想完成的任务…", search: "搜索", clear: "清除搜索", browse: "浏览所有工具", login: "登录", start: "免费开始使用",
    popular: "热门搜索：", trust: ["无需绑定银行卡", "统一账户与积分", "支持自配模型", "任务与文件可追溯"],
    featured: "热门 AI 工具", featuredSub: "从目前已经上线、可以真实使用的能力开始。", seeAll: "查看全部工具", tag: "精选",
    directory: "工具目录", directoryHint: "按任务搜索，或选一个分类开始", categories: "工具分类", all: "全部工具", load: "显示更多工具", reset: "清空筛选", retry: "重新加载",
    loading: "正在加载已上线工具…", error: "工具目录暂时没有加载成功", empty: "目前没有已发布的工具", noMatch: "没有找到匹配的工具", noMatchHint: "试试更短的关键词，或浏览全部工具。", searching: "正在查找相关工具…",
    totalLabel: (count) => `${count} 个已上线工具`, resultsLabel: (count) => `${count} 个匹配工具`, categoryLabel: (count) => `${count} 个工具`,
    external: "独立产品", free: "免费", credits: (count) => `${count} 积分/次`, lifetime: (count) => `${count} 积分兑换`,
    stories: [["AI 音乐工作室", "从创作灵感到一首歌", ["多种音乐风格", "自定义歌词", "纯音乐创作", "下载作品"]], ["AI 图片工具", "让创意图像处理更简单", ["人像换装", "多种穿搭", "预览结果", "下载图片"]], ["统一工作台", "一次登录，贯穿完整创作流程", ["工具目录", "处理记录", "文件管理", "统一积分"]]],
    proof: [["已上线", "在线 AI 工具"], ["一个账号", "统一工作台"], ["可追溯", "任务记录"], ["集中管理", "生成文件"], ["按工具计费", "统一积分"]],
    why: "为什么选择 OneShowTools", whySub: "从一个想法到可交付结果，为真实工作提供完整底座。",
    capabilityCards: [["实用 AI 工具", "覆盖创作、学习和产品分析等常见任务。"], ["统一 AI Runtime", "支持多模型接入与统一管理。"], ["AI Agent", "发布后的 Agent 模板可从工作台运行。"], ["统一积分体系", "支持的工具共享同一账户余额。"], ["文件与任务管理", "登录后可查看任务记录和保存的文件。"]],
    stepsTitle: "如何使用 OneShowTools", howSub: "简单 4 步，让 AI 帮你完成更多工作。", steps: [["选择工具", "按分类或搜索找到适合的工具"], ["输入需求", "填写需求或上传素材"], ["AI 处理", "平台将任务交给对应的工具处理"], ["获取结果", "查看、保存或下载结果"]],
    ctaTitle: "把下一项工作交给 AI", ctaBody: "一个账号即可开始。需要消耗积分的工具会在提交前显示费用。", pricingRules: "积分与退款规则",
    footer: "解决日常小需求的一站式 AI 工具平台。", product: "产品", resources: "资源", company: "公司", support: "支持",
  },
  en: {
    landingNav: ["Tool Marketplace", "AI Runtime", "AI Agents", "How it works", "Pricing"], navLabel: "Site navigation", menu: "Menu", brandHome: "OneShowTools home",
    badge: "ONE ACCOUNT · EVERY AI WORKFLOW", title: ["One account for", "all your AI tools"],
    intro: "Make music, edit images, read in English, estimate food calories, or compare products. Find the right online tool in one place.",
    searchLabel: "Search tools", placeholder: "Search tools or describe what you want to do…", search: "Search", clear: "Clear search", browse: "Browse all tools", login: "Log in", start: "Start free",
    popular: "Popular:", trust: ["No card required", "Unified account and credits", "Bring your own model", "Traceable tasks and files"],
    featured: "Popular AI tools", featuredSub: "Start with the tools already available today.", seeAll: "View all tools", tag: "Featured",
    directory: "Tool directory", directoryHint: "Search by task or pick a category to get started", categories: "Tool categories", all: "All tools", load: "Show more tools", reset: "Clear filters", retry: "Retry",
    loading: "Loading published tools…", error: "The tool directory is temporarily unavailable", empty: "No tools have been published yet", noMatch: "No matching tools", noMatchHint: "Try a shorter term or browse all tools.", searching: "Looking for related tools…",
    totalLabel: (count) => `${count} published tools`, resultsLabel: (count) => `${count} matches`, categoryLabel: (count) => `${count} tools`,
    external: "Independent product", free: "Free", credits: (count) => `${count} credits / run`, lifetime: (count) => `${count} credits · lifetime`,
    stories: [["AI Music Studio", "Turn an idea into a song", ["Music styles", "Custom lyrics", "Instrumentals", "Download tracks"]], ["AI Visual Tools", "Make image creation feel effortless", ["Outfit changer", "Multiple styles", "Preview results", "Download images"]], ["Unified workspace", "One workflow from prompt to delivery", ["Tool directory", "Task history", "Saved files", "Shared credits"]]],
    proof: [["Published", "Online AI tools"], ["One account", "Shared workspace"], ["Traceable", "Task history"], ["One place", "Generated files"], ["Pay per tool", "Shared balance"]],
    why: "Why OneShowTools", whySub: "A practical foundation for moving from an idea to a delivered result.",
    capabilityCards: [["Online AI tools", "Create content, learn, and compare products."], ["Unified AI Runtime", "Manage supported model connections in one place."], ["AI Agents", "Run published agent templates from the workspace."], ["One credit system", "Supported tools share one account balance."], ["Files and tasks", "Log in to manage your saved files and task history."]],
    stepsTitle: "How OneShowTools works", howSub: "Four simple steps from an idea to a usable result.", steps: [["Choose a tool", "Find a tool by category or search"], ["Describe the task", "Enter your request or upload files"], ["AI processes", "The platform routes work to the right tool"], ["Get the result", "Review, save, or download the result"]],
    ctaTitle: "Hand the next task to AI", ctaBody: "One account to get started. Tools show credit costs before you submit.", pricingRules: "Credits and refunds",
    footer: "A unified AI tools platform for everyday work.", product: "Product", resources: "Resources", company: "Company", support: "Support",
  },
};
const launchSlugs = ["ai-music-studio", "ai-outfit-changer"];
const heroSlugs = [...launchSlugs, "ai-portrait-studio", "seo-workbench", "ai-writer", "pdf-summary"];
const navTargets = ["#tools", "#platform", "#agents", "#how", "#pricing"];
const stepIcons = [SquaresFour, NotePencil, Robot, DownloadSimple];
const PAGE_SIZE = 12;

function ToolLink({ tool, onRun, className, children }) {
  return <a className={className} href={toolPublicHref(tool)} onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onRun(tool);
  }}>{children}</a>;
}

function ToolOrbit({ featuredTools, copy, isEn, onRun, ToolIcon }) {
  return <div className="landing-orbit" aria-label={isEn ? "Featured AI tools" : "精选 AI 工具"}>
    <span className="orbit-haze" aria-hidden="true" />
    <span className="orbit-track orbit-track-one" aria-hidden="true"><i /><i /></span>
    <span className="orbit-track orbit-track-two" aria-hidden="true"><i /><i /></span>
    <span className="orbit-track orbit-track-three" aria-hidden="true"><i /><i /></span>
    <div className="orbit-core" aria-hidden="true"><span className="orbit-aura" /><img src="/brand/oneshowtools-mark-512.png" alt="" /></div>
    <div className="orbit-tool-layer">
      {featuredTools.map((tool, index) => <div className="orbit-slot" key={tool.id} style={{ "--orbit-start": `${index * 360 / featuredTools.length - 90}deg`, "--orbit-depth": index >= 4 ? 1 : index >= 2 ? 3 : 2 }}>
        <ToolLink className="orbit-card" tool={tool} onRun={onRun}>
          <span className="orbit-card-icon"><ToolIcon tool={tool} size={30} /></span>
          <span className="orbit-card-copy"><strong>{isEn ? tool.nameEn : tool.nameZh}</strong><small>{copy.tag}</small><i aria-hidden="true"><b /><b /></i></span>
        </ToolLink>
      </div>)}
    </div>
  </div>;
}

export function GuestHome({ locale, tools, manuals = [], categories, labels, catalogStatus, onReload, onAuth, onLocale, onRun, searchRelated, Brand, ToolIcon }) {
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
  const navLinks = (mobile = false) => copy.landingNav.map((label, index) => <a key={label} href={navTargets[index]} onClick={index === 0 ? browseAll : mobile ? () => { mobileMenu.current.open = false; } : undefined}>{label}</a>);
  const price = (tool) => {
    const count = Number(tool.creditCost || 0).toLocaleString(locale);
    if (tool.runtimeKind === "external-link") return copy.external;
    if (tool.runtimeKind === "desktop-product") return copy.lifetime(count);
    return Number(tool.creditCost || 0) > 0 ? copy.credits(count) : copy.free;
  };

  const featuredTools = [...heroSlugs.map((slug) => publicTools.find((tool) => tool.slug === slug)).filter(Boolean), ...publicTools.filter((tool) => !heroSlugs.includes(tool.slug))].slice(0, 6);
  const proof = copy.proof.map(([value, label], index) => index === 0 && catalogReady ? [String(publicTools.length), label] : [value, label]);

  return <div className="guest-shell commercial-home" lang={isEn ? "en" : "zh-Hans"}>
    <header className="guest-header commercial-header">
      <a href="/" aria-label={copy.brandHome}><Brand /></a>
      <nav className="landing-desktop-nav" aria-label={copy.navLabel}>{navLinks()}</nav>
      <div>
        <button type="button" className="locale-button" onClick={onLocale}><Translate size={16} />{labels.language}</button>
        <button type="button" className="landing-login" onClick={onAuth}>{copy.login}</button>
        <button type="button" className="primary-button" onClick={onAuth}>{copy.start}<ArrowRight size={15} /></button>
        <details className="landing-mobile-menu" ref={mobileMenu} onKeyDown={(event) => {
          if (event.key === "Escape" && mobileMenu.current.open) {
            mobileMenu.current.open = false;
            mobileMenu.current.querySelector("summary")?.focus();
          }
        }}>
          <summary>{copy.menu}</summary>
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
          <span className="landing-badge"><Sparkle size={14} weight="fill" />{copy.badge}</span>
          <h1>{copy.title[0]}<br /><span>{copy.title[1]}</span></h1>
          <p>{copy.intro}</p>
          <form className="landing-search" role="search" onSubmit={submit}>
            <MagnifyingGlass size={21} aria-hidden="true" />
            <input ref={searchInput} type="text" inputMode="search" enterKeyHint="search" maxLength={120} aria-label={copy.searchLabel} placeholder={copy.placeholder} value={input} onChange={(event) => setInput(event.target.value)} />
            {input && <button className="landing-search-clear" type="button" aria-label={copy.clear} onClick={() => { resetFilters(); searchInput.current?.focus(); }}><X size={16} /></button>}
            <button type="submit" aria-label={copy.search}>{copy.search}<ArrowRight size={16} /></button>
          </form>
          {catalogReady && featuredTools.length > 0 && <div className="landing-popular"><span>{copy.popular}</span>{featuredTools.slice(0, 5).map((tool) => {
            const name = isEn ? tool.nameEn : tool.nameZh;
            return <button type="button" key={tool.id} onClick={() => searchFor(name)}>{name}</button>;
          })}</div>}
          <div className="hero-actions"><button type="button" className="primary-button" onClick={onAuth}>{copy.start}<ArrowRight size={18} /></button><a className="secondary-button" href="#tools" onClick={browseAll}>{copy.browse}</a></div>
          <div className="landing-trust">{copy.trust.map((item, index) => { const Icon = [CreditCard, UserCircle, PlugsConnected, ShieldCheck][index]; return <span key={item}><Icon size={16} />{item}</span>; })}</div>
        </div>
        <ToolOrbit featuredTools={catalogReady ? featuredTools : []} isEn={isEn} copy={copy} onRun={onRun} ToolIcon={ToolIcon} />
      </section>

      {catalogReady && featuredTools.length > 0 && <section className="landing-section landing-hot-tools">
        <header><div><h2>{copy.featured}</h2><p>{copy.featuredSub}</p></div><a href="#tools" onClick={browseAll}>{copy.seeAll}<ArrowRight size={15} /></a></header>
        <div className="landing-hot-list">{featuredTools.map((tool) => <ToolLink key={tool.id} tool={tool} onRun={onRun}>
          <span className="landing-hot-icon"><ToolIcon tool={tool} size={28} /></span>
          <span><strong>{isEn ? tool.nameEn : tool.nameZh}</strong><small>{isEn ? tool.descriptionEn : tool.descriptionZh}</small></span><ArrowRight size={15} aria-hidden="true" />
          <em>{copy.tag}</em>
        </ToolLink>)}</div>
      </section>}

      <section className="landing-product-stories" aria-label={isEn ? "Featured OneShowTools products" : "OneShowTools 核心产品展示"}>
        {copy.stories.map(([title, subtitle, features], index) => {
          const target = index < 2 ? publicTools.find(({ slug }) => slug === launchSlugs[index]) : null;
          if (index < 2 && !target) return null;
          return <article className={`product-story story-${index + 1}`} key={title}>
            <img src="/landing/creative-suite-triptych.webp" alt="" loading="lazy" decoding="async" />
            <div>
              <span>{index === 0 ? (isEn ? "FEATURED" : "核心体验") : "ONSHOWTOOLS"}</span>
              <h2>{title}</h2>
              <h3>{subtitle}</h3>
              <ul>{features.map((feature) => <li key={feature}><CheckCircle size={12} weight="fill" />{feature}</li>)}</ul>
              {target
                ? <ToolLink tool={target} onRun={onRun}>{isEn ? "Try now" : "立即体验"}<ArrowRight size={13} /></ToolLink>
                : <a href="#how">{isEn ? "See how it works" : "了解工作方式"}<ArrowRight size={13} /></a>}
            </div>
          </article>;
        })}
      </section>

      <section className="landing-proof-bar" aria-label={isEn ? "OneShowTools platform facts" : "OneShowTools 平台能力"}>{proof.map(([value, label], index) => {
        const Icon = [SquaresFour, UserCircle, CheckSquare, FolderOpen, Crown][index];
        return <div key={label}><span><Icon size={21} weight="duotone" /></span><strong>{value}</strong><small>{label}</small></div>;
      })}</section>

      <section className="landing-section landing-directory" id="tools" aria-labelledby="home-directory-title">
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

      <section className="landing-section landing-capabilities"><header><h2>{copy.why}</h2><p>{isEn ? copy.whySub : HOME_ANSWER}</p></header><div className="landing-capability-mosaic">{copy.capabilityCards.map(([title, body], index) => <article key={title} id={index === 1 ? "platform" : index === 2 ? "agents" : undefined} className={`capability-card capability-${index + 1}`}><div><h3>{title}</h3><p>{body}</p></div><img src={["/dashboard/oneshowtools-ai-toolkit-900.webp", "/runtime/oneshow-runtime-platform.webp", "/landing-v2/ai-agent-robot.webp", "/credits/credits-coin-stack.webp", "/landing-v2/files-and-tasks.webp"][index]} alt="" loading="lazy" decoding="async" /></article>)}</div></section>

      <section id="how" className="landing-section landing-how"><header><h2>{copy.stepsTitle}</h2><p>{copy.howSub}</p></header><div>{copy.steps.map(([title, body], index) => { const Icon = stepIcons[index]; return <article key={title}><span><Icon size={24} weight="duotone" /></span><div><h3>{title}</h3><p>{body}</p></div>{index < copy.steps.length - 1 && <ArrowRight className="step-arrow" size={18} />}</article>; })}</div></section>

      <section id="pricing" className="landing-cta landing-cta-v2"><img src="/landing-v2/cta-ai-platform.webp" alt="" loading="lazy" decoding="async" /><div><h2>{copy.ctaTitle}</h2><p>{copy.ctaBody}</p><span><button onClick={onAuth}>{copy.start}<ArrowRight size={17} /></button><a href="#tools" onClick={browseAll}>{copy.browse}</a></span><a className="landing-credit-rules" href="/legal/credits">{copy.pricingRules}</a></div></section>
      {manuals.length > 0 && <section id="resources" className="landing-section landing-resources"><header><div><span><BookOpenText size={18} weight="duotone" /></span><h2>{isEn ? "Product guides" : "产品使用资料"}</h2></div><p>{isEn ? "Step-by-step guides maintained by the OneShowTools team." : "由 OneShowTools 团队持续维护的产品使用说明。"}</p></header><div>{manuals.map((manual) => <a key={manual.toolId} href={manual.url || `/help/${manual.slug}`}><span><BookOpenText size={21} weight="duotone" /></span><div><strong>{isEn ? (manual.titleEn || manual.titleZh) : manual.titleZh}</strong><p>{isEn ? (manual.summaryEn || manual.summaryZh) : manual.summaryZh}</p></div><ArrowRight size={16} /></a>)}</div></section>}
    </main>
    <footer className="landing-footer"><div className="footer-brand"><Brand /><p>{copy.footer}</p></div><div><strong>{copy.product}</strong><a href="#tools" onClick={browseAll}>{copy.landingNav[0]}</a><a href="#platform">AI Runtime</a><a href="#agents">AI Agent</a></div><div><strong>{copy.resources}</strong><a href="#how">{copy.landingNav[3]}</a><button onClick={onAuth}>{isEn ? "Account" : "账户中心"}</button></div><div><strong>{copy.company}</strong><a href="https://www.oneshowailab.com/" target="_blank" rel="noreferrer">OneShow AI Lab</a></div><div><strong>{copy.support}</strong><button onClick={onAuth}>{copy.login}</button><button onClick={onLocale}>{labels.language}</button><a href="/legal/terms">{isEn ? "Terms" : "用户协议"}</a><a href="/legal/privacy">{isEn ? "Privacy" : "隐私政策"}</a><a href="/legal/credits">{isEn ? "Credits & refunds" : "积分与退款"}</a></div><div className="landing-footer-record"><span>© 2026 OneShowTools. All rights reserved.</span><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026052190号-2</a><a className="public-security-record" href="https://beian.mps.gov.cn/#/query/webSearch?code=33010602014865" target="_blank" rel="noopener noreferrer" aria-label="浙公网安备 33010602014865号，前往全国互联网安全管理服务平台查询"><img src="/gongan-beian.svg" alt="" />浙公网安备 33010602014865号</a></div></footer>
  </div>;
}
