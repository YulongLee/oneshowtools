import { relatedPublicTools, toolPublicHref } from "../shared/public-seo.mjs";
import { TOOL_SEARCH_CONTENT } from "../shared/tool-search-content.mjs";
import { SearchTopics } from "./SearchTopics.jsx";

export function PublicToolGuide({ tool, tools }) {
  const guide = TOOL_SEARCH_CONTENT[tool.slug];
  if (!guide?.steps) return null;
  const related = relatedPublicTools(tool.slug, tools);
  return <article className="public-tool-guide" aria-labelledby="public-tool-guide-title" lang="zh-CN">
    <h2 id="public-tool-guide-title">{guide.title}</h2>
    <p>{guide.intro}</p>
    <section>
      <h3>使用步骤</h3>
      <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <p>{guide.example}</p>
    </section>
    <section>
      <h3>{guide.question}</h3>
      <p>{guide.answer}</p>
    </section>
    <SearchTopics slug={tool.slug} />
    {related.length > 0 && <nav aria-label="相关工具"><h3>相关工具</h3><ul>
      {related.map((item) => <li key={item.slug}><a href={toolPublicHref(item)}>{item.nameZh}</a></li>)}
    </ul></nav>}
  </article>;
}
