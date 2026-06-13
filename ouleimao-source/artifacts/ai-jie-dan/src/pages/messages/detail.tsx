import { useState, useRef, useEffect } from "react";
import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Send, Shield, AlertTriangle, MoreHorizontal, X, Plus,
  Image as ImageIcon, Video, FileText as FileIcon, Receipt, Layers, Headphones, Flag, Clock, ChevronRight,
} from "lucide-react";
import { getOrderNextAction } from "@/lib/orderNextAction";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth, useLoginGate } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { MobileHeader } from "@/components/MobileHeader";
import { MediaUpload, type MediaItem } from "@/components/MediaUpload";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { ReportDialog } from "@/components/ReportDialog";

// ──────────────────────────────────────────────────
// 来源卡片
// ──────────────────────────────────────────────────
function SourceCard({ source }: { source: any }) {
  if (!source) return null;
  const map: Record<string, { label: string; href: string; lines: { k: string; v: string }[]; cta: string }> = {
    task: {
      label: "AI 需求", href: `/tasks/${source.id}`,
      lines: [
        { k: "需求标题", v: source.title },
        { k: "预算", v: source.budget ?? "面议" },
        { k: "周期", v: source.period ?? "—" },
        { k: "状态", v: source.status ?? "—" },
      ], cta: "查看需求",
    },
    service: {
      label: "服务包", href: `/services/db-${source.id}`,
      lines: [
        { k: "服务包", v: source.title },
        { k: "报价方式", v: ({ negotiable: "面议", starting: "起步价", fixed: "固定价", staged: "按阶段" } as any)[source.quoteMode] ?? "—" },
      ], cta: "查看服务包",
    },
    resource: {
      label: "1元内容", href: `/resources/${source.id}`,
      lines: [
        { k: "内容标题", v: source.title },
        { k: "类型", v: source.kindLabel ?? "—" },
      ], cta: "查看内容",
    },
    card: {
      label: "创作者主页", href: `/creators/${source.id}`,
      lines: [
        { k: "创作者", v: source.title },
        { k: "擅长", v: Array.isArray(source.direction) ? source.direction.join("、") : (source.direction ?? "—") },
      ], cta: "查看主页",
    },
    order: {
      label: "订单意向", href: `/orders/${source.id}`,
      lines: [
        { k: "订单号", v: source.title },
        { k: "金额", v: source.amount ? `¥${source.amount}` : "—" },
        { k: "状态", v: source.status ?? "—" },
      ], cta: "查看订单",
    },
  };
  const m = map[source.kind];
  if (!m) return null;
  return (
    <div className="px-3 py-2 border-b bg-[#F0F7FF]/40">
      <div className="rounded-xl border border-[#BAD8FF] bg-white p-3 flex items-start gap-3">
        <Badge className="badge-info text-[10px] mt-0.5">{m.label}</Badge>
        <div className="flex-1 min-w-0 text-xs space-y-0.5">
          {m.lines.map(line => (
            <div key={line.k} className="flex gap-2"><span className="text-muted-foreground shrink-0 w-14">{line.k}</span><span className="flex-1 truncate">{line.v}</span></div>
          ))}
        </div>
        <Link href={m.href}><Button size="sm" variant="outline" className="h-7 text-[11px] shrink-0">{m.cta}</Button></Link>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// 报价卡片（橙）
// ──────────────────────────────────────────────────
type QuotePayload = {
  amountIsNegotiable?: boolean;
  amount?: number;
  scopeNote?: string;
  deliverables: string;
  daysIsNegotiable?: boolean;
  days?: number;
  revisions: number;
  note?: string;
};

function CardSenderHeader({ msg, isMine, kindLabel, accent }: {
  msg: any; isMine: boolean; kindLabel: string; accent: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-2 pb-2 border-b border-black/5">
      <UserAvatar src={msg.senderAvatar} size={28} />
      <div className="flex-1 min-w-0 leading-tight">
        <div className="text-[12px] font-medium truncate">
          {msg.senderNickname ?? "用户"}
          {msg.senderHandle && <span className="text-[10px] text-muted-foreground ml-1">@{msg.senderHandle}</span>}
        </div>
        <div className="text-[10px]" style={{ color: accent }}>
          {isMine ? `我发出的${kindLabel}` : `对方发来的${kindLabel}`}
        </div>
      </div>
    </div>
  );
}

function useCountdown(targetIso: string | null | undefined): string | null {
  const [remaining, setRemaining] = useState(() => {
    if (!targetIso) return null;
    return Math.max(0, new Date(targetIso).getTime() - Date.now());
  });
  useEffect(() => {
    if (!targetIso) return;
    const update = () => setRemaining(Math.max(0, new Date(targetIso).getTime() - Date.now()));
    update();
    const t = setInterval(update, 30_000);
    return () => clearInterval(t);
  }, [targetIso]);
  if (remaining === null) return null;
  if (remaining <= 0) return "已过期";
  const h = Math.floor(remaining / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  if (h >= 1) return `${h}小时${m}分后过期`;
  return `${m}分钟后过期`;
}

function QuoteCard({ msg, isMine, onView, onConfirm, onCancel, convId }: {
  msg: any; isMine: boolean; onView: () => void; onConfirm: () => void;
  onCancel?: () => void; convId?: number;
}) {
  const q: QuotePayload = msg.payload ?? msg.quoteData ?? {};
  const qc = useQueryClient();
  const { toast } = useToast();

  // V8.2-A1: 报价状态
  const quoteStatus: string = msg.quoteStatus ?? "pending";
  const isExpired = quoteStatus === "pending" && msg.quoteExpiresAt && new Date(msg.quoteExpiresAt).getTime() < Date.now();
  const effectiveStatus = isExpired ? "expired" : quoteStatus;
  const countdown = useCountdown(quoteStatus === "pending" ? msg.quoteExpiresAt : null);

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/conversations/${convId}/messages/${msg.id}/cancel-quote`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.error ?? "撤回失败"); }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "报价已撤回" });
      qc.invalidateQueries({ queryKey: [`/api/conversations/${convId}/messages`] });
      onCancel?.();
    },
    onError: (e: any) => toast({ title: e.message ?? "操作失败", variant: "destructive" }),
  });

  const statusBanner: { text: string; cls: string } | null = (() => {
    if (effectiveStatus === "cancelled") return { text: "已撤回", cls: "bg-gray-100 text-gray-500" };
    if (effectiveStatus === "expired")   return { text: "已过期", cls: "bg-gray-100 text-gray-500" };
    if (effectiveStatus === "confirmed") return { text: "已确认，生成待付款订单", cls: "bg-green-50 text-green-700" };
    return null;
  })();

  const isDead = effectiveStatus === "cancelled" || effectiveStatus === "expired";

  const statusLabel: Record<string, { text: string; cls: string }> = {
    pending:   { text: "待确认",   cls: "bg-amber-50 text-amber-700 border border-amber-200" },
    confirmed: { text: "已确认",   cls: "bg-blue-50 text-blue-700 border border-blue-200" },
    cancelled: { text: "已撤回",   cls: "bg-gray-100 text-gray-500 border border-gray-200" },
    expired:   { text: "已过期",   cls: "bg-gray-100 text-gray-500 border border-gray-200" },
  };
  const sl = statusLabel[effectiveStatus] ?? statusLabel.pending;

  const createdAt = msg.createdAt ? (() => {
    const d = new Date(msg.createdAt);
    return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,"0")}`;
  })() : null;

  return (
    <div className={`w-full max-w-sm rounded-2xl border overflow-hidden shadow-sm transition-all ${
      isDead ? "border-gray-200 opacity-75" : "border-orange-200"
    }`}>
      {/* 顶部标题栏 */}
      <div className={`px-4 py-2.5 flex items-center justify-between ${isDead ? "bg-gray-50" : "bg-orange-50"}`}>
        <div className="flex items-center gap-2">
          <Receipt className={`h-4 w-4 ${isDead ? "text-gray-400" : "text-[#FF7A00]"}`} />
          <span className={`text-[13px] font-bold ${isDead ? "text-gray-500" : "text-[#FF7A00]"}`}>服务报价单</span>
        </div>
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${sl.cls}`}>{sl.text}</span>
      </div>

      <div className={`px-4 py-3 ${isDead ? "bg-white" : "bg-white"}`}>
        <CardSenderHeader msg={msg} isMine={isMine} kindLabel="报价" accent={isDead ? "#9CA3AF" : "#FF7A00"} />

        {/* 价格大字 */}
        <div className="flex items-baseline gap-2 my-2">
          <span className={`text-3xl font-extrabold tabular-nums ${isDead ? "text-gray-400" : "text-[#FF7A00]"}`}>
            {q.amountIsNegotiable ? "面议" : `¥${(q.amount ?? 0).toLocaleString()}`}
          </span>
          {!q.amountIsNegotiable && (
            <span className="text-xs text-muted-foreground">服务总价</span>
          )}
        </div>

        {/* 有效期倒计时 */}
        {effectiveStatus === "pending" && countdown && (
          <div className="flex items-center gap-1 text-[11px] text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg mb-2 w-fit">
            <Clock className="h-3 w-3" />{countdown}
          </div>
        )}

        {/* 详情行 */}
        <div className="space-y-1.5 text-xs border-t border-gray-100 pt-2.5">
          {q.scopeNote && (
            <div className="flex gap-2"><span className="text-muted-foreground w-16 shrink-0">服务说明</span><span className="flex-1 break-words">{q.scopeNote}</span></div>
          )}
          {q.deliverables && (
            <div className="flex gap-2"><span className="text-muted-foreground w-16 shrink-0">交付内容</span><span className="flex-1 break-words">{q.deliverables}</span></div>
          )}
          <div className="flex gap-2">
            <span className="text-muted-foreground w-16 shrink-0">交付周期</span>
            <span>{q.daysIsNegotiable ? "可协商" : `${q.days ?? "-"} 天`}</span>
          </div>
          <div className="flex gap-2"><span className="text-muted-foreground w-16 shrink-0">修改次数</span><span>{q.revisions ?? 2} 次</span></div>
          {q.note && <div className="flex gap-2"><span className="text-muted-foreground w-16 shrink-0">补充说明</span><span className="flex-1 break-words text-muted-foreground">{q.note}</span></div>}
          {createdAt && <div className="flex gap-2"><span className="text-muted-foreground w-16 shrink-0">报价时间</span><span className="text-muted-foreground">{createdAt}</span></div>}
        </div>

        {/* 操作按钮 */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-gray-100">
          <Button size="sm" variant="outline" className="h-9 text-xs" onClick={onView}>查看详情</Button>
          {effectiveStatus === "pending" ? (
            isMine ? (
              <Button size="sm" className="h-9 text-xs border-red-200 text-red-600 hover:bg-red-50" variant="outline"
                onClick={() => cancelMutation.mutate()} disabled={cancelMutation.isPending || !convId}>
                {cancelMutation.isPending ? "撤回中…" : "撤回报价"}
              </Button>
            ) : (
              <Button size="sm" className="h-9 text-xs text-white border-none font-semibold" style={{ background: "#FF7A00" }} onClick={onConfirm}>
                确认此报价
              </Button>
            )
          ) : effectiveStatus === "confirmed" ? (
            <Button size="sm" className="h-9 text-xs text-white border-none" style={{ background: "#1677FF" }} onClick={onView}>查看订单</Button>
          ) : (
            <Button size="sm" className="h-9 text-xs" disabled variant="secondary">
              {effectiveStatus === "cancelled" ? "已撤回" : "已过期"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// 阶段方案卡片（蓝）
// ──────────────────────────────────────────────────
type StagePayload = {
  stages: { name: string; deliverables: string; period: string; amount?: number; criteria: string }[];
  totalNote?: string;
  remark?: string;
};

function StageCard({ msg, isMine, onView, onConfirm }: {
  msg: any; isMine: boolean; onView: () => void; onConfirm: () => void;
}) {
  const s: StagePayload = msg.payload ?? { stages: [] };
  const totalAmount = s.stages.reduce((a, x) => a + (x.amount ?? 0), 0);
  const totalPeriod = s.stages.map(x => x.period).filter(Boolean).join(" → ");
  const firstDeliverables = s.stages.slice(0, 2).map((x, i) => `${i + 1}. ${x.deliverables}`).filter(Boolean).join("；");
  return (
    <div className="w-full max-w-sm rounded-2xl border-2 border-[#1677FF]/40 bg-gradient-to-br from-blue-50 to-sky-50 p-4 shadow-sm">
      <CardSenderHeader msg={msg} isMine={isMine} kindLabel="阶段方案" accent="#1677FF" />
      <div className="flex items-center justify-between mb-2">
        <Badge className="text-[10px] px-1.5 py-0" style={{ background: "#1677FF", color: "#fff" }}>阶段方案</Badge>
        {!isMine && <Badge className="badge-warning text-[10px] px-1.5 py-0">待你确认</Badge>}
      </div>
      <div className="text-xs space-y-1 border-t border-[#BAD8FF] pt-2">
        <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">阶段数</span><span>共 {s.stages.length} 个阶段</span></div>
        {totalPeriod && <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">总周期</span><span className="flex-1 break-words">{totalPeriod}</span></div>}
        <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">阶段金额</span><span>{totalAmount > 0 ? `共 ¥${totalAmount.toLocaleString()}` : "未填"}</span></div>
        {firstDeliverables && <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">阶段交付</span><span className="flex-1 break-words text-muted-foreground line-clamp-2">{firstDeliverables}</span></div>}
        {s.totalNote && <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">说明</span><span className="flex-1 break-words text-muted-foreground">{s.totalNote}</span></div>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 mt-3 pt-3 border-t border-[#BAD8FF]">
        <Button size="sm" variant="outline" className="h-8 text-xs px-1" onClick={onView}>查看阶段方案</Button>
        {isMine ? (
          <Button size="sm" className="h-8 text-xs px-1" disabled variant="secondary">等待对方确认</Button>
        ) : (
          <Button size="sm" className="h-8 text-xs px-1 text-white border-none" style={{ background: "#1677FF" }} onClick={onConfirm}>确认阶段方案</Button>
        )}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// 远程协助卡片（灰+黄警示）
// ──────────────────────────────────────────────────
type RemotePayload = {
  method: "voice" | "video" | "remote";
  duration: number; // 分钟
  note?: string;
  caution?: string;
};
const REMOTE_LABEL = { voice: "语音沟通", video: "视频沟通", remote: "远程操作" } as const;

function RemoteCard({ msg, isMine, onAck, onContinue }: {
  msg: any; isMine: boolean; onAck: () => void; onContinue: () => void;
}) {
  const r: RemotePayload = msg.payload ?? { method: "voice", duration: 30 };
  return (
    <div className="w-full max-w-sm rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <Headphones className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold text-amber-800">{isMine ? "你发起了远程协助邀约" : "对方发起了远程协助邀约"}</span>
      </div>
      <div className="text-xs space-y-1 border-t border-amber-200 pt-2">
        <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">协助方式</span><span>{REMOTE_LABEL[r.method] ?? r.method}</span></div>
        <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">预计时长</span><span>{r.duration} 分钟</span></div>
        {r.note && <div className="flex gap-2"><span className="text-muted-foreground w-14 shrink-0">说明</span><span className="flex-1 break-words">{r.note}</span></div>}
      </div>
      <div className="mt-2 text-[11px] text-amber-800 bg-amber-100/60 rounded p-2 leading-snug">
        ⚠️ 当前平台暂未接入实时语音 / 视频 / 远程控制能力，请双方在站内沟通并保留记录。
      </div>
      <div className="grid grid-cols-2 gap-1.5 mt-3">
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onAck} disabled={isMine}>我知道了</Button>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onContinue}>继续沟通</Button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// 媒体卡片
// ──────────────────────────────────────────────────
function MediaMessage({ media, isMine }: { media: any[]; isMine: boolean }) {
  if (!media || media.length === 0) return null;
  return (
    <div className={`grid gap-1.5 ${media.length === 1 ? "grid-cols-1" : "grid-cols-2"} max-w-[260px]`}>
      {media.map((m: any) => m.kind === "image" ? (
        <a key={m.id} href={m.mediaUrl} target="_blank" rel="noreferrer" className="block">
          <img src={m.mediaUrl} alt={m.name} className="w-full rounded-lg border object-cover max-h-48" loading="lazy" />
        </a>
      ) : m.kind === "video" ? (
        <video key={m.id} src={m.mediaUrl} controls preload="metadata" className="w-full rounded-lg border max-h-48" />
      ) : (
        <a key={m.id} href={m.mediaUrl} target="_blank" rel="noreferrer" className={`block rounded-lg border p-2 text-xs ${isMine ? "bg-blue-50/50" : "bg-white"}`}>
          <div className="flex items-center gap-1.5"><FileIcon className="h-4 w-4 shrink-0" /><span className="truncate">{m.name}</span></div>
          {m.size > 0 && <div className="text-[10px] text-muted-foreground mt-0.5">{(m.size / 1024).toFixed(1)} KB</div>}
        </a>
      ))}
    </div>
  );
}

// ──────────────────────────────────────────────────
// + 功能面板
// ──────────────────────────────────────────────────
const PLUS_ITEMS = [
  { id: "image",  label: "发图片",       icon: ImageIcon, color: "text-blue-600" },
  { id: "video",  label: "发视频",       icon: Video,     color: "text-blue-600" },
  { id: "file",   label: "发文件",       icon: FileIcon,  color: "text-blue-600" },
  { id: "quote",  label: "发报价",       icon: Receipt,   color: "text-[#FF7A00]" },
  { id: "stage",  label: "发阶段方案",   icon: Layers,    color: "text-[#1677FF]" },
  { id: "remote", label: "远程协助邀约", icon: Headphones,color: "text-amber-600" },
  { id: "report", label: "举报 / 仲裁",  icon: Flag,      color: "text-[#FF4D4F]" },
] as const;

function PlusPanel({ onClose, onPick }: { onClose: () => void; onPick: (id: string) => void }) {
  return (
    <div className="fixed inset-0 z-[80] bg-black/40 flex items-end" onClick={onClose}>
      <div className="bg-white w-full rounded-t-2xl p-4 pb-safe-bottom" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-sm">更多操作</div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {PLUS_ITEMS.map(it => (
            <button key={it.id} onClick={() => { onPick(it.id); onClose(); }}
              className="flex flex-col items-center gap-1 p-3 rounded-xl border hover:border-[#1677FF] hover:bg-blue-50/30 transition-all">
              <it.icon className={`h-5 w-5 ${it.color}`} />
              <span className="text-[11px]">{it.label}</span>
            </button>
          ))}
        </div>
        <div className="text-[11px] text-muted-foreground mt-3 text-center">
          所有方案、报价均通过平台留痕 · 出现纠纷可申请仲裁
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// QuoteComposer
// ──────────────────────────────────────────────────
function QuoteComposer({ onClose, onSend, sending }: {
  onClose: () => void; onSend: (q: QuotePayload) => void; sending: boolean;
}) {
  const [amountIsNegotiable, setAmtNeg] = useState(false);
  const [amount, setAmount] = useState("");
  const [scopeNote, setScope] = useState("");
  const [deliverables, setDeliv] = useState("");
  const [daysIsNegotiable, setDayNeg] = useState(false);
  const [days, setDays] = useState("");
  const [revisions, setRev] = useState("2");
  const [note, setNote] = useState("");

  const ok = (amountIsNegotiable || (amount && parseInt(amount) > 0)) && deliverables.trim() && (daysIsNegotiable || (days && parseInt(days) > 0));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>发报价</DialogTitle><DialogDescription>报价金额可选「面议」；周期可选「可协商」</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">报价金额</label>
            <div className="flex gap-2">
              <input type="number" inputMode="numeric" disabled={amountIsNegotiable}
                value={amount} onChange={e => setAmount(e.target.value)} placeholder="例 800"
                className="flex-1 px-3 py-2 border rounded-lg text-sm disabled:bg-muted" />
              <label className="flex items-center gap-1 text-xs cursor-pointer">
                <input type="checkbox" checked={amountIsNegotiable} onChange={e => setAmtNeg(e.target.checked)} />
                面议
              </label>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">报价说明（选填）</label>
            <input value={scopeNote} onChange={e => setScope(e.target.value.slice(0, 100))}
              placeholder="例：含 1 版背景音乐，超出修改加 50/次" className="w-full px-3 py-2 border rounded-lg text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">交付内容 *</label>
            <textarea value={deliverables} onChange={e => setDeliv(e.target.value.slice(0, 200))} rows={3}
              placeholder="例：1 条 60 秒成品视频 + 完整剪辑工程文件 + 1 版背景音乐"
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">接单后几天内完成</label>
            <div className="flex gap-2">
              <input type="number" inputMode="numeric" disabled={daysIsNegotiable}
                value={days} onChange={e => setDays(e.target.value)} placeholder="例 5"
                className="flex-1 px-3 py-2 border rounded-lg text-sm disabled:bg-muted" />
              <label className="flex items-center gap-1 text-xs cursor-pointer">
                <input type="checkbox" checked={daysIsNegotiable} onChange={e => setDayNeg(e.target.checked)} />
                可协商
              </label>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">免费修改次数</label>
              <input type="number" inputMode="numeric" value={revisions} onChange={e => setRev(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">备注（选填）</label>
              <input value={note} onChange={e => setNote(e.target.value.slice(0, 60))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button className="text-white border-none" style={{ background: "#FF7A00" }}
            disabled={!ok || sending}
            onClick={() => onSend({
              amountIsNegotiable, amount: amountIsNegotiable ? undefined : parseInt(amount),
              scopeNote: scopeNote || undefined, deliverables,
              daysIsNegotiable, days: daysIsNegotiable ? undefined : parseInt(days),
              revisions: parseInt(revisions || "2"), note: note || undefined,
            })}>
            {sending ? "发送中…" : "发送报价"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ──────────────────────────────────────────────────
// StageComposer
// ──────────────────────────────────────────────────
function StageComposer({ onClose, onSend, sending }: {
  onClose: () => void; onSend: (s: StagePayload) => void; sending: boolean;
}) {
  const [stages, setStages] = useState<StagePayload["stages"]>([
    { name: "第 1 阶段：方案确认", deliverables: "", period: "1 天", amount: undefined, criteria: "" },
    { name: "第 2 阶段：交付", deliverables: "", period: "3 天", amount: undefined, criteria: "" },
  ]);
  const [totalNote, setTotalNote] = useState("");
  const [remark, setRemark] = useState("");

  const update = (i: number, k: keyof StagePayload["stages"][0], v: any) => {
    setStages(p => p.map((s, idx) => idx === i ? { ...s, [k]: v } : s));
  };
  const addStage = () => setStages(p => [...p, { name: `第 ${p.length + 1} 阶段`, deliverables: "", period: "", amount: undefined, criteria: "" }]);
  const removeStage = (i: number) => stages.length > 1 && setStages(p => p.filter((_, idx) => idx !== i));

  const ok = stages.every(s => s.name.trim() && s.deliverables.trim() && s.period.trim() && s.criteria.trim()) && stages.length >= 1;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[88dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>发阶段方案</DialogTitle><DialogDescription>按阶段拆分交付，每阶段独立验收。阶段金额可选填。</DialogDescription></DialogHeader>
        <div className="space-y-3">
          {stages.map((s, i) => (
            <div key={i} className="rounded-lg border border-[#BAD8FF] bg-blue-50/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <input value={s.name} onChange={e => update(i, "name", e.target.value)} placeholder="阶段名称" className="flex-1 font-medium text-sm bg-transparent border-none focus:outline-none" />
                {stages.length > 1 && <button onClick={() => removeStage(i)} className="text-xs text-muted-foreground hover:text-destructive">删除</button>}
              </div>
              <textarea rows={2} value={s.deliverables} onChange={e => update(i, "deliverables", e.target.value.slice(0, 200))}
                placeholder="阶段交付物 *" className="w-full px-2 py-1.5 border rounded text-xs resize-none" />
              <div className="grid grid-cols-2 gap-2">
                <input value={s.period} onChange={e => update(i, "period", e.target.value)} placeholder="周期 例：3 天 *" className="px-2 py-1.5 border rounded text-xs" />
                <input type="number" value={s.amount ?? ""} onChange={e => update(i, "amount", e.target.value ? parseInt(e.target.value) : undefined)} placeholder="金额（选填）" className="px-2 py-1.5 border rounded text-xs" />
              </div>
              <input value={s.criteria} onChange={e => update(i, "criteria", e.target.value.slice(0, 100))} placeholder="验收标准 *" className="w-full px-2 py-1.5 border rounded text-xs" />
            </div>
          ))}
          <button onClick={addStage} className="w-full py-2 border-2 border-dashed border-[#BAD8FF] rounded-lg text-xs text-[#1677FF] hover:bg-blue-50/50">+ 增加一个阶段</button>
          <textarea rows={2} value={totalNote} onChange={e => setTotalNote(e.target.value.slice(0, 200))} placeholder="总说明（选填）" className="w-full px-3 py-2 border rounded-lg text-sm resize-none" />
          <input value={remark} onChange={e => setRemark(e.target.value.slice(0, 60))} placeholder="备注（选填）" className="w-full px-3 py-2 border rounded-lg text-sm" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button className="text-white border-none" style={{ background: "#1677FF" }}
            disabled={!ok || sending}
            onClick={() => onSend({ stages, totalNote: totalNote || undefined, remark: remark || undefined })}>
            {sending ? "发送中…" : "发送阶段方案"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ──────────────────────────────────────────────────
// RemoteComposer
// ──────────────────────────────────────────────────
function RemoteComposer({ onClose, onSend, sending }: {
  onClose: () => void; onSend: (r: RemotePayload) => void; sending: boolean;
}) {
  const [method, setMethod] = useState<"voice" | "video" | "remote">("voice");
  const [duration, setDuration] = useState(30);
  const [customDur, setCustomDur] = useState("");
  const [note, setNote] = useState("");
  const finalDur = customDur ? parseInt(customDur) : duration;
  const ok = finalDur > 0 && finalDur <= 240;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>发起远程协助邀约</DialogTitle>
          <DialogDescription>仅生成邀约卡片，平台暂未接入实时通话/远程控制能力</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">协助方式</label>
            <div className="grid grid-cols-3 gap-2">
              {(["voice", "video", "remote"] as const).map(k => (
                <label key={k} className={`px-2 py-2 border rounded-lg text-xs text-center cursor-pointer ${method === k ? "bg-amber-50 border-amber-400 text-amber-700 font-bold" : ""}`}>
                  <input type="radio" name="method" className="hidden" checked={method === k} onChange={() => setMethod(k)} />
                  {REMOTE_LABEL[k]}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">预计时长</label>
            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 60].map(d => (
                <label key={d} className={`px-2 py-2 border rounded-lg text-xs text-center cursor-pointer ${duration === d && !customDur ? "bg-amber-50 border-amber-400 font-bold" : ""}`}>
                  <input type="radio" name="dur" className="hidden" checked={duration === d && !customDur} onChange={() => { setDuration(d); setCustomDur(""); }} />
                  {d} 分
                </label>
              ))}
              <input type="number" placeholder="自定义" value={customDur} onChange={e => setCustomDur(e.target.value)} className="px-2 py-2 border rounded-lg text-xs text-center" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">协助说明</label>
            <textarea rows={3} value={note} onChange={e => setNote(e.target.value.slice(0, 200))}
              placeholder="例：希望屏幕共享检查 ComfyUI 节点报错"
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none" />
          </div>
          <div className="text-[11px] bg-amber-50 border border-amber-200 rounded p-2 text-amber-800 leading-snug">
            ⚠️ 平台不会调用第三方通话或远控用户设备，仅作邀约留痕。请双方在站内继续沟通。
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button className="text-white border-none" style={{ background: "#FF7A00" }}
            disabled={!ok || sending}
            onClick={() => onSend({ method, duration: finalDur, note: note || undefined })}>
            {sending ? "发送中…" : "发起邀约"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ──────────────────────────────────────────────────
// MediaComposer
// ──────────────────────────────────────────────────
function MediaComposer({ onClose, onSend, sending }: {
  onClose: () => void; onSend: (mediaIds: number[], note: string) => void; sending: boolean;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>发送图片 / 视频 / 文件</DialogTitle><DialogDescription>已接对象存储，刷新仍可显示。图片 ≤10MB / 视频 ≤100MB</DialogDescription></DialogHeader>
        <MediaUpload value={items} onChange={setItems} maxItems={6} sourcePage="message" hint="可一次上传多个，共同发送" />
        <div className="mt-3">
          <input value={note} onChange={e => setNote(e.target.value.slice(0, 100))} placeholder="附言（选填）"
            className="w-full px-3 py-2 border rounded-lg text-sm" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button className="text-white border-none" style={{ background: "#1677FF" }}
            disabled={items.length === 0 || sending}
            onClick={() => onSend(items.map(i => i.id), note)}>
            {sending ? "发送中…" : `发送 ${items.length} 项`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ──────────────────────────────────────────────────
// 倒计时格式化
// ──────────────────────────────────────────────────
function formatCountdown(ms: number): string {
  if (ms <= 0) return "已超时";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (h > 0) return `${h}小时${m}分`;
  if (m > 0) return `${m}分${s}秒`;
  return `${s}秒`;
}

// ──────────────────────────────────────────────────
// 实时订单卡片（含状态 + 倒计时）
// ──────────────────────────────────────────────────
function LiveOrderCard({ msg, currentUserId }: { msg: any; currentUserId: number }) {
  const p = (msg.payload ?? {}) as Record<string, any>;
  const orderId = p.paymentOrderId as number;
  const amountYuan = p.amountCents ? (Number(p.amountCents) / 100).toFixed(2) : null;
  const msgCreatedAt = new Date(msg.createdAt).getTime();
  const deadline24h = msgCreatedAt + 24 * 60 * 60 * 1000;

  const [now, setNow] = useState(Date.now());

  const { data: order } = useQuery<any>({
    queryKey: [`/api/payment-orders/${orderId}`],
    queryFn: async () => {
      const r = await fetch(`/api/payment-orders/${orderId}`, { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    refetchInterval: 15000,
  });

  // V8.1-D2: 若关联订单意向，查询保证金状态
  const orderIntentId = order?.orderIntentId ?? null;
  const { data: intent } = useQuery<any>({
    queryKey: [`/api/order-intents/${orderIntentId}`],
    queryFn: async () => {
      const r = await fetch(`/api/order-intents/${orderIntentId}`, { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: !!orderIntentId,
    staleTime: 60000,
  });

  const paymentStatus = order?.paymentStatus ?? "unpaid";
  const escrowStatus = order?.escrowStatus ?? "not_started";
  const isBuyer = order ? order.buyerId === currentUserId : false;

  useEffect(() => {
    const needsTimer = paymentStatus === "unpaid" ||
      (paymentStatus === "paid" && ["not_started", "working", "delivered"].includes(escrowStatus));
    if (!needsTimer) return;
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [paymentStatus, escrowStatus]);

  const remaining24h = deadline24h - now;
  const isTimeExpired = remaining24h <= 0;
  const isCancelled = paymentStatus === "cancelled" || paymentStatus === "refunded" || (paymentStatus === "unpaid" && isTimeExpired);

  const statusInfo = (() => {
    if (paymentStatus === "cancelled") return { label: "已取消", header: "bg-gray-400" };
    if (paymentStatus === "refunded") return { label: "已退款", header: "bg-gray-400" };
    if (paymentStatus === "unpaid" && isTimeExpired) return { label: "已超时取消", header: "bg-gray-400" };
    if (paymentStatus === "paid") {
      if (escrowStatus === "not_started") return { label: "待开始制作", header: "bg-[#1677FF]" };
      if (escrowStatus === "working") return { label: "制作中", header: "bg-[#1677FF]" };
      if (escrowStatus === "delivered") return { label: "待买家确认", header: "bg-[#FF7A00]" };
      if (escrowStatus === "released") return { label: "已完成", header: "bg-[#52C41A]" };
      if (escrowStatus === "disputed") return { label: "处理中", header: "bg-[#FF4D4F]" };
    }
    return { label: "待付款", header: "bg-[#FF7A00]" };
  })();

  return (
    <div className="w-full max-w-[88%] border border-[#1677FF]/25 rounded-2xl bg-white shadow-sm overflow-hidden">
      <div className={`${statusInfo.header} px-4 py-2 flex items-center justify-between`}>
        <span className="text-white text-xs font-semibold">{statusInfo.label} · 订单</span>
        <span className="text-white/70 text-[10px]">#{orderId}</span>
      </div>
      <div className="px-4 py-3 space-y-1.5">
        {p.title && <div className="font-medium text-sm text-foreground leading-snug">{p.title}</div>}
        {p.providerNickname && <div className="text-xs text-muted-foreground">服务方：{p.providerNickname}</div>}
        {p.deliverables && <div className="text-xs text-muted-foreground line-clamp-2">交付：{p.deliverables}</div>}
        {p.period && <div className="text-xs text-muted-foreground">周期：{p.period}</div>}
        {p.revisionCount != null && <div className="text-xs text-muted-foreground">修改次数：{p.revisionCount}次</div>}
        {paymentStatus === "unpaid" && !isTimeExpired && (
          <div className="flex items-center gap-1 text-xs text-[#FF7A00] font-medium mt-1">
            <Clock className="h-3 w-3 flex-shrink-0" />
            剩余付款时间：{formatCountdown(remaining24h)}
          </div>
        )}
        {paymentStatus === "paid" && (escrowStatus === "not_started" || escrowStatus === "working") && order?.deliveryDeadlineAt && (() => {
          const ddl = new Date(order.deliveryDeadlineAt).getTime();
          const diffMs = ddl - now;
          const isOd = diffMs <= 0;
          const d = Math.floor(Math.abs(diffMs) / (1000 * 3600 * 24));
          const h = Math.floor((Math.abs(diffMs) % (1000 * 3600 * 24)) / (1000 * 3600));
          return (
            <div className={`flex items-center gap-1 text-xs font-medium mt-1 ${isOd ? "text-[#FF4D4F]" : "text-[#1677FF]"}`}>
              <Clock className="h-3 w-3 flex-shrink-0" />
              {isOd ? `交付已超期 ${d > 0 ? d + "天" : h + "小时"}` : `距交付截止 ${d > 0 ? d + "天" + h + "小时" : h + "小时"}`}
            </div>
          );
        })()}
        {paymentStatus === "paid" && escrowStatus === "delivered" && order?.confirmDeadlineAt && (() => {
          const cdl = new Date(order.confirmDeadlineAt).getTime();
          const diffMs = cdl - now;
          const isOd = diffMs <= 0;
          const d = Math.floor(Math.abs(diffMs) / (1000 * 3600 * 24));
          const h = Math.floor((Math.abs(diffMs) % (1000 * 3600 * 24)) / (1000 * 3600));
          return (
            <div className="flex items-center gap-1 text-xs font-medium mt-1 text-[#FF7A00]">
              <Clock className="h-3 w-3 flex-shrink-0" />
              {isOd ? "确认期已过，系统即将自动完成" : `${d > 0 ? d + "天" + h + "小时" : h + "小时"}后自动确认`}
            </div>
          );
        })()}
        {paymentStatus === "paid" && escrowStatus === "disputed" && (
          <div className="flex items-center gap-1 text-xs text-[#FF4D4F] font-medium mt-1">
            <AlertTriangle className="h-3 w-3 flex-shrink-0" />
            订单问题处理中，请等待平台介入
          </div>
        )}
        {isCancelled && paymentStatus !== "refunded" && (
          <div className="text-xs text-muted-foreground mt-1">此订单已取消，如需继续请在私聊中重新协商。</div>
        )}
        {/* V8.1-D2: 服务方履约保证金状态行 */}
        {intent && intent.providerDepositStatus && intent.providerDepositStatus !== "none" && (() => {
          const depStatus = intent.providerDepositStatus as string;
          const depDeadline = intent.providerDepositDeadlineAt ? new Date(intent.providerDepositDeadlineAt).getTime() : null;
          const isProvider = !isBuyer;
          if (depStatus === "not_paid") {
            const diffMs = depDeadline ? depDeadline - now : null;
            const overdue = diffMs !== null && diffMs <= 0;
            const hrs = diffMs !== null && !overdue ? Math.floor(diffMs / 3600000) : null;
            const mins = diffMs !== null && !overdue ? Math.floor((diffMs % 3600000) / 60000) : null;
            return (
              <div className={`flex items-center gap-1 text-xs font-medium mt-1 ${overdue ? "text-[#FF4D4F]" : "text-[#FF7A00]"}`}>
                <span>🛡️</span>
                {isProvider
                  ? overdue
                    ? "履约保证金已超期，请联系平台"
                    : `履约保证金待缴${hrs !== null ? `（${hrs}h${mins}m 内）` : ""}`
                  : overdue
                    ? "服务方保证金已超期"
                    : `服务方保证金待缴${hrs !== null ? `（${hrs}h${mins}m）` : ""}`
                }
              </div>
            );
          }
          if (depStatus === "pending" || depStatus === "held") {
            return (
              <div className="flex items-center gap-1 text-xs font-medium mt-1 text-[#52C41A]">
                <span>🛡️</span>
                履约保证金已缴纳
              </div>
            );
          }
          return null;
        })()}
      </div>
      {/* 下一步行动提示 */}
      {(() => {
        const na = getOrderNextAction({
          role: isBuyer ? "buyer" : "provider",
          paymentStatus: paymentStatus,
          escrowStatus: escrowStatus,
          orderId: orderId,
          deliveryDeadlineAt: order?.deliveryDeadlineAt,
          confirmDeadlineAt: order?.confirmDeadlineAt,
        });
        if (!na || isCancelled || paymentStatus === "cancelled" || escrowStatus === "released") return null;
        const toneColor: Record<string, string> = {
          warning: "text-[#FF7A00]",
          danger: "text-[#FF4D4F]",
          success: "text-[#52C41A]",
          info: "text-[#1677FF]",
        };
        return (
          <div className="px-4 pt-1 pb-2">
            <div className={`text-[11px] font-medium ${toneColor[na.tone] ?? toneColor.info} flex items-start gap-1`}>
              <ChevronRight className="h-3 w-3 shrink-0 mt-0.5" />
              <span>{na.title}</span>
            </div>
          </div>
        );
      })()}

      <div className="px-4 pb-3 flex items-center justify-between border-t pt-2.5">
        {amountYuan
          ? <span className={`font-bold text-base ${isCancelled ? "text-muted-foreground line-through" : "text-[#FF7A00]"}`}>¥{amountYuan}</span>
          : <span className="text-xs text-muted-foreground">待付款</span>
        }
        <div className="flex items-center gap-2">
          {paymentStatus === "unpaid" && !isTimeExpired && isBuyer && (
            <Link href={`/orders/${orderId}/pay`}>
              <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white border-none h-7 text-xs px-4">去付款</Button>
            </Link>
          )}
          {paymentStatus === "paid" && escrowStatus !== "released" && (
            <Link href={`/orders/${orderId}`}>
              <Button size="sm" variant="outline" className="h-7 text-xs px-3 border-[#1677FF]/30 text-[#1677FF]">查看订单</Button>
            </Link>
          )}
          {paymentStatus === "paid" && escrowStatus === "released" && (
            <span className="text-xs text-[#52C41A] font-medium">✓ 已完成</span>
          )}
          {isCancelled && (
            <span className="text-xs text-muted-foreground">已取消</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────
// Main page
// ──────────────────────────────────────────────────
export default function MessageDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [, setLocation] = useLocation();
  const [text, setText] = useState("");
  const [riskHint, setRiskHint] = useState<string | null>(null);
  const [showPlus, setShowPlus] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
  const [showStage, setShowStage] = useState(false);
  const [showRemote, setShowRemote] = useState(false);
  const [showMedia, setShowMedia] = useState<"image" | "video" | "file" | null>(null);
  const [viewMsg, setViewMsg] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<any | null>(null);
  const [mediumRisk, setMediumRisk] = useState<{ text: string; matched: string[] } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const qc = useQueryClient();
  const { user } = useAuth();
  const gate = useLoginGate();
  const { toast } = useToast();
  const CURRENT_USER_ID = user?.id ?? -1;

  const { data: convs = [] } = useQuery<any[]>({
    queryKey: ["/api/conversations"],
    queryFn: async () => { const r = await fetch("/api/conversations"); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; },
  });
  const conv = Array.isArray(convs) ? convs.find((c: any) => String(c.id) === String(id)) : undefined;

  const { data: messages = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/conversations/${id}/messages`],
    queryFn: async () => { const r = await fetch(`/api/conversations/${id}/messages`); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; },
    enabled: !!id, refetchInterval: 5000,
  });

  // 打开会话即清零未读
  useEffect(() => {
    if (!id || !user) return;
    fetch(`/api/conversations/${id}/read`, { method: "POST", credentials: "include" })
      .then(() => {
        qc.invalidateQueries({ queryKey: ["/api/conversations"] });
        qc.invalidateQueries({ queryKey: ["/api/conversations/unread-count"] });
      })
      .catch(() => {});
  }, [id, user, qc, messages.length]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMutation = useMutation({
    mutationFn: async (payload: { content?: string; type?: string; mediaIds?: number[]; payload?: any }) => {
      const r = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "发送失败");
      return data;
    },
    onSuccess: () => {
      setText(""); setRiskHint(null);
      qc.invalidateQueries({ queryKey: [`/api/conversations/${id}/messages`] });
      qc.invalidateQueries({ queryKey: ["/api/conversations"] });
    },
    onError: (e: any) => toast({ title: "发送失败", description: e.message, variant: "destructive" }),
  });

  const confirmMutation = useMutation({
    mutationFn: async (msgId: number) => {
      const r = await fetch(`/api/conversations/${id}/confirm/${msgId}`, { method: "POST", credentials: "include" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "确认失败");
      return d as { ok: boolean; orderId: number | null; reused: boolean; message: string };
    },
    onSuccess: (d) => {
      toast({
        title: d.reused ? "该方案已确认过" : "已确认",
        description: d.orderId
          ? `${d.message}，即将跳转至支付页。`
          : d.message,
      });
      setConfirmTarget(null);
      qc.invalidateQueries({ queryKey: [`/api/conversations/${id}/messages`] });
      qc.invalidateQueries({ queryKey: ["/api/conversations"] });
      if (d.orderId) {
        setTimeout(() => setLocation(`/orders/${d.orderId}/pay`), 600);
      }
    },
    onError: (e: any) => toast({ title: "确认失败", description: e.message, variant: "destructive" }),
  });

  const handleSendText = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!gate(`/messages/${id}`)) return;
    try {
      const r = await fetch("/api/messages/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: trimmed }) });
      const risk = await r.json();
      if (risk.riskLevel === "high") {
        toast({ title: "消息无法发送", description: `命中违禁词：${risk.matched.join("、")}。请勿在私信中索要外部联系方式。`, variant: "destructive" });
        setRiskHint(`高风险：${risk.matched.join("、")} · 已被风控拦截`);
        return;
      }
      if (risk.riskLevel === "medium") { setMediumRisk({ text: trimmed, matched: risk.matched ?? [] }); return; }
    } catch {}
    sendMutation.mutate({ content: trimmed, type: "text" });
  };

  const focusInput = () => {
    inputRef.current?.focus();
    toast({ title: "请在下方继续沟通" });
  };

  const handlePlusPick = (key: string) => {
    if (key === "image" || key === "video" || key === "file") setShowMedia(key as any);
    else if (key === "quote") setShowQuote(true);
    else if (key === "stage") setShowStage(true);
    else if (key === "remote") setShowRemote(true);
    else if (key === "report") setReportOpen(true);
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-[#F7F8FA]">
      <MobileHeader title={conv?.otherUserNickname || "私信"} subtitle={conv?.source?.title ? `关于：${conv.source.title}` : "平台内沟通"}
        right={<button onClick={() => setReportOpen(true)} className="p-2 rounded-full hover:bg-muted text-muted-foreground" aria-label="举报"><MoreHorizontal className="h-5 w-5" /></button>} />

      <div className="hidden md:flex items-center gap-3 px-4 py-3 border-b bg-background">
        <Link href="/messages"><button className="text-muted-foreground hover:text-foreground text-sm">← 返回</button></Link>
        {conv && (
          <>
            <UserAvatar src={conv.otherUserAvatar} size={36} />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm flex items-center gap-1.5">
                {conv.otherUserNickname}
                {conv.conversationStatus === "仲裁中" && <Badge className="badge-danger text-[10px] h-4 px-1">仲裁中</Badge>}
                {conv.conversationStatus === "已确认意向" && <Badge className="badge-success text-[10px] h-4 px-1">已确认意向</Badge>}
                {conv.isEscrowed && <Badge className="badge-success text-[10px] h-4 px-1">已托管</Badge>}
              </div>
              {conv.source?.title && <div className="text-xs text-primary truncate">{conv.source.title}</div>}
            </div>
          </>
        )}
      </div>

      <SourceCard source={conv?.source} />

      {conv?.isEscrowed && (
        <div className="px-4 py-2 bg-green-50 border-b border-green-100 flex items-center gap-2 text-xs text-green-700">
          <Shield className="h-3.5 w-3.5 shrink-0" />已付款 · ¥{conv.quoteAmount?.toLocaleString()} · 交付完成后结算给创作者
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`flex gap-2 ${i % 2 === 0 ? "" : "flex-row-reverse"}`}>
              <Skeleton className="w-8 h-8 rounded-full shrink-0" />
              <Skeleton className={`h-10 rounded-2xl ${i % 2 === 0 ? "w-48" : "w-36"}`} />
            </div>
          ))
        ) : messages.length === 0 ? (
          <div className="text-center py-10 text-xs text-muted-foreground">还没有消息，先打个招呼吧</div>
        ) : messages.map((msg: any) => {
          const isMine = msg.senderId === CURRENT_USER_ID;
          if (msg.type === "system") {
            const p = (msg.payload ?? {}) as Record<string, any>;
            const orderId = p.paymentOrderId as number | null | undefined;
            if (orderId) {
              return (
                <div key={msg.id} className="flex justify-center px-2 my-1">
                  <LiveOrderCard msg={msg} currentUserId={CURRENT_USER_ID} />
                </div>
              );
            }
            return (
              <div key={msg.id} className="flex justify-center">
                <div className="bg-muted px-3 py-1.5 rounded-2xl text-[11px] text-muted-foreground max-w-[85%] text-center leading-snug">
                  {msg.content}
                </div>
              </div>
            );
          }
          if (msg.type === "quote") return (
            <div key={msg.id} className="flex justify-center px-2">
              <QuoteCard msg={msg} isMine={isMine}
                convId={conv?.id}
                onView={() => setViewMsg(msg)}
                onConfirm={() => setConfirmTarget(msg)}
                onCancel={() => qc.invalidateQueries({ queryKey: [`/api/conversations/${conv?.id}/messages`] })} />
            </div>
          );
          if (msg.type === "stage_plan") return (
            <div key={msg.id} className="flex justify-center px-2">
              <StageCard msg={msg} isMine={isMine}
                onView={() => setViewMsg(msg)}
                onConfirm={() => setConfirmTarget(msg)} />
            </div>
          );
          if (msg.type === "remote_assist") return (
            <div key={msg.id} className="flex justify-center px-2">
              <RemoteCard msg={msg} isMine={isMine}
                onAck={() => toast({ title: "已收到邀约", description: "请在下方继续沟通约定时间" })}
                onContinue={focusInput} />
            </div>
          );
          if (msg.type === "media") return (
            <div key={msg.id} className={`flex gap-2 ${isMine ? "flex-row-reverse" : ""}`}>
              <div className="self-end shrink-0"><UserAvatar src={msg.senderAvatar} size={30} /></div>
              <div className="space-y-1 max-w-[72%]">
                <MediaMessage media={msg.media ?? []} isMine={isMine} />
                {msg.content && msg.content !== "[媒体]" && (
                  <div className={`px-3 py-1.5 rounded-2xl text-xs ${isMine ? "bg-[#1677FF] text-white" : "bg-white border"}`}>{msg.content}</div>
                )}
              </div>
            </div>
          );
          return (
            <div key={msg.id} className={`flex gap-2 ${isMine ? "flex-row-reverse" : ""}`}>
              <div className="self-end shrink-0"><UserAvatar src={msg.senderAvatar} size={30} /></div>
              <div className={`max-w-[72%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                isMine ? "bg-[#1677FF] text-white rounded-br-md" : "bg-white border rounded-bl-md"
              }`}>{msg.content}</div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="px-3 py-2 bg-gray-50 border-t border-gray-200 flex items-start gap-1.5 text-[11px] text-gray-500">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
        <span className="leading-snug">请勿私下交易，脱离平台交易将无法获得资金保障、仲裁和售后支持。</span>
      </div>
      {riskHint && (
        <div className="px-3 py-1.5 bg-red-50 border-t border-red-100 text-[11px] text-[#FF4D4F]">{riskHint}</div>
      )}

      <div className="border-t bg-white px-3 py-2.5 flex gap-2 items-end" style={{ paddingBottom: `calc(env(safe-area-inset-bottom) + 0.625rem)`, marginBottom: "56px" }}>
        <button
          onClick={() => setShowPlus(true)}
          className="shrink-0 h-9 w-9 rounded-full border border-[#1677FF]/30 text-[#1677FF] flex items-center justify-center hover:bg-blue-50"
          aria-label="更多操作">
          <Plus className="h-5 w-5" />
        </button>
        <textarea
          ref={inputRef}
          placeholder={conv?.conversationStatus === "仲裁中" ? "本会话仲裁中，请等待平台介入" : "输入消息…"}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendText(); } }}
          rows={1}
          disabled={conv?.conversationStatus === "仲裁中"}
          className="flex-1 resize-none border rounded-2xl px-3 py-2 text-sm leading-snug max-h-24 focus:outline-none focus:ring-2 focus:ring-[#1677FF]/30 disabled:bg-muted/40"
          style={{ minHeight: "38px" }}
        />
        <Button size="icon" className="rounded-full text-white shrink-0 h-9 w-9 border-none" style={{ background: "#1677FF" }}
          onClick={handleSendText} disabled={!text.trim() || sendMutation.isPending}>
          <Send className="h-4 w-4" />
        </Button>
      </div>

      <style>{`@media (min-width: 768px) { div[class*="md\\:hidden"] + * + .border-t.bg-white { margin-bottom: 0 !important; } }`}</style>

      {showPlus && <PlusPanel onClose={() => setShowPlus(false)} onPick={handlePlusPick} />}
      {showQuote && <QuoteComposer sending={sendMutation.isPending} onClose={() => setShowQuote(false)}
        onSend={(q) => { sendMutation.mutate({ type: "quote", payload: q }); setShowQuote(false); }} />}
      {showStage && <StageComposer sending={sendMutation.isPending} onClose={() => setShowStage(false)}
        onSend={(s) => { sendMutation.mutate({ type: "stage_plan", payload: s }); setShowStage(false); }} />}
      {showRemote && <RemoteComposer sending={sendMutation.isPending} onClose={() => setShowRemote(false)}
        onSend={(r) => { sendMutation.mutate({ type: "remote_assist", payload: r }); setShowRemote(false); }} />}
      {showMedia && <MediaComposer sending={sendMutation.isPending} onClose={() => setShowMedia(null)}
        onSend={(ids, note) => { sendMutation.mutate({ type: "media", mediaIds: ids, content: note || "[媒体]" }); setShowMedia(null); }} />}

      <Dialog open={!!viewMsg} onOpenChange={(o) => { if (!o) setViewMsg(null); }}>
        <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewMsg?.type === "quote" ? "报价详情" : viewMsg?.type === "stage_plan" ? "阶段方案详情" : "详情"}</DialogTitle>
          </DialogHeader>
          {viewMsg?.type === "quote" && (() => {
            const q: QuotePayload = viewMsg.payload ?? viewMsg.quoteData ?? {};
            return (
              <div className="text-sm space-y-1.5">
                <div><span className="text-muted-foreground">报价：</span><span className="font-bold text-[#FF7A00]">{q.amountIsNegotiable ? "面议" : `¥${q.amount}`}</span></div>
                {q.scopeNote && <div><span className="text-muted-foreground">说明：</span>{q.scopeNote}</div>}
                <div><span className="text-muted-foreground">交付：</span>{q.deliverables}</div>
                <div><span className="text-muted-foreground">周期：</span>{q.daysIsNegotiable ? "可协商" : `${q.days} 天`}</div>
                <div><span className="text-muted-foreground">修改次数：</span>{q.revisions}</div>
                {q.note && <div><span className="text-muted-foreground">备注：</span>{q.note}</div>}
              </div>
            );
          })()}
          {viewMsg?.type === "stage_plan" && (() => {
            const s: StagePayload = viewMsg.payload ?? { stages: [] };
            return (
              <div className="space-y-2">
                {s.stages.map((stg, i) => (
                  <div key={i} className="rounded-lg border border-[#BAD8FF] p-2 text-xs space-y-0.5">
                    <div className="font-bold text-[#1677FF]">{stg.name}</div>
                    <div>📦 {stg.deliverables}</div>
                    <div>⏱ {stg.period}{stg.amount ? ` · ¥${stg.amount}` : ""}</div>
                    <div>✅ {stg.criteria}</div>
                  </div>
                ))}
                {s.totalNote && <div className="text-xs text-muted-foreground">说明：{s.totalNote}</div>}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmTarget} onOpenChange={(o) => { if (!o) setConfirmTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认{confirmTarget?.type === "quote" ? "报价" : "阶段方案"}？</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <div>当前平台暂未接入真实支付。</div>
                <div>本次确认仅表示双方已确认{confirmTarget?.type === "quote" ? "报价" : "阶段交付"}意向，并会生成一条「待付款订单」记录，方便后续追踪。</div>
                <div className="text-[#FF4D4F] font-medium">不会产生任何真实扣款、打款或第三方调用。</div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="text-white border-none"
              style={{ background: confirmTarget?.type === "quote" ? "#FF7A00" : "#1677FF" }}
              disabled={confirmMutation.isPending}
              onClick={(e) => { e.preventDefault(); if (confirmTarget) confirmMutation.mutate(confirmTarget.id); }}>
              {confirmMutation.isPending ? "提交中…" : "我已知晓，确认"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!mediumRisk} onOpenChange={(o) => { if (!o) setMediumRisk(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>检测到可能的引流内容</AlertDialogTitle>
            <AlertDialogDescription>
              {mediumRisk && <>命中：{mediumRisk.matched.join("、")}。<br />本次记录将被风控系统保留。仍要发送吗？</>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-red-600"
              onClick={() => { if (mediumRisk) sendMutation.mutate({ content: mediumRisk.text, type: "text" }); setMediumRisk(null); }}>
              仍要发送
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>举报本次私聊</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <div className="text-xs text-muted-foreground">请选择要举报的对象：</div>
            {conv && (
              <>
                <ReportDialog targetType="conversation" targetId={conv.id} conversationId={conv.id}
                  buttonLabel="举报本次会话" variant="outline" buttonClassName="w-full justify-start" />
                {conv.otherUserId && (
                  <ReportDialog targetType="user" targetId={conv.otherUserId}
                    buttonLabel={`举报对方用户：${conv.otherUserNickname ?? ""}`} variant="outline" buttonClassName="w-full justify-start" />
                )}
              </>
            )}
            <div className="text-[11px] text-muted-foreground pt-2 border-t">提示：单条消息可在消息气泡上长按选择"举报本条消息"（即将开放）。</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
