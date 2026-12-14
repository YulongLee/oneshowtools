import { ArrowRight, Coffee, Cookie, Hamburger, IceCream, Pizza, Popcorn } from "@phosphor-icons/react";
import "./home-story-sample.css";

function ReadingPreview({ isEn }) {
  return <>
    <rect x="20" y="29" width="42" height="24" rx="5" fill="#dae8ff" />
    <text x="25" y="46" fill="#3154d4" fontWeight="600">mist</text>
    <text x="67" y="46">{isEn ? "over the lake" : "笼罩着湖面，"}</text>
    <text x="22" y="74">{isEn ? "softens the skyline." : "远山若隐若现。"}</text>
    <path d="M22 92 H198" stroke="#dce5f5" />
    <text x="22" y="119" fontWeight="600">mist</text>
    <text x="70" y="119" fill="#5a7093">/mɪst/</text>
    <text x="138" y="119" fill="#3154d4">{isEn ? "thin fog" : "薄雾"}</text>
  </>;
}

function ChartPreview() {
  return <>
    <path d="M20 18 H200 V124 H20Z" fill="#fff4f1" />
    <path d="M20 18 H200 V34 C132 42 88 93 20 94Z" fill="#e1f6f1" />
    <path d="M20 53H200 M20 89H200 M80 18V124 M140 18V124" stroke="#a8bfcc" strokeOpacity=".4" strokeDasharray="4 3" />
    <path d="M20 18V124H200" fill="none" stroke="#8195aa" />
    <path d="M20 94 C88 93 132 42 200 34" stroke="#e75d54" strokeWidth="3" fill="none" />
    {[[46,64],[103,37],[131,83],[173,68]].map(([cx,cy],i) =>
      <circle key={cx} cx={cx} cy={cy} r="9" fill={i < 2 ? "#169e87" : "#fa975b"} stroke="white" strokeWidth="3" />)}
  </>;
}

function TierPreview() {
  const tiers = [
    ["S", "#ffb09f", [Pizza, IceCream, Popcorn]],
    ["A", "#ffd28d", [Hamburger, Coffee]],
    ["B", "#ffeb99", [Cookie]],
  ];
  return tiers.map(([rank, color, icons], i) =>
    <g key={rank} transform={`translate(16 ${15 + 40 * i})`}>
      <rect width="188" height="36" rx="6" fill="#f5f6fa" />
      <rect width="36" height="36" rx="6" fill={color} />
      <text x="18" y="24" fontWeight="700" textAnchor="middle">{rank}</text>
      {icons.map((Icon, j) => <Icon key={j} x={48 + 40 * j} y="4" size={28} weight="duotone" color="#865224" />)}
    </g>);
}

function PersonalityPreview() {
  return [["E","I",42,"#6e68db"],["S","N",84,"#368fc6"],["T","F",65,"#218e79"],["J","P",102,"#c97d32"]]
    .map(([left, right, x, color], i) => <g key={left} transform={`translate(0 ${30 + 28 * i})`}>
      <text x="23" y="5" textAnchor="middle">{left}</text>
      <text x="197" y="5" textAnchor="middle">{right}</text>
      <rect x="40" y="-5" width="140" height="10" rx="5" fill={color} opacity=".2" />
      <circle cx={40 + x} r="8" fill={color} stroke="white" strokeWidth="2" />
    </g>);
}

const stories = {
  "word-immersion": {
    preview: ReadingPreview, tint: "#ebf3ff",
    zh: ["词浸英语", "读中文文章，顺手学英语", "开始阅读"],
    en: ["WordIn", "Learn words in context", "Start reading"],
  },
  "product-kill-line-analyzer": {
    preview: ChartPreview, tint: "#e7f6f2",
    zh: ["斩杀线", "一张图对比价格和功能", "对比产品"],
    en: ["Kill Line", "Plot price vs. features", "Compare tools"],
  },
  "hang-la-tier-list-generator": {
    preview: TierPreview, tint: "#fff3e7",
    zh: ["夯拉排行榜", "给喜欢的零食排个名", "制作榜单"],
    en: ["Tier lists", "Rank your favorite snacks", "Build a list"],
  },
  "mbti-personality-test": {
    preview: PersonalityPreview, tint: "#f3eefe",
    zh: ["MBTI 自测", "从日常选择看性格偏好", "开始自测"],
    en: ["MBTI test", "Explore your preferences", "Take the test"],
  },
};

export function HomeStorySample({ tool, isEn, onRun, ToolLink, ToolIcon }) {
  const story = stories[tool.slug];
  if (!story) return null;
  const Preview = story.preview;
  const [title, description, action] = isEn ? story.en : story.zh;
  return <article className="home-sample story-sample" style={{ backgroundColor: story.tint }}>
    <ToolIcon tool={tool} size={22} />
    <h3>{title}</h3>
    <p>{description}</p>
    <svg className="story-sample-art" viewBox="0 0 220 144" aria-hidden="true">
      <Preview isEn={isEn} />
    </svg>
    <ToolLink tool={tool} onRun={onRun}>{action}<ArrowRight size={16} /></ToolLink>
  </article>;
}
