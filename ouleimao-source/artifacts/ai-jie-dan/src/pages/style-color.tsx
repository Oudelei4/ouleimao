import { useState } from "react";
import {
  Search, Plus, Heart, MessageCircle, Eye, Bookmark,
  Home as HomeIcon, Compass, Users, User, Bell,
} from "lucide-react";

type Theme = {
  key: "A" | "B" | "C" | "D";
  name: string;
  tagline: string;
  primary: string;
  primarySoft: string;
  trade: string;
  bg: string;
  bgSoft: string;
  card: string;
  text: string;
  textMuted: string;
  border: string;
  fit: string;
};

const THEMES: Theme[] = [
  {
    key: "A",
    name: "方案 A · 现有暖橙版",
    tagline: "保持当前方向 / 友好 / 中等交易感",
    primary: "#FF6A00",
    primarySoft: "#FFE9D6",
    trade: "#FF7A00",
    bg: "#FFFDFA",
    bgSoft: "#F7F4EE",
    card: "#FFFFFF",
    text: "#1F1F1F",
    textMuted: "#6B6B6B",
    border: "#F0E9DD",
    fit: "适合：交易型用户 + 普通求助者。氛围介于「淘宝」和「闲鱼」之间，发单接单都自然，社区感稍弱。",
  },
  {
    key: "B",
    name: "方案 B · 闲鱼黄版",
    tagline: "轻交易 / 大众 / 可逛 / 低门槛",
    primary: "#FFD21E",
    primarySoft: "#FFF6C2",
    trade: "#FF7A00",
    bg: "#FFFDF4",
    bgSoft: "#F7F8FA",
    card: "#FFFFFF",
    text: "#1F1F1F",
    textMuted: "#6E6E6E",
    border: "#EEE7C8",
    fit: "适合：大众用户 + 学生 + 想随便逛逛的人。气质轻松不促销，比 A 更日常，比闲鱼更克制。",
  },
  {
    key: "C",
    name: "方案 C · 小红书轻红版",
    tagline: "社区内容感 / 作品晒晒 / 圈子氛围",
    primary: "#FF2442",
    primarySoft: "#FFE4E8",
    trade: "#FF7A00",
    bg: "#FFFFFF",
    bgSoft: "#F7F8FA",
    card: "#FFFFFF",
    text: "#1F1F1F",
    textMuted: "#6E6E6E",
    border: "#F0E5E7",
    fit: "适合：创作者 + 内容型用户 + 喜欢晒作品的人。AI 圈子和创作者卡片最出彩，但纯交易用户会觉得「不像接单平台」。",
  },
  {
    key: "D",
    name: "方案 D · 中性高级版",
    tagline: "高级 / 耐看 / 内容为主 / 少色彩干扰",
    primary: "#1F1F1F",
    primarySoft: "#EFEFEF",
    trade: "#FF7A00",
    bg: "#F6F7F9",
    bgSoft: "#EFF1F4",
    card: "#FFFFFF",
    text: "#1F1F1F",
    textMuted: "#6E6E6E",
    border: "#E8EAEE",
    fit: "适合：商家 + 专业服务方 + 长期使用者。最耐看、最不容易审美疲劳，但首屏冲击力最弱。",
  },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="text-xs font-medium text-neutral-500 mb-2 uppercase tracking-wide">{title}</div>
      {children}
    </div>
  );
}

function Avatar({ seed, size = 36, theme }: { seed: string; size?: number; theme: Theme }) {
  const ch = seed.slice(0, 1).toUpperCase();
  return (
    <div
      className="rounded-full flex items-center justify-center font-semibold shrink-0"
      style={{
        width: size, height: size,
        background: theme.primarySoft,
        color: theme.primary === "#FFD21E" ? "#8A6D00" : theme.primary,
        fontSize: size * 0.4,
      }}
    >{ch}</div>
  );
}

