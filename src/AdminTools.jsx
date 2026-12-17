import { useEffect, useRef, useState } from "react";
import {
  BookOpenText, CaretDown, CaretUp, Check, CheckCircle, Coins, Gift,
  ImageSquare, MagnifyingGlass, Megaphone, SpinnerGap, X,
} from "@phosphor-icons/react";
import { ProductToolIcon } from "./ProductToolIcon.jsx";
import "./admin-tools.css";

const categoryLabels = {
  image: "图片工具", document: "文档工具", audio: "音频工具", music: "音乐工具", writing: "写作工具",
  seo: "SEO 工具", marketing: "营销工具", developer: "开发工具", startup: "创业工具", productivity: "办公工具",
  career: "求职工具", education: "学习工具", social: "社媒工具", data: "数据工具", search: "AI 搜索", video: "视频工具", agent: "AI Agent",
};
const runtimeLabels = {
  ready: ["已就绪", "Ready"], configuration_required: ["待配置", "Setup required"],
  maintenance: ["维护中", "Maintenance"], disabled: ["已停用", "Disabled"], healthy: ["正常", "Healthy"],
  degraded: ["部分异常", "Degraded"], unhealthy: ["异常", "Unhealthy"], unknown: ["未知", "Unknown"],
};
const publication = (tool) => tool.active ? "published" : tool.lifecycleState === "testing" ? "testing" : "offline";
const placementLimit = 20;
const nameOf = (tool, en) => (en ? tool.nameEn : tool.nameZh) || tool.slug;
const categoryOf = (tool, en) => en ? (tool.category === "seo" ? "SEO" : tool.category) : categoryLabels[tool.category] || tool.category;
const statusOf = (code, en) => runtimeLabels[code]?.[en ? 1 : 0] || code || "—";

function priceOf(tool, locale, credits) {
  const en = locale === "en";
  if (tool.runtimeKind === "external-link") return en ? "External" : "独立产品";
  if (tool.creditCost == null) return "—";
  const amount = Number(tool.creditCost);
  if (tool.runtimeKind === "desktop-product") {
    return amount > 0 ? amount.toLocaleString(locale) + (en ? " lifetime" : " 积分兑换") : (en ? "Default price" : "默认兑换价");
  }
  return amount === 0 ? (en ? "Free" : "免费") : amount.toLocaleString(locale) + " " + credits;
}

function FeaturedPlacement({ t, en, tools, ids, onChange, canManage, dirty, onSave, busy }) {
  const [expanded, setExpanded] = useState(false);
  const move = (index, delta) => {
    const next = [...ids];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  };
  return <section className="at-featured" data-dirty={dirty}>
    <div className="at-featured-head">
      <button className="at-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Megaphone size={20}/>{t.featuredPlacement} <span>{ids.length} / {placementLimit}</span>
        {expanded ? <CaretUp size={16}/> : <CaretDown size={16}/>}
      </button>
      {canManage && dirty && <div className="at-commands" role="status">
        <span>{en ? "Unsaved changes" : "有更改未保存"}</span>
        <button disabled={busy} onClick={() => onChange(null)}>{en ? "Discard" : "撤销更改"}</button>
        <button className="at-primary" disabled={busy} onClick={onSave}>
          {busy ? <SpinnerGap size={16} className="spin"/> : <Check size={16}/>}{t.saveFeatured}
        </button>
      </div>}
    </div>
    {expanded && <div className="at-placement">
      <p>{canManage
        ? en ? "Add tools from Manage below. Only published tools are visible to customers." : "在下方工具的「管理」中添加。普通用户只能看到已上线的工具。"
        : t.featuredPlacementHint}</p>
      {ids.length === 0 && <p>{t.featuredEmpty}</p>}
      {ids.map((id, index) => {
        const tool = tools.find((item) => item.id === id);
        if (!tool) return null;
        const name = nameOf(tool, en);
        return <div className="at-placement-row" key={id}>
          <span>{index + 1}</span>
          <ProductToolIcon tool={tool} compact size={16}/>
          <strong>{name}</strong>
          {canManage && <>
            <button disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={(en ? "Move up: " : "上移：") + name}><CaretUp size={16}/></button>
            <button disabled={busy || index === ids.length - 1} onClick={() => move(index, 1)} aria-label={(en ? "Move down: " : "下移：") + name}><CaretDown size={16}/></button>
            <button disabled={busy} onClick={() => onChange(ids.filter((key) => key !== id))} aria-label={t.removeFeatured + " " + name}><X size={16}/></button>
          </>}
        </div>;
      })}
    </div>}
  </section>;
}

