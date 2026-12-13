import creative from "./search-topics/creative.mjs";
import daily from "./search-topics/daily.mjs";
import rankings from "./search-topics/rankings.mjs";
import { HOME_KEYWORDS, TOOL_SEARCH_CONTENT } from "./tool-search-content.mjs";

const home = [
  {
    question: "中文 AI 工具导航怎么用，不知道工具名字也能搜吗？",
    answer: "可以。先在工具目录里输入想完成的任务，例如「修改图片文字」或「视频配乐」。想浏览同类工具，可以清空搜索，按分类筛选，再根据工具说明选择需要的输出格式。",
    both: ["中文 AI 工具导航", "一站式 AI 工具平台"],
    baidu: ["好用的中文在线工具网站", "不知道名字怎么找 AI 工具", "按用途查找人工智能工具"],
    google: ["OneShowTools 工具目录", "AI 工具分类检索", "中文 AI 工具合集网页版"],
  },
  {
    question: "在线 AI 工具怎么收费，哪些操作会扣积分？",
    answer: "先看具体工具的费用说明。部分工具免费，其他工具按次计费或一次兑换。按次计费时，先核对提交按钮附近的积分数；套餐不等于不限次数，具体权益和退款条件见「积分与退款规则」。",
    both: ["在线 AI 工具怎么收费", "OneShowTools 积分规则"],
    baidu: ["AI 工具每用一次都要花钱吗", "怎么查一次生成要多少积分", "开通会员可以无限用 AI 吗"],
    google: ["OneShowTools 免费工具和付费工具", "AI 工具按次计费和一次兑换区别", "OneShowTools 会员套餐使用次数"],
  },
  {
    question: "做产品测评短视频需要哪些工具，怎么准备榜单和配乐？",
    answer: "先定评选标准。按小时费用比较套餐，用性价比排名；想分档点评，用夯拉排行榜。导出榜单或录下排名过程，再给口播选一段不带人声的配乐，在剪辑软件里合成视频。",
    both: ["做产品测评短视频需要哪些工具", "短视频创作工具箱"],
    baidu: ["抖音产品测评榜单怎么做", "做排行视频用什么配乐", "录屏做产品对比视频用哪个工具"],
    google: ["测评视频素材制作流程", "短视频榜单图片和 BGM 制作", "产品排行视频按价格排序还是分档"],
  },
  {
    question: "OneShowTools 生成的文件在哪里找，关掉网页还能下载吗？",
    answer: "用提交时的账号登录工作台，先在「任务中心」查看处理状态，再到「文件中心」查找已保存的结果。只在浏览器里导出的作品，请查看本机下载记录。需要长期保留的文件，建议及时下载备份。",
    both: ["OneShowTools 生成的文件在哪里找", "AI 工具历史任务查询"],
    baidu: ["关掉网页后怎么找生成的图片", "AI 任务做完了去哪里下载", "导出的图片为什么在文件中心找不到"],
    google: ["OneShowTools 文件中心入口", "OneShowTools 任务进度查看", "浏览器本地导出和云端保存的区别"],
  },
];

export const SEARCH_TOPICS = { home, ...creative, ...daily, ...rankings };

// The inventory maps queries to answers; only the questions and answers are page copy.
export const KEYWORD_PLAN = Object.entries({ home: { keywords: HOME_KEYWORDS }, ...TOOL_SEARCH_CONTENT })
  .flatMap(([slug, guide]) => [
    ...guide.keywords.map((query) => ({ slug, query, focus: "both", core: true })),
    ...(SEARCH_TOPICS[slug] ?? []).flatMap((topic) => ["both", "baidu", "google"].flatMap((focus) =>
      topic[focus].map((query, index) => ({ slug, query, focus, question: topic.question, primary: focus === "both" && index === 0 })))),
  ]);
