import { SEARCH_TOPICS } from "../shared/search-topics.mjs";
import "./public-tool-guide.css";

export function SearchTopics({ slug }) {
  const topics = SEARCH_TOPICS[slug];
  if (!Array.isArray(topics)) return null;
  const home = slug === "home";
  const Heading = home ? "h2" : "h3";
  return <section className={home ? "landing-section search-topics" : "search-topics"}>
    <Heading>常见问题</Heading>
    <div>{topics.map(({ question, answer }) => <details key={question}>
      <summary>{question}</summary>
      <p>{answer}</p>
    </details>)}</div>
  </section>;
}