export function ToolsView({
  data, locale, t, canManage, initialQuery = "", message, onLifecycle, onBranding,
  onResetBranding, onPricing, onFeaturedPlacement, onSearchProfile, onManual,
}) {
  const en = locale === "en";
  const [query, setQuery] = useState(initialQuery || "");
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [editor, setEditor] = useState(null);
  const [placement, setPlacement] = useState(null);
  const [busy, setBusy] = useState(false);
  const tools = data?.tools || [];
  const stored = tools.filter((tool) => tool.featuredRank > 0).sort((a, b) => a.featuredRank - b.featuredRank).map((tool) => tool.id);
  const ids = placement ?? stored;
  const dirty = ids.length !== stored.length || ids.some((id, i) => id !== stored[i]);
  const savePlacement = async () => {
    setBusy(true);
    try { if (await onFeaturedPlacement(ids)) setPlacement(null); }
    finally { setBusy(false); }
  };
  const filters = { all: t.all, published: t.online, testing: t.testing, offline: t.offline };
  const counts = { all: tools.length, published: 0, testing: 0, offline: 0 };
  const term = query.trim().toLowerCase();
  const visible = tools.filter((tool) => {
    const state = publication(tool);
    counts[state]++;
    if (filter !== "all" && state !== filter) return false;
    return !term || [tool.slug, tool.nameZh, tool.nameEn, tool.category, categoryOf(tool, en)]
      .some((value) => value?.toLowerCase().includes(term));
  });
  const editors = [
    ["pricing", Coins, t.configurePricing, onPricing],
    ["branding", ImageSquare, t.configureBranding, onBranding],
    ["search", MagnifyingGlass, t.configureSearch, onSearchProfile],
    ["guide", BookOpenText, en ? "Configure guide" : "配置使用手册", onManual],
  ];
  const lifecycle = [
    ["testing", t.putTesting], ["published", t.putOnline], ["retired", t.takeOffline],
  ];
  return <div className="admin-tools">
    <section className="at-catalog">
      <div className="at-toolbar">
        <nav aria-label={en ? "Publication status" : "发布状态"}>
          {Object.entries(filters).map(([key, label]) =>
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}<span>{counts[key]}</span></button>)}
        </nav>
        <label className="at-search"><MagnifyingGlass size={18}/>
          <input type="search" aria-label={t.searchTools} placeholder={t.searchTools} value={query} onChange={(event) => setQuery(event.target.value)}/>
        </label>
      </div>
      <FeaturedPlacement t={t} en={en} tools={tools} ids={ids} onChange={setPlacement}
        canManage={canManage} dirty={dirty} onSave={savePlacement} busy={busy} />
      <div className="at-columns at-head" aria-hidden="true">
        <span>{en ? "Tool" : "工具名称"}</span><span>{en ? "Category" : "工具分类"}</span>
        <span>{en ? "Publication" : "发布状态"}</span><span>{t.runtime}</span>
        <span>{t.cost}</span><span>{t.action}</span>
      </div>
      {visible.map((tool) => {
        const state = publication(tool);
        const open = expanded === tool.id;
        const rank = ids.indexOf(tool.id) + 1;
        const limitReached = !rank && ids.length >= placementLimit;
        const name = nameOf(tool, en);
        const actionLabel = open ? (en ? "Collapse" : "收起") : canManage ? (en ? "Manage" : "管理") : t.details;
        return <article className="at-item" key={tool.id} data-open={open}>
          <div className="at-columns">
            <div className="at-name">
              <ProductToolIcon tool={tool} compact size={20}/>
              <div><strong>{name}</strong>
                <small>{tool.slug}{rank > 0 && <b>{en ? "Featured" : "精选"} #{rank}</b>}</small>
              </div>
            </div>
            <span className="at-category">{categoryOf(tool, en)}</span>
            <span className={"at-status " + state}>{filters[state]}</span>
            <span className="at-runtime" data-ready={tool.runtimeStatus === "ready"}>{statusOf(tool.runtimeStatus, en)}</span>
            <span className="at-price">{priceOf(tool, locale, t.credits)}</span>
            <button className="at-expand" aria-expanded={open} aria-label={actionLabel + " " + name} onClick={() => setExpanded(open ? null : tool.id)}>
              {actionLabel}{open ? <CaretUp size={14}/> : <CaretDown size={14}/>}
            </button>
          </div>
          {open && <div className="at-details">
            <p>{en ? tool.descriptionEn : tool.descriptionZh}</p>
            <p>{en ? "Health: " : "健康状态："}{statusOf(tool.healthStatus, en)}{tool.version != null && (en ? " · Version " : " · 版本 ") + tool.version}</p>
            {canManage && <>
              <div className="at-commands">
                {editors.map(([key, Icon, label, onSave]) =>
                  <button key={key} disabled={busy} onClick={() => setEditor({ tool, kind: key, onSave })}><Icon size={16}/>{label}</button>)}
                <button disabled={limitReached || busy} onClick={() => {
                  setPlacement(rank ? ids.filter((id) => id !== tool.id) : [...ids, tool.id]);
                }}><Megaphone size={16}/>{rank ? t.removeFeatured : limitReached ? (en ? "Placement full" : "广告位已满") : t.addFeatured}</button>
              </div>
              <div className="at-commands at-release">
                <span>{en ? "Publication" : "发布管理"}</span>
                {lifecycle.map(([key, title]) => <button key={key} className={"at-" + key}
                  disabled={busy || state === (key === "retired" ? "offline" : key)}
                  onClick={() => setEditor({ tool, kind: "lifecycle", title, state: key, onSave: onLifecycle })}>{title}</button>)}
              </div>
            </>}
          </div>}
        </article>;
      })}
      {!visible.length && <div className="at-empty" role="status">
        {tools.length ? <>
          <p>{en ? "No tools match these filters." : "未找到符合条件的工具"}</p>
          <button onClick={() => { setQuery(""); setFilter("all"); }}>{en ? "Clear filters" : "清空筛选"}</button>
        </> : t.noData}
      </div>}
    </section>
    {editor && canManage && <ToolEditor {...editor} en={en} t={t} onResetBranding={onResetBranding}
      message={message} close={() => setEditor(null)} />}
  </div>;
}

