export type ImaginationItem = {
  slug: string;
  title: string;
  emoji: string;
  who: string;
  whyPay: string;
  deliverables: string;
  duration: string;
  prep: string;
  publishTpl: string;
  publishTitle: string;
};

export const IMAGINATION_ITEMS: ImaginationItem[] = [
  { slug: "dream", title: "梦境成片", emoji: "💤",
    who: "做过印象深刻梦境的人 / 想做超现实视觉的创作者",
    whyPay: "梦境难用文字讲清，画面比文字更值钱",
    deliverables: "30-60s 视频 1 条 + 分镜稿 + 关键画面图 3-6 张",
    duration: "5-7 天",
    prep: "梦的文字描述、印象最深的 3 个画面、希望的色调",
    publishTpl: "dream-video",
    publishTitle: "想把一个梦境做成 30 秒短片" },
  { slug: "story", title: "故事成片", emoji: "📖",
    who: "脑子里有故事但不会拍的人",
    whyPay: "把脑子里的故事变成可看的画面",
    deliverables: "1-3 分钟剧情短片 + 分镜 + 旁白脚本",
    duration: "7-14 天",
    prep: "故事大纲（300 字以内）、想要的氛围、参考片段链接",
    publishTpl: "story-video",
    publishTitle: "想把我写的一个小故事拍成 1 分钟短片" },
  { slug: "memory", title: "回忆 / 纪念视频", emoji: "🕰️",
    who: "想给家人、朋友、宠物、自己留一段纪念的人",
    whyPay: "把照片和回忆做成有情绪的影像",
    deliverables: "60-90s 纪念视频 + BGM + 字幕",
    duration: "5-10 天",
    prep: "10-30 张照片或片段、想纪念的人/事、希望出现的文字",
    publishTpl: "memory-video",
    publishTitle: "想给家人做一段 1 分钟的纪念视频" },
  { slug: "anniversary", title: "纪念日 / 表白视频", emoji: "💌",
    who: "纪念日、求婚、生日想给重要的人惊喜",
    whyPay: "比文字、礼物更让人记得住",
    deliverables: "30-60s 视频 + 1 张主视觉图",
    duration: "3-7 天",
    prep: "对方的照片、要说的话、纪念日是什么",
    publishTpl: "memory-video",
    publishTitle: "想给 TA 做一段纪念日惊喜视频" },
  { slug: "ai-drama", title: "AI 短剧片段", emoji: "🎬",
    who: "想试 AI 短剧但不会做的内容创作者",
    whyPay: "AI 短剧是当下风口，能直接发账号涨粉",
    deliverables: "1-3 集 60-90s 短剧 + 分镜 + 角色一致性图",
    duration: "10-20 天",
    prep: "剧情梗概、角色形象描述、希望的风格（古风/校园/悬疑等）",
    publishTpl: "ai-short-drama",
    publishTitle: "想做 1 集 AI 短剧片段" },
  { slug: "novel", title: "小说片段视觉化", emoji: "📚",
    who: "小说作者 / 同人作者 / 想给自己作品配画面的人",
    whyPay: "让读者看到脑海里的角色和场景",
    deliverables: "1-2 分钟视觉化片段 + 关键场景图 5-10 张",
    duration: "7-14 天",
    prep: "小说原文片段（1000 字以内）、角色设定、世界观参考图",
    publishTpl: "novel-video",
    publishTitle: "想把我小说里的一个片段做成视觉化视频" },
  { slug: "pet", title: "宠物故事视频", emoji: "🐶",
    who: "养宠物的人 / 宠物账号博主 / 纪念去世宠物",
    whyPay: "宠物题材高传播 + 强情感共鸣",
    deliverables: "30-60s 视频 + 拟人化形象图 + 配音",
    duration: "5-10 天",
    prep: "宠物照片 5-15 张、想讲的故事、希望的语气（治愈/搞笑/纪念）",
    publishTpl: "pet-story-video",
    publishTitle: "想给我家宠物做一条故事视频" },
  { slug: "parallel", title: "平行世界 / 假如系列", emoji: "🌌",
    who: "脑洞大、爱想「假如…」的人",
    whyPay: "「假如我是…」「假如世界…」自带传播",
    deliverables: "30-60s 概念视频 + 4-8 张关键画面",
    duration: "5-10 天",
    prep: "你想假设的场景一句话、希望的视觉风格",
    publishTpl: "story-video",
    publishTitle: "想做一条「假如…」的平行世界短片" },
  { slug: "highlight", title: "人生高光时刻", emoji: "✨",
    who: "毕业、入职、退休、获奖、人生节点想留念的人",
    whyPay: "把人生大事做成有仪式感的影像",
    deliverables: "60-90s 高光视频 + 1 张主海报",
    duration: "5-10 天",
    prep: "事件介绍、想出现的人/物、希望的情绪基调",
    publishTpl: "memory-video",
    publishTitle: "想给我的人生高光时刻做一段纪念视频" },
  { slug: "self-media-story", title: "自媒体故事化短片", emoji: "📱",
    who: "做账号需要稳定故事化内容的自媒体人",
    whyPay: "故事化内容比纯口播更容易出爆款",
    deliverables: "60-90s 故事短片 1 条 + 分镜 + 配音 + 字幕",
    duration: "5-10 天",
    prep: "想讲的事/选题、账号风格、对标账号链接",
    publishTpl: "story-video",
    publishTitle: "想给账号做一条故事化短片" },
];

export function findImagination(slug: string): ImaginationItem | null {
  return IMAGINATION_ITEMS.find(i => i.slug === slug) ?? null;
}

export const IMAGINATION_TAGS = [
  "梦境成片", "故事成片", "AI短剧", "纪念视频", "小说片段",
  "宠物视频", "电影感", "幻想世界", "自媒体故事", "分镜脚本",
  "AI配音", "剪辑合成", "角色一致性",
];
