import React, { useMemo, useState } from "react";

import { LEGAL_VERSION, legalDocuments as documents } from "../shared/legal-documents.mjs";
export { LEGAL_VERSION, resolveLegalDocument } from "../shared/legal-documents.mjs";

export function LegalPage({ type }) {
  const [locale, setLocale] = useState(() => localStorage.getItem("ost_locale") === "en" ? "en" : "zh-CN");
  const document = useMemo(() => documents[locale]?.[type] || documents["zh-CN"].terms, [locale, type]);
  const labels = locale === "en" ? { home: "Back to home", terms: "Terms", privacy: "Privacy", credits: "Credits & refunds", effective: "Effective / updated" } : { home: "返回首页", terms: "用户协议", privacy: "隐私政策", credits: "积分与退款", effective: "生效及更新日期" };
  const switchLocale = () => setLocale((value) => { const next = value === "en" ? "zh-CN" : "en"; localStorage.setItem("ost_locale", next); return next; });
  return <div className="legal-shell">
    <header className="legal-topbar"><a className="legal-brand" href="/"><span>1</span><strong>OneShow<span>Tools</span></strong></a><nav><a href="/legal/terms">{labels.terms}</a><a href="/legal/privacy">{labels.privacy}</a><a href="/legal/credits">{labels.credits}</a></nav><button onClick={switchLocale}>{locale === "en" ? "中文" : "EN"}</button></header>
    <main className="legal-document"><a className="legal-back" href="/">← {labels.home}</a><div className="legal-title"><p>LEGAL · ONESHOWTOOLS</p><h1>{document.title}</h1><span>{labels.effective}：{LEGAL_VERSION}</span></div>
      <p className="legal-intro">{document.intro}</p>
      {document.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
    </main>
    <footer className="legal-footer">© 2026 OneShowTools · 杭州临平知界智能技术</footer>
  </div>;
}