const searchKeys = ["aliasesZh", "aliasesEn", "exampleQueries", "capabilities", "exclusions"];
const guideFields = [
  ["titleZh", "中文标题", "Chinese title", 0, 120], ["titleEn", "英文标题", "English title", 0, 120],
  ["summaryZh", "中文摘要", "Chinese summary", 3, 300], ["summaryEn", "英文摘要", "English summary", 3, 300],
  ["contentZh", "中文正文", "Chinese content", 8, 12000], ["contentEn", "英文正文", "English content", 8, 12000],
];

function editorDraft(kind, tool) {
  if (kind === "branding") return { icon: null, iconColor: tool.iconColor || "#2768EB", iconBackground: tool.iconBackground || "#EDF4FF" };
  if (kind === "pricing") return {
    free: Number(tool.creditCost) === 0 && tool.runtimeKind !== "desktop-product",
    cost: Number(tool.creditCost) > 0 ? tool.creditCost : "",
  };
  if (kind === "search") {
    const profile = tool.searchProfile || {};
    return {
      ...Object.fromEntries(searchKeys.map((key) => [key, (profile[key] || []).join("\n")])),
      searchPriority: Number(profile.searchPriority || 0), enabled: profile.enabled !== false,
    };
  }
  if (kind === "guide") {
    const manual = tool.manual || {};
    return {
      titleZh: manual.titleZh || tool.nameZh + "使用手册", titleEn: manual.titleEn || tool.nameEn + " User Guide",
      summaryZh: manual.summaryZh || "", summaryEn: manual.summaryEn || "", contentZh: manual.contentZh || "", contentEn: manual.contentEn || "",
      status: manual.status || "draft", homepageVisible: Boolean(manual.homepageVisible), supportEnabled: manual.supportEnabled !== false,
    };
  }
  return {};
}

