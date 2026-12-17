import {
  MagicWand, Sparkle, FilePdf, ImageSquare, Microphone, NotePencil, ChartLineUp, Robot,
  MagnifyingGlass, Binoculars, ShareNetwork, FileText, Article, PaperPlaneRight,
  Database, TrendUp, ChartBar, ArrowsClockwise, ShieldCheck, TextAa, GridFour, UserCircle,
  Code, Megaphone, MusicNotes, Briefcase, ArrowsOutLineHorizontal, Brain, ForkKnife, UserFocus,
  BookOpenText, Wrench,
} from "@phosphor-icons/react";

export const iconMap = {
  MagicWand, Sparkle, FilePdf, ImageSquare, Microphone, NotePencil, ChartLineUp, Robot,
  MagnifyingGlass, Binoculars, ShareNetwork, FileText, Article, PaperPlaneRight,
  Database, TrendUp, ChartBar, ArrowsClockwise, ShieldCheck, TextAa, GridFour, UserCircle,
  Code, Megaphone, MusicNotes, Briefcase, ArrowsOutLineHorizontal, Brain, ForkKnife, UserFocus,
  BookOpenText,
};
const commercialToolIconBySlug = {
  "interview-assistant": "/tool-icons-v2/optimized/interview-assistant.png",
  "ai-music-studio": "/tool-icons-v2/optimized/ai-music-studio.png",
  "ai-outfit-changer": "/tool-icons-v2/optimized/ai-outfit-changer.png",
  "ai-id-photo-studio": "/tool-icons-v2/ai-id-photo-studio.png",
  "ai-product-photo": "/tool-icons-v2/optimized/ai-image-generation.png",
  "ai-portrait-studio": "/tool-icons-v2/optimized/ai-image-generation.png",
  "seo-workbench": "/tool-icons-v2/optimized/seo-analysis.png",
  "ai-writer": "/tool-icons-v2/optimized/ai-writing.png",
  "pdf-summary": "/tool-icons-v2/optimized/pdf-tools.png",
  "pdf-merge": "/tool-icons-v2/optimized/pdf-tools.png",
  "hang-la-tier-list-generator": "/tool-icons-v2/optimized/hang-la-tier-list-generator.png",
  "product-kill-line-analyzer": "/tool-icons-v2/product-kill-line-analyzer-v1.png",
  "value-ranking-tool": "/tool-icons-v2/value-ranking-tool.svg",
  "sliding-ancestor-generator": "/tool-icons-v2/optimized/sliding-ancestor-generator.png",
  "mbti-personality-test": "/mbti/mbti-icon-v1.webp",
  "food-nutrition-analyzer": "/food-nutrition/food-nutrition-icon-v1.webp",
  "ai-fridge-recipe": "/fridge-recipes/fridge-recipe-icon-v1.webp",
  "stock-pet": "/stock-pet/niu-lai-le-mascot.png",
  "fortune-cat": "/fortune-cat/zhaocai-gungun-v1.webp",
  "word-immersion": "/word-immersion/wordin-icon-v2.png",
  "image-text-editor": "/image-text-editor/image-text-editor-icon-v2.webp",
};
const resolveToolIconUrl = (tool, fallbackUrl = "") => tool?.iconUrl || commercialToolIconBySlug[tool?.slug] || fallbackUrl;
export function ProductToolIcon({ tool, size = 22, weight = "duotone", compact = false, className = "", loading = "lazy" }) {
  const Icon = iconMap[tool?.icon] || Wrench;
  const iconUrl = resolveToolIconUrl(tool);
  const fallbackUrl = commercialToolIconBySlug[tool?.slug];
  return <span
    className={`tool-icon ${compact ? "compact" : ""} ${tool?.category || ""} ${className}`.trim()}
    style={{ ...(tool?.iconColor ? { color: tool.iconColor } : {}), ...(tool?.iconBackground ? { background: tool.iconBackground } : {}) }}
  ><Icon className="tool-icon-fallback" size={size} weight={weight} />{iconUrl ? <img src={iconUrl} alt="" loading={loading} decoding="async" onError={(event) => {
    const image = event.currentTarget;
    if (fallbackUrl && image.getAttribute("src") !== fallbackUrl) image.src = fallbackUrl;
    else image.style.display = "none";
  }} /> : null}</span>;
}