function VariantBlock({ theme }: { theme: Theme }) {
  const isYellow = theme.key === "B";
  const isNeutral = theme.key === "D";
  const primaryFg = isYellow ? "#1F1F1F" : "#FFFFFF";

  return (
    <div className="rounded-2xl overflow-hidden border" style={{ borderColor: theme.border, background: theme.bg }}>
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: theme.border, background: theme.card }}>
        <div>
          <div className="font-bold text-base" style={{ color: theme.text }}>{theme.name}</div>
          <div className="text-xs mt-0.5" style={{ color: theme.textMuted }}>{theme.tagline}</div>
        </div>
        <div className="flex items-center gap-1.5">
          {[theme.primary, theme.trade, theme.bg, theme.card].map((c, i) => (
            <div key={i} className="w-6 h-6 rounded-md border" style={{ background: c, borderColor: theme.border }} title={c} />
          ))}
        </div>
      </div>

      {/* Phone preview */}
      <div className="p-5 flex justify-center" style={{ background: theme.bgSoft }}>
        <div
          className="rounded-[28px] shadow-lg overflow-hidden"
          style={{ width: 360, background: theme.bg, border: `1px solid ${theme.border}` }}
        >
          {/* Status bar */}
          <div className="h-6 flex items-center justify-between px-5 text-[10px]" style={{ color: theme.textMuted }}>
            <span>9:41</span>
            <span>● ● ●</span>
          </div>

          {/* 1. Hero */}
          <div className="px-4 pt-3 pb-4" style={{ background: theme.bg }}>
            <div className="flex items-center justify-between mb-3">
              <div className="font-bold text-lg" style={{ color: theme.text }}>欧雷猫</div>
              <Bell className="w-5 h-5" style={{ color: theme.textMuted }} />
            </div>
            <div
              className="rounded-2xl px-4 py-5 mb-3"
              style={{
                background: isNeutral ? theme.card : `linear-gradient(135deg, ${theme.primary}, ${theme.trade})`,
                color: isNeutral ? theme.text : (isYellow ? "#1F1F1F" : "#FFFFFF"),
                border: isNeutral ? `1px solid ${theme.border}` : "none",
              }}
            >
              <div className="font-bold text-lg leading-snug">找人帮你跑 AI<br/>或者，把你的 AI 技能变现</div>
              <div className="text-xs opacity-80 mt-1.5">需求秒发布 · 创作者一键接单</div>
            </div>

            {/* 2. Search */}
            <div
              className="flex items-center gap-2 px-3.5 h-10 rounded-full"
              style={{ background: theme.card, border: `1px solid ${theme.border}` }}
            >
              <Search className="w-4 h-4" style={{ color: theme.textMuted }} />
              <span className="text-xs" style={{ color: theme.textMuted }}>搜需求 / 创作者 / 作品</span>
            </div>
          </div>

          {/* 3. Four entries */}
          <div className="px-4 pb-3">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { t: "我想找人做", s: "发布需求", c: theme.primary },
                { t: "我想接 AI 单", s: "查看任务", c: theme.trade },
                { t: "逛逛 AI 广场", s: "看看作品", c: isNeutral ? "#6E6E6E" : theme.primary },
                { t: "进 AI 圈子", s: "聊聊讨论", c: isNeutral ? "#6E6E6E" : theme.trade },
              ].map((it, i) => (
                <div
                  key={i}
                  className="rounded-xl p-3"
                  style={{ background: theme.card, border: `1px solid ${theme.border}` }}
                >
                  <div className="w-8 h-8 rounded-lg mb-2" style={{ background: it.c, opacity: isNeutral ? 0.85 : 1 }} />
                  <div className="font-semibold text-sm" style={{ color: theme.text }}>{it.t}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textMuted }}>{it.s}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Plaza demand card */}
          <div className="px-4 pb-3">
            <div className="text-xs font-medium mb-2" style={{ color: theme.text }}>AI 广场 · 最新需求</div>
            <div className="rounded-xl p-3.5" style={{ background: theme.card, border: `1px solid ${theme.border}` }}>
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="font-semibold text-sm leading-snug" style={{ color: theme.text }}>需要 5 张电商主图，米色背景</div>
                <div className="font-bold text-sm shrink-0" style={{ color: theme.trade }}>¥120</div>
              </div>
              <div className="text-xs leading-relaxed mb-2.5" style={{ color: theme.textMuted }}>
                类目：AI 绘图 · 截止：今晚 22:00 · 已收 3 份提案
              </div>
              <div className="flex items-center gap-1.5 mb-2">
                {["#AI绘图", "#电商", "#急"].map(t => (
                  <span key={t} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: theme.primarySoft, color: isYellow ? "#8A6D00" : theme.primary }}>{t}</span>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                <div className="flex items-center gap-1.5">
                  <Avatar seed="林" size={20} theme={theme} />
                  <span className="text-[11px]" style={{ color: theme.textMuted }}>林同学 · 3 分钟前</span>
                </div>
                <button
                  className="text-[11px] font-semibold px-3 py-1 rounded-full"
                  style={{ background: theme.trade, color: "#FFFFFF" }}
                >我要接</button>
              </div>
            </div>
          </div>

          {/* 5. Circle post card */}
          <div className="px-4 pb-3">
            <div className="text-xs font-medium mb-2" style={{ color: theme.text }}>AI 圈子 · 热门</div>
            <div className="rounded-xl p-3.5" style={{ background: theme.card, border: `1px solid ${theme.border}` }}>
              <div className="flex items-center gap-2 mb-2">
                <Avatar seed="阿" size={28} theme={theme} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: theme.text }}>阿珂的 AI 工作日记</div>
                  <div className="text-[10px]" style={{ color: theme.textMuted }}>2 小时前 · 创作者</div>
                </div>
              </div>
              <div className="text-sm leading-relaxed mb-2" style={{ color: theme.text }}>
                今天用 Midjourney 做了一组复古胶片风格，附上 prompt 给大家参考 👇
              </div>
              <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                {[1, 2, 3].map(i => (
                  <div key={i} className="aspect-square rounded-lg" style={{ background: `linear-gradient(135deg, ${theme.primarySoft}, ${theme.bgSoft})` }} />
                ))}
              </div>
              <div className="flex items-center gap-4 text-xs" style={{ color: theme.textMuted }}>
                <span className="flex items-center gap-1"><Heart className="w-3.5 h-3.5" />128</span>
                <span className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" />24</span>
                <span className="flex items-center gap-1"><Bookmark className="w-3.5 h-3.5" />18</span>
                <span className="flex items-center gap-1 ml-auto"><Eye className="w-3.5 h-3.5" />1.2k</span>
              </div>
            </div>
          </div>

          {/* 6. Creator card */}
          <div className="px-4 pb-3">
            <div className="text-xs font-medium mb-2" style={{ color: theme.text }}>推荐创作者</div>
            <div className="rounded-xl p-3.5 flex items-center gap-3" style={{ background: theme.card, border: `1px solid ${theme.border}` }}>
              <Avatar seed="周" size={48} theme={theme} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="font-semibold text-sm truncate" style={{ color: theme.text }}>周野生</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: theme.primarySoft, color: isYellow ? "#8A6D00" : theme.primary }}>认证</span>
                </div>
                <div className="text-[11px] mb-1" style={{ color: theme.textMuted }}>AI 绘图 · 视频剪辑 · 已完成 86 单</div>
                <div className="flex items-center gap-2 text-[10px]" style={{ color: theme.textMuted }}>
                  <span>★ 4.9</span><span>·</span><span>响应 5 分钟</span>
                </div>
              </div>
              <button className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: theme.primary, color: primaryFg }}>关注</button>
            </div>
          </div>

          {/* 9. Tags / buttons / chips */}
          <div className="px-4 pb-3">
            <div className="text-xs font-medium mb-2" style={{ color: theme.text }}>标签 · 按钮 · 头像</div>
            <div className="rounded-xl p-3.5 space-y-2.5" style={{ background: theme.card, border: `1px solid ${theme.border}` }}>
              <div className="flex flex-wrap gap-1.5">
                {["AI 绘图", "视频剪辑", "文案", "翻译", "声音克隆"].map(t => (
                  <span key={t} className="text-[11px] px-2 py-1 rounded-full" style={{ background: theme.bgSoft, color: theme.text, border: `1px solid ${theme.border}` }}>{t}</span>
                ))}
              </div>
              <div className="flex gap-2">
                <button className="flex-1 h-9 rounded-full text-xs font-semibold" style={{ background: theme.primary, color: primaryFg }}>主按钮</button>
                <button className="flex-1 h-9 rounded-full text-xs font-semibold" style={{ background: theme.trade, color: "#FFFFFF" }}>交易按钮</button>
                <button className="flex-1 h-9 rounded-full text-xs font-semibold" style={{ background: theme.card, color: theme.text, border: `1px solid ${theme.border}` }}>次按钮</button>
              </div>
              <div className="flex items-center gap-2">
                {["林", "周", "阿", "M", "L"].map((s, i) => (
                  <Avatar key={i} seed={s} size={32} theme={theme} />
                ))}
              </div>
            </div>
          </div>

          {/* 7. Publish FAB + 8. Bottom nav */}
          <div className="relative pt-2">
            <div className="px-4 pb-2 flex justify-end">
              <button
                className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg"
                style={{ background: theme.trade, color: "#FFFFFF" }}
                title="发布"
              >
                <Plus className="w-7 h-7" strokeWidth={2.5} />
              </button>
            </div>
            <div
              className="grid grid-cols-5 px-2 py-2 border-t"
              style={{ background: theme.card, borderColor: theme.border }}
            >
              {[
                { Icon: HomeIcon, t: "首页", active: true },
                { Icon: Compass, t: "广场", active: false },
                { Icon: Plus, t: "发布", active: false, mid: true },
                { Icon: Users, t: "圈子", active: false },
                { Icon: User, t: "我的", active: false },
              ].map(({ Icon, t, active, mid }, i) => (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  <div
                    className={mid ? "w-9 h-9 rounded-full flex items-center justify-center -mt-4 shadow" : ""}
                    style={mid ? { background: theme.trade, color: "#FFFFFF" } : { color: active ? theme.primary : theme.textMuted }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px]" style={{ color: active ? theme.primary : theme.textMuted }}>{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Fit description */}
      <div className="px-5 py-4 border-t" style={{ borderColor: theme.border, background: theme.card }}>
        <div className="text-xs font-semibold mb-1" style={{ color: theme.text }}>适合程度</div>
        <div className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>{theme.fit}</div>
      </div>
    </div>
  );
}

export default function StyleColorPage() {
  const [view, setView] = useState<"grid" | "A" | "B" | "C" | "D">("grid");

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Top disclaimer */}
      <div className="sticky top-0 z-20 bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs text-amber-900">
        ⚠️ 这是风格样板页，<strong>不影响正式页面</strong>。仅用于对比 AI 接单广场的视觉方案。
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-neutral-900">/style-color · 主视觉方案样板</h1>
          <p className="text-sm text-neutral-500 mt-1">同一组平台内容，4 套配色方向，对比视觉气质而不是功能。</p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setView("grid")}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border ${view === "grid" ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-neutral-200"}`}
          >四套并排</button>
          {THEMES.map(t => (
            <button
              key={t.key}
              onClick={() => setView(t.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border ${view === t.key ? "text-white border-transparent" : "bg-white text-neutral-700 border-neutral-200"}`}
              style={view === t.key ? { background: t.primary, color: t.key === "B" ? "#1F1F1F" : "#FFFFFF" } : undefined}
            >{t.name.replace("方案 ", "")}</button>
          ))}
        </div>

        {view === "grid" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-5">
            {THEMES.map(t => <VariantBlock key={t.key} theme={t} />)}
          </div>
        ) : (
          <div className="max-w-md mx-auto">
            <VariantBlock theme={THEMES.find(t => t.key === view)!} />
          </div>
        )}

        <div className="mt-8 p-5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-700 leading-relaxed">
          <div className="font-semibold mb-2 text-neutral-900">使用说明</div>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            <li>顶部 Tab 可切换「四套并排」或单独查看某一套（单独视图自动居中、模拟手机宽度 360px）。</li>
            <li>每套方案展示同一组：首屏 + 搜索框 + 四个入口 + 广场需求卡 + 圈子帖子卡 + 创作者卡 + 标签/按钮/头像 + 发布 FAB + 底部 5 格导航。</li>
            <li>本页路径独立 `/style-color`，未挂在 MainLayout 下，与正式页面完全隔离。</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