function ToolEditor({ t, en, tool, kind, title, state, message, onSave, onResetBranding, close }) {
  const dialog = useRef(null);
  const desktop = tool.runtimeKind === "desktop-product";
  const [draft, setDraft] = useState(() => editorDraft(kind, tool));
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const field = (key) => ({ value: draft[key], onChange: (event) => setDraft({ ...draft, [key]: event.target.value }) });
  const [heading, submitLabel] = {
    lifecycle: [title, title],
    pricing: [t.pricingTitle, t.savePricing],
    branding: [t.brandingTitle, t.saveBranding],
    search: [t.searchProfileTitle, t.saveSearchProfile],
    guide: [en ? "Tool user guide" : "工具使用手册", en ? "Save guide" : "保存手册"],
  }[kind];
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (!draft.icon) return;
    const url = URL.createObjectURL(draft.icon);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft.icon]);

  const chooseIcon = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024 || !file.size || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      event.target.value = "";
      setError(en ? "Choose a PNG, JPG or WebP image up to 2 MB." : "请上传不超过 2 MB 的 PNG、JPG 或 WebP 图片。");
      return;
    }
    setError("");
    setDraft({ ...draft, icon: file });
  };

  const submit = async (event, reset = false) => {
    event.preventDefault();
    if (saving || !reason.trim()) return;
    const note = reason.trim();
    setFailed(false);
    setError("");
    setSaving(true);
    try {
      let ok;
      if (kind === "lifecycle") ok = await onSave(tool.id, state, note);
      if (kind === "branding") {
        if (reset) ok = await onResetBranding(tool.id, note);
        else {
          const form = new FormData();
          form.set("reason", note);
          form.set("iconColor", draft.iconColor);
          form.set("iconBackground", draft.iconBackground);
          if (draft.icon) form.set("icon", draft.icon);
          ok = await onSave(tool.id, form);
        }
      }
      if (kind === "pricing") ok = await onSave(tool.id, { reason: note, creditCost: draft.free ? 0 : Number(draft.cost) });
      if (kind === "search") {
        const profile = { enabled: draft.enabled, searchPriority: Number(draft.searchPriority), reason: note };
        for (const key of searchKeys) {
          const values = draft[key].split(/[\n,，]/).map((item) => item.trim()).filter(Boolean);
          if (values.length > 40 || values.some((value) => value.length > 120)) {
            setError(t[key] + (en ? ": up to 40 entries, 120 characters each." : "：最多 40 项，每项不超过 120 个字符。"));
            return;
          }
          profile[key] = values;
        }
        ok = await onSave(tool.id, profile);
      }
      if (kind === "guide") ok = await onSave(tool.id, { ...draft, reason: note });
      if (ok) close();
      else setFailed(true);
    } finally { setSaving(false); }
  };
  return <dialog ref={dialog} className="at-dialog" aria-labelledby="at-heading"
    onCancel={(event) => { event.preventDefault(); if (!saving) close(); }}>
    <form className={"admin-branding-dialog at-editor-" + kind} onSubmit={submit}>
      <header>
        <div><h2 id="at-heading">{heading}</h2><p>{nameOf(tool, en)}</p></div>
        <button type="button" disabled={saving} onClick={close} aria-label={t.close}><X size={20}/></button>
      </header>
      {kind === "lifecycle" && <>
        <p className="admin-pricing-hint">{state === "retired"
          ? en ? "Customers will no longer be able to access this tool." : "下线后，普通用户将无法再使用该工具。"
          : t.publicationHint}</p>
        {state === "published" && tool.runtimeStatus !== "ready" && <p className="at-warning">
          {en ? "Runtime is not ready. Publishing alone does not make this tool available." : "运行环境尚未就绪。仅上线不会让用户正常使用此工具。"}
        </p>}
      </>}
      {kind === "branding" && <>
        <div className="admin-branding-preview">
          <ProductToolIcon tool={{ ...tool, iconUrl: preview || tool.iconUrl, iconColor: draft.iconColor, iconBackground: draft.iconBackground }} size={28}/>
          <div><strong>{nameOf(tool, en)}</strong><p>{t.brandingHint}</p></div>
        </div>
        <label className="admin-branding-upload"><ImageSquare size={20}/><strong>{draft.icon?.name || t.iconUpload}</strong>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseIcon}/>
        </label>
        <div className="admin-branding-colors">
          {["iconColor", "iconBackground"].map((key) =>
            <label key={key}>{t[key]}<span><input type="color" {...field(key)}/><code>{draft[key].toUpperCase()}</code></span></label>)}
        </div>
      </>}
      {kind === "pricing" && <>
        <p className="admin-pricing-hint">{desktop
          ? (en ? "Desktop licenses are redeemed once. Set a positive credit price." : "桌面产品一次兑换，永久使用。兑换积分必须大于零。")
          : tool.runtimeKind === "external-link"
            ? (en ? "This setting does not change prices on the external site." : "这是独立产品，修改本平台的积分设置不会影响外部网站的价格。")
            : t.pricingHint}</p>
        {!desktop && <fieldset><legend>{t.pricingMode}</legend><div className="admin-pricing-options">
          {[true, false].map((free) => <button type="button" key={String(free)}
            aria-pressed={free === draft.free} className={free === draft.free ? "active" : ""}
            onClick={() => setDraft({ ...draft, free })}>
            {free ? <Gift size={20}/> : <Coins size={20}/>}
            <strong>{free ? t.freeTool : t.paidTool}</strong>
            <CheckCircle size={16} weight={free === draft.free ? "fill" : "regular"}/>
          </button>)}
        </div></fieldset>}
        {!draft.free && <label>{desktop ? (en ? "Redemption cost" : "兑换积分") : t.creditsPerRun}<div className="admin-credit-input">
          <Coins size={18}/><input type="number" min="1" max="100000" required {...field("cost")}/><span>{t.credits}</span>
        </div></label>}
      </>}
      {kind === "search" && <>
        <p className="admin-pricing-hint">{t.searchProfileHint}</p>
        <div className="admin-search-profile-grid">
          {searchKeys.map((key) => <label key={key}>{t[key]}<textarea rows="4" {...field(key)}/></label>)}
          <label>{t.searchPriority}<input type="number" min="-100" max="100" {...field("searchPriority")}/></label>
        </div>
        <label className="admin-search-enabled"><input type="checkbox" checked={draft.enabled}
          onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })}/>{t.searchEnabled}</label>
      </>}
      {kind === "guide" && <>
        <div className="admin-search-profile-grid">
          {guideFields.map(([key, zhLabel, enLabel, rows, maxLength]) => {
            const required = key.endsWith("Zh") && draft.status === "published";
            return <label key={key}>{en ? enLabel : zhLabel}{required ? " *" : ""}
              {rows ? <textarea rows={rows} required={required} maxLength={maxLength} {...field(key)}/>
                : <input required={required} maxLength={maxLength} {...field(key)}/>}
            </label>;
          })}
        </div>
        <div className="admin-manual-options">
          <label><input type="checkbox" checked={draft.status === "published"}
            onChange={(event) => setDraft({ ...draft, status: event.target.checked ? "published" : "draft" })}/>{en ? "Publish guide" : "发布手册"}</label>
          <label><input type="checkbox" checked={draft.homepageVisible}
            onChange={(event) => setDraft({ ...draft, homepageVisible: event.target.checked })}/>{en ? "Show in homepage resources" : "展示在首页资料区"}</label>
          <label><input type="checkbox" checked={draft.supportEnabled}
            onChange={(event) => setDraft({ ...draft, supportEnabled: event.target.checked })}/>{en ? "Available to customer support" : "允许客服引用链接"}</label>
        </div>
      </>}
      <label>{kind === "pricing" ? t.pricingReason : t.brandingReason}<input value={reason} onChange={(event) => setReason(event.target.value)} required maxLength="500"/></label>
      {(failed || error) && <p role="alert" className="at-warning">{error || message || (en ? "Could not save. Please try again." : "保存失败，请重试。")}</p>}
      <footer>
        {kind === "branding" ? <button type="button" onClick={(event) => submit(event, true)} className="danger"
          disabled={saving || !reason.trim() || (!tool.iconUrl && !tool.iconColor && !tool.iconBackground)}>{t.resetBranding}</button>
          : <button type="button" disabled={saving} onClick={close}>{t.close}</button>}
        <button type="submit" className="admin-primary" disabled={saving || !reason.trim() || (kind === "branding" && Boolean(error))}>
          {saving ? <SpinnerGap className="spin" size={16}/> : <Check size={16}/>}{submitLabel}
        </button>
      </footer>
    </form>
  </dialog>;
}
