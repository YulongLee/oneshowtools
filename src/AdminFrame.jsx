import { useEffect, useRef, useState } from "react";
import {
  ArrowClockwise, ArrowSquareOut, CaretRight, List, SidebarSimple, SignOut, Translate, X,
} from "@phosphor-icons/react";

const groups = [
  ["运营管理", "Operations", ["command", "users", "supportCenter", "promotion", "intelligence"]],
  ["工具与模型", "Tools & models", ["tools", "analytics", "models", "seoSources"]],
  ["财务管理", "Finance", ["commerce", "creditLedger", "finance"]],
  ["系统与安全", "System & security", ["infrastructure", "operations", "admins", "privacy", "audit"]],
];

export function adminRole(t, role) {
  return t[role + "Role"] || t[role] || role;
}

// The standalone HTML contains the server-configured public origin. In path
// mode (Vite, pre-cutover and previews) both apps live on the same site.
export function publicHome() {
  if (typeof document === "undefined") return "/";
  return document.querySelector('meta[name="ost-public-origin"]')?.content || "/";
}

export function AdminBrand() {
  return <span className="ac-brand">
    <img src="/brand/oneshowtools-mark-192.png" width="36" height="36" alt="" />
    <strong>OneShow<span>Tools</span></strong>
  </span>;
}

export function AdminFrame({ nav, session, t, view, navigate, locale, changeLocale, logout, refresh,
  busy, days, setDays, generatedAt, children, overlays }) {
  const [compact, setCompact] = useState(() => localStorage.getItem("ost_admin_compact") === "1");
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  const en = locale === "en";
  const title = t[view];
  const navigation = groups.map(([zh, english, keys]) => ({
    name: en ? english : zh,
    links: keys.map((key) => nav.find(([id]) => key === id)).filter(Boolean),
  })).filter((item) => item.links.length);
  const section = navigation.find(({ links }) => links.some(([key]) => key === view))?.name;
  const collapse = compact ? (en ? "Expand sidebar" : "展开侧栏") : (en ? "Collapse sidebar" : "收起侧栏");
  const role = session.roles.map((code) => adminRole(t, code)).join(" · ");
  const name = session.admin.name || session.admin.email || t.console;
  const period = ["command", "analytics"].includes(view);
  const toggle = () => {
    localStorage.setItem("ost_admin_compact", compact ? "0" : "1");
    setCompact(!compact);
  };
  useEffect(() => {
    document.title = title + " · OneShowTools";
  }, [title]);
  useEffect(() => {
    if (!open) return;
    const element = drawer.current;
    const desktop = matchMedia("(min-width: 881px)");
    const close = () => setOpen(false);
    element.showModal();
    desktop.addEventListener("change", close);
    return () => {
      element.close();
      desktop.removeEventListener("change", close);
    };
  }, [open]);
  function sidebar(mobile) {
    const collapsed = !mobile && compact;
    return <>
      <div className="ac-logo"><AdminBrand />
        {mobile && <button aria-label={t.close} onClick={() => setOpen(false)}><X size={20} /></button>}
      </div>
      <nav aria-label={t.console}>
        {navigation.map(({ name, links }) => <section key={name} aria-label={name}>
          {!collapsed && <h2>{name}</h2>}
          {links.map(([key, Icon]) => <button key={key} type="button" aria-label={t[key]}
            title={collapsed ? t[key] : undefined} aria-current={view === key ? "page" : undefined}
            onClick={() => { setOpen(false); navigate(key); }}>
            <Icon size={19} weight={view === key ? "fill" : "regular"} />
            {!collapsed && <span>{t[key]}</span>}
          </button>)}
        </section>)}
      </nav>
      <footer>
        {!collapsed && <><span className="ac-avatar">{name.slice(0, 1).toUpperCase()}</span>
          <div title={name + " · " + role}><strong>{name}</strong><span>{role}</span></div></>}
        <button title={t.logout} aria-label={t.logout} onClick={logout}><SignOut size={20} /></button>
      </footer>
    </>;
  }
  return <div className={"admin-console" + (compact ? " is-compact" : "")} lang={en ? "en" : "zh-Hans"}>
    <aside id="admin-navigation" className="ac-sidebar ac-desktop">{sidebar(false)}</aside>
    <dialog className="ac-dialog" aria-label={t.console} ref={drawer} onCancel={() => setOpen(false)}
      onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      {open && <div className="ac-sidebar">{sidebar(true)}</div>}
    </dialog>
    <main className="ac-main">
      <div className="ac-top">
        <button className="ac-desktop" aria-controls="admin-navigation" aria-expanded={!compact} title={collapse}
          aria-label={collapse} onClick={toggle}><SidebarSimple size={21} /></button>
        <button className="ac-mobile" aria-label={en ? "Open menu" : "打开菜单"} aria-expanded={open}
          onClick={() => setOpen(true)}><List size={22} /></button>
        <span className="ac-path">{t.console}<CaretRight size={14} />{section}</span>
        <a href={publicHome()} target="_blank" rel="noopener noreferrer" aria-label={t.back} title={t.back}>
          <ArrowSquareOut size={18} /><span>{en ? "View site" : "访问前台"}</span>
        </a>
        <button onClick={changeLocale}><Translate size={18} />{en ? "中文" : "EN"}</button>
      </div>
      <div className="ac-workspace">
        <header className={"ac-heading" + (view === "command" ? " ac-overview-heading" : "")}>
          <div><h1>{title}</h1>
            {period && generatedAt && <time dateTime={new Date(generatedAt).toISOString()}>
              {en ? "Updated " : "更新于 "}{new Date(generatedAt).toLocaleString(locale, {
                month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
                ...(view === "command" ? { timeZone: "Asia/Shanghai", hourCycle: "h23" } : {}),
              })}{view === "command" && (en ? " GMT+8" : " 北京时间")}
            </time>}
          </div>
          <div className="ac-actions">
            {view === "analytics" && <div role="group" aria-label={en ? "Date range" : "统计周期"}>
              {[7, 30, 90].map((n) => <button key={n} aria-pressed={n === days}
                onClick={() => setDays(n)}>{en ? n + " days" : "近 " + n + " 天"}</button>)}
            </div>}
            <button className="ac-refresh" title={t.refresh} aria-label={t.refresh} onClick={refresh} disabled={busy}>
              <ArrowClockwise className={busy ? "spin" : ""} size={18} /><span>{t.refresh}</span>
            </button>
          </div>
        </header>
        {children}
      </div>
    </main>
    {overlays}
  </div>;
}
