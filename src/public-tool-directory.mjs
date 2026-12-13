import { TOOL_SEARCH_CONTENT } from "../shared/tool-search-content.mjs";
import { KEYWORD_PLAN } from "../shared/search-topics.mjs";

const preferredSlugs = [
  "ai-music-studio", "ai-outfit-changer", "food-nutrition-analyzer", "image-text-editor",
  "word-immersion", "product-kill-line-analyzer",
];

const taskAliases = {
  "ai-music-studio": "做一首歌|写歌|作曲|歌曲生成|视频配乐|纯音乐|伴奏|bgm|make a song|generate a song",
  "ai-outfit-changer": "换衣服|换衣|试衣|试穿|换西装|穿搭|outfit|try on|change clothes",
  "food-nutrition-analyzer": "食物热量|拍照查热量|查热量|卡路里|饭有多少热量|calories",
  "ai-fridge-recipe": "冰箱食谱|今晚吃什么|食材做菜|晚饭菜谱|fridge recipe",
  "image-text-editor": "图片转ppt|可编辑ppt|修改图片文字|图片改字|ocr",
  "ai-id-photo-studio": "证件照|工牌头像|职业头像|id photo|headshot",
  "word-immersion": "英语阅读|沉浸式英语阅读|英语词汇|学英语|english reading",
  "product-kill-line-analyzer": "斩杀线|竞品分析|产品对比|竞争力|kill line",
  "value-ranking-tool": "小时价格|每小时价格|单价|性价比|price per hour",
  "hang-la-tier-list-generator": "从夯到拉|图片排行榜|tier list",
  "mbti-personality-test": "mbti|性格测试|人格测试|personality test",
  "interview-assistant": "ai面试助手|求职|面试复盘|interview",
};

const normalize = (value) => String(value || "").normalize("NFKC").toLowerCase().trim();
const compact = (value) => normalize(value).replace(/[\p{P}\p{Z}\s]+/gu, "");

const exactTasks = new Map(KEYWORD_PLAN.filter(({ slug }) => slug !== "home")
  .map(({ query, slug }) => [compact(query), slug]));

export function orderPublicTools(tools) {
  const priority = (slug) => {
    const index = preferredSlugs.indexOf(slug);
    return index === -1 ? preferredSlugs.length : index;
  };
  return tools.filter((tool) => !tool.publicationState || tool.publicationState === "published")
    .sort((a, b) => priority(a.slug) - priority(b.slug));
}

export function matchPublicTools(tools, query, suggestions = []) {
  const term = compact(query);
  const owner = exactTasks.get(term);
  if (!normalize(query)) return tools;
  if (!term) return [];
  const recommended = new Map(suggestions
    .filter((item) => Number(item.confidence) >= .32)
    .map((item, index) => [item.slug, index]));
  return tools.map((tool) => {
    const names = [tool.nameZh, tool.nameEn, tool.slug].map(compact);
    const aliases = [...(taskAliases[tool.slug] || "").split("|"), ...(TOOL_SEARCH_CONTENT[tool.slug]?.keywords || [])].map(compact).filter(Boolean);
    const searchable = [compact(tool.descriptionZh), compact(tool.descriptionEn), ...aliases];
    let score = 0;
    if (names.some((name) => name === term)) score = 300;
    else if (tool.slug === owner) score = 250;
    else if (names.some((name) => name.includes(term))) score = 200;
    else if (searchable.some((text) => text.includes(term)) || aliases.some((alias) => term.includes(alias))) score = 100;
    else if (recommended.has(tool.slug)) score = 50 - recommended.get(tool.slug);
    return { tool, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ tool }) => tool);
}
