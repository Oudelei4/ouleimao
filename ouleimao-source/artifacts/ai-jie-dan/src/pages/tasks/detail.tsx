import { useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatBudget } from "@/lib/money";
import { PageMeta } from "@/components/PageMeta";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Clock, Users, CheckCircle2, Flame, Shield, AlertCircle,
  MessageSquare, ChevronLeft, CheckCheck, Flag, Star,
  ThumbsUp, ThumbsDown, RotateCcw, Undo2, ChevronDown, ChevronUp
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth } from "@/lib/auth";
import { formatMoneyCents } from "@/lib/money";
import { MobileHeader } from "@/components/MobileHeader";
import { ContactButton } from "@/components/ContactButton";
import { ReportDialog } from "@/components/ReportDialog";
import { ConfirmButton } from "@/components/ConfirmButton";
import { MediaGallery } from "@/components/MediaGallery";
import { OwnerActions } from "@/components/OwnerActions";

const PROPOSAL_STATUS_COLOR: Record<string, string> = {
  "待审核": "badge-default", "待查看": "badge-default", "沟通中": "badge-info",
  "已被选择": "badge-success", "未被选择": "badge-default", "已撤回": "badge-default",
  "已失效": "badge-default",
};

export default function TaskDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { toast } = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [applyOpen, setApplyOpen] = useState(false);
  const [clarOpen, setClarOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    quoteAmount: "", period: "", deliverables: "", revisionCount: "2",
    supportPhased: false, needDeposit: false, description: "",
    planNotes: "", needBuyerProvide: "", allowShowcase: true,
  });
  const [clarQuestion, setClarQuestion] = useState("");
  // V6.4: 排序方式 + 折叠不合适
  const [sortBy, setSortBy] = useState<"completeness" | "price" | "time">("completeness");
  const [showUnsuitable, setShowUnsuitable] = useState(false);

  const { data: task, isLoading } = useQuery({
    queryKey: [`/api/tasks/${id}`],
    queryFn: async () => { const r = await fetch(`/api/tasks/${id}`); return r.json(); },
    enabled: !!id,
  });

  const { data: clarifications = [] } = useQuery({
    queryKey: [`/api/tasks/${id}/clarifications`],
    queryFn: async () => { const r = await fetch(`/api/tasks/${id}/clarifications`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });

  const { data: applicationsRaw = [] } = useQuery({
    queryKey: [`/api/tasks/${id}/applications`],
    queryFn: async () => { const r = await fetch(`/api/tasks/${id}/applications`); if (!r.ok) return []; return r.json(); },
    enabled: !!id,
  });
  // V7.6-B8: 前端过滤已撤回/已删除方案，避免列表残留
  const HIDDEN_APP_STATUS = new Set(["已撤回", "已删除", "已取消", "withdrawn", "deleted", "cancelled"]);
  const applications = (applicationsRaw as any[]).filter((a: any) => !HIDDEN_APP_STATUS.has(a?.status));

  const applyMutation = useMutation({
    mutationFn: async (body: any) => {
      const r = await fetch(`/api/tasks/${id}/applications`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e?.error || `提交失败（HTTP ${r.status}）`);
      }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "方案已提交！", description: "需求方将收到通知，请耐心等待对方查看与回复。" });
      setApplyOpen(false);
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/applications`] });
    },
    onError: (e: any) => toast({ title: "提交失败", description: e?.message || "请稍后重试", variant: "destructive" }),
  });

  // V5.9: 买家选择此方案
  const selectMutation = useMutation({
    mutationFn: async (proposalId: number) => {
      const r = await fetch(`/api/applications/${proposalId}/select`, { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: (intent) => {
      toast({ title: "已选择该方案", description: "已自动生成订单意向并开通私信，正在跳转..." });
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/applications`] });
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}`] });
      setTimeout(() => navigate(`/order-intents/${intent.id}`), 600);
    },
    onError: (e: any) => toast({ title: "选择失败", description: e.message, variant: "destructive" }),
  });

  // V6.4: 标记感兴趣 / 不合适 / 撤销
  const interestMutation = useMutation({
    mutationFn: async ({ appId, status }: { appId: number; status: string | null }) => {
      const r = await fetch(`/api/applications/${appId}/interest`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/applications`] });
    },
    onError: (e: any) => toast({ title: "标记失败", description: e.message, variant: "destructive" }),
  });

  // V6.4: 撤回方案（创作者）
  const withdrawMutation = useMutation({
    mutationFn: async (appId: number) => {
      const r = await fetch(`/api/applications/${appId}/withdraw`, { method: "POST", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error || "撤回失败");
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已撤回方案" });
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/applications`] });
    },
    onError: (e: any) => toast({ title: "撤回失败", description: e.message, variant: "destructive" }),
  });

  const clarMutation = useMutation({
    mutationFn: async (question: string) => {
      const r = await fetch(`/api/tasks/${id}/clarifications`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e?.error || "提问失败"); }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "提问成功！" });
      setClarOpen(false);
      setClarQuestion("");
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/clarifications`] });
    },
    onError: (e: any) => toast({ title: "提问失败", description: e?.message, variant: "destructive" }),
  });

  // V7.6-B9: Q&A 回复
  const [replyMap, setReplyMap] = useState<Record<number, { content: string; replyToUserId: number | null; replyToNickname: string | null }>>({});
  const setReplyFor = (cid: number, patch: Partial<{ content: string; replyToUserId: number | null; replyToNickname: string | null }>) => {
    setReplyMap(m => {
      const base = m[cid] ?? { content: "", replyToUserId: null, replyToNickname: null };
      return { ...m, [cid]: { ...base, ...patch } };
    });
  };
  const replyMutation = useMutation({
    mutationFn: async ({ cid, content, replyToUserId }: { cid: number; content: string; replyToUserId: number | null }) => {
      const r = await fetch(`/api/tasks/${id}/clarifications/${cid}/replies`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, replyToUserId }),
      });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e?.error || "回复失败"); }
      return r.json();
    },
    onSuccess: (_, vars) => {
      toast({ title: "回复成功" });
      setReplyMap(m => ({ ...m, [vars.cid]: { content: "", replyToUserId: null, replyToNickname: null } }));
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/clarifications`] });
    },
    onError: (e: any) => toast({ title: "回复失败", description: e?.message, variant: "destructive" }),
  });
  const deleteReplyMutation = useMutation({
    mutationFn: async (rid: number) => {
      const r = await fetch(`/api/tasks/clarification-replies/${rid}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e?.error || "删除失败"); }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已删除回复" });
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/clarifications`] });
    },
    onError: (e: any) => toast({ title: "删除失败", description: e?.message, variant: "destructive" }),
  });
  const deleteClarMutation = useMutation({
    mutationFn: async (cid: number) => {
      const r = await fetch(`/api/tasks/clarifications/${cid}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e?.error || "删除失败"); }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "已删除提问" });
      qc.invalidateQueries({ queryKey: [`/api/tasks/${id}/clarifications`] });
    },
    onError: (e: any) => toast({ title: "删除失败", description: e?.message, variant: "destructive" }),
  });

  if (isLoading) return (
    <>
      <MobileHeader title="需求详情" back="/tasks" />
      <div className="container mx-auto px-4 py-8 max-w-4xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </>
  );

  if (!task) return (
    <>
      <PageMeta noindex title="需求不存在" canonicalPath="/tasks" />
      <MobileHeader title="需求详情" back="/tasks" />
      <div className="text-center py-20 text-muted-foreground">任务不存在</div>
    </>
  );

  const budget = formatBudget(task);

  const isOwner = !!user && user.id === task.publisherId;
  const hasSelectedProposal = applications.some((a: any) => a.status === "已被选择");
  const myProposal = !!user && applications.find((a: any) => a.applicantId === user.id);

  return (
    <>
    <PageMeta
      title={task.title}
      description={`${task.description?.slice(0, 120) ?? ""}${task.description?.length > 120 ? "…" : ""} — 预算：${budget}，欧雷猫 AI 需求`}
      canonicalPath={`/tasks/${task.id}`}
    />
    <Helmet>
      <script type="application/ld+json">{JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "首页", "item": "https://ouleimao.top" },
              { "@type": "ListItem", "position": 2, "name": "需求大厅", "item": "https://ouleimao.top/tasks" },
              { "@type": "ListItem", "position": 3, "name": task.title, "item": `https://ouleimao.top/tasks/${task.id}` }
            ]
          },
          {
            "@type": "WebPage",
            "@id": `https://ouleimao.top/tasks/${task.id}`,
            "url": `https://ouleimao.top/tasks/${task.id}`,
            "name": task.title,
            "description": task.description?.slice(0, 200) ?? "",
            "isPartOf": { "@id": "https://ouleimao.top/#website" },
            "about": {
              "@type": "Service",
              "name": task.title,
              "description": task.description?.slice(0, 200) ?? "",
              "serviceType": task.category
            }
          }
        ]
      })}</script>
    </Helmet>
    <MobileHeader title={task.title} subtitle={budget} back="/tasks" />
    <div className="container mx-auto px-4 py-6 max-w-4xl pb-24 md:pb-6">
      <Link href="/tasks" className="hidden md:flex items-center gap-1 text-muted-foreground hover:text-foreground text-sm mb-6 w-fit">
        <ChevronLeft className="h-4 w-4" />返回任务大厅
      </Link>

      {isOwner && (
        <OwnerActions
          kind="tasks"
          id={task.id}
          isHidden={task.isHidden}
          isClosed={task.isClosed}
          isOfficialExample={task.isOfficialExample}
          editHref={`/tasks/${task.id}/edit`}
          backHref="/tasks"
          invalidateKeys={[`/api/tasks/${task.id}`, "/api/tasks/my"]}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Task header */}
          <div>
            {task.isOfficialExample && (
              <div className="mb-3 p-3 rounded-lg border-2 border-[#1677FF]/30 bg-[#1677FF]/5 text-xs flex items-start gap-2">
                <Badge className="text-white border-none shrink-0" style={{background:"#1677FF"}}>官方示例</Badge>
                <span className="text-[#1677FF] leading-relaxed">这是平台发布的<b>示例需求</b>，用于让你完整体验"看需求 → 投方案 → 私信沟通"全流程。可以正常浏览和提交方案，但不会进入真实付款环节。</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2 mb-3">
              {task.isOfficialExample && (
                <Badge className="text-white border-none" style={{background:"#1677FF"}}>官方示例</Badge>
              )}
              <Badge className="badge-default">{task.category}</Badge>
              {task.isUrgent && <Badge className="badge-danger gap-0.5"><Flame className="h-3 w-3" />急单</Badge>}
              {task.needDeposit && <Badge className="badge-warning gap-0.5"><Shield className="h-3 w-3" />需保证金</Badge>}
              {task.allowPhased && <Badge className="badge-info">支持分阶段</Badge>}
              <Badge className={task.status === "招募中" ? "badge-success" : task.status === "已关闭招募" ? "badge-info" : "badge-default"}>{task.status}</Badge>
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-3 leading-tight">{task.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" />截止日期: {task.deadline}</span>
              <span className="flex items-center gap-1">交付天数：{task.deliveryDays ? `${task.deliveryDays} 天` : "可协商"}</span>
              <span className="flex items-center gap-1"><Users className="h-4 w-4" />{task.applicationCount} 人申请</span>
              <span className="flex items-center gap-1"><MessageSquare className="h-4 w-4" />{task.commentCount} 条评论</span>
            </div>
          </div>

          <Tabs defaultValue="detail">
            <TabsList className="w-full">
              <TabsTrigger value="detail" className="flex-1">需求详情</TabsTrigger>
              <TabsTrigger value="applications" className="flex-1">申请列表 ({applications.length})</TabsTrigger>
              <TabsTrigger value="qa" className="flex-1">问答 ({clarifications.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="detail" className="mt-4 space-y-4">
              {/* V8.2-A: 平台帮你整理的需求方向 */}
              {((task.matchTags?.length > 0) || (task.recommendedProviderTypes?.length > 0)) && (
                <Card className="border-blue-100 bg-blue-50/40">
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-sm mb-3 text-[#1677FF] flex items-center gap-1.5">
                      <span>🧭</span> 平台帮你整理的需求方向
                    </h3>
                    {task.recommendedProviderTypes?.length > 0 && (
                      <div className="mb-2">
                        <div className="text-xs text-muted-foreground mb-1.5">适合服务方类型</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(task.recommendedProviderTypes as string[]).map((t: string) => (
                            <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 font-medium">{t}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {task.matchTags?.length > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1.5">匹配标签</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(task.matchTags as string[]).map((tag: string) => (
                            <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-white text-blue-600 border border-blue-100">{tag}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-3">以上为平台根据需求描述自动整理，仅供参考，不影响交易规则。</p>
                  </CardContent>
                </Card>
              )}
              <Card>
                <CardContent className="p-5">
                  <h3 className="font-semibold mb-3 text-foreground">需求描述</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{task.description}</p>
                </CardContent>
              </Card>
              {task.media && task.media.length > 0 && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-3 text-foreground">参考素材</h3>
                    <MediaGallery items={task.media} label="参考图片/视频" />
                  </CardContent>
                </Card>
              )}
              {(task.videoType || task.videoDuration) && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-3 text-foreground">视频需求</h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {task.videoType && <div><span className="text-muted-foreground">类型：</span><span>{task.videoType}</span></div>}
                      {task.videoDuration && <div><span className="text-muted-foreground">时长：</span><span>{task.videoDuration}</span></div>}
                      {task.videoRatio && <div><span className="text-muted-foreground">比例：</span><span>{task.videoRatio}</span></div>}
                      {task.platform && <div><span className="text-muted-foreground">平台：</span><span>{task.platform}</span></div>}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {task.needScript && <Badge className="badge-default text-xs">需要脚本</Badge>}
                      {task.needVoiceover && <Badge className="badge-default text-xs">需要配音</Badge>}
                      {task.needSubtitle && <Badge className="badge-default text-xs">需要字幕</Badge>}
                      {task.isCommercial && <Badge className="badge-warning text-xs">商业授权</Badge>}
                      {task.isExclusive && <Badge className="badge-danger text-xs">独家授权</Badge>}
                    </div>
                  </CardContent>
                </Card>
              )}
              {/* V8.1-D1: 服务方履约保证金展示 */}
              {task.needDeposit && task.depositAmount && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-2 text-foreground flex items-center gap-1.5">
                      <Shield className="h-4 w-4 text-amber-500" />服务方履约保证金要求
                    </h3>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                      {formatMoneyCents(task.depositAmount)}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                      服务方被选中后需在规定时间内缴纳。当前阶段仅展示需求方要求，实际缴纳流程将在订单确认后按平台规则处理。
                    </p>
                  </CardContent>
                </Card>
              )}
              {/* V8.1-D1: 履约说明要求（改名，原"履约保障要求"）*/}
              {task.guaranteeRequirement && task.guaranteeRequirement !== "none" && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-2 text-foreground flex items-center gap-1.5">
                      <Shield className="h-4 w-4 text-[#1677FF]" />履约说明要求
                    </h3>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${task.guaranteeRequirement === "required" ? "bg-blue-50 text-blue-700 border border-blue-200" : "bg-gray-50 text-gray-600 border border-gray-200"}`}>
                      {task.guaranteeRequirement === "required" ? "必须在方案中说明履约方式" : "建议服务方说明履约方式"}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                      这是文字说明要求，不涉及资金保证。
                    </p>
                  </CardContent>
                </Card>
              )}
              {task.deliverables && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-2 text-foreground">交付物要求</h3>
                    <p className="text-sm text-muted-foreground">{task.deliverables}</p>
                    <div className="mt-2 text-sm"><span className="text-muted-foreground">修改次数：</span><span>{task.revisionCount} 次</span></div>
                  </CardContent>
                </Card>
              )}
              {task.ownershipNotes && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold mb-2 text-foreground">版权说明</h3>
                    <p className="text-sm text-muted-foreground">{task.ownershipNotes}</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="applications" className="mt-4 space-y-3">
              {isOwner && applications.length > 0 && !hasSelectedProposal && (
                <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-600">
                  <CheckCheck className="inline h-3.5 w-3.5 mr-1 text-[#FF7A00]" />
                  你是需求发布者：仔细对比方案后点击「选择此方案」即可生成订单意向并开通平台内私信。
                </div>
              )}
              {applications.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">暂无方案，等待创作者提交</div>
              ) : (() => {
                // V6.4: 排序 + 感兴趣置顶 + 不合适折叠
                const sorted = [...applications].sort((a: any, b: any) => {
                  // 1. 已被选择置顶
                  if ((a.status === "已被选择") !== (b.status === "已被选择")) return a.status === "已被选择" ? -1 : 1;
                  // 2. 感兴趣置顶
                  const aInt = a.interestStatus === "感兴趣" ? 1 : 0;
                  const bInt = b.interestStatus === "感兴趣" ? 1 : 0;
                  if (aInt !== bInt) return bInt - aInt;
                  // 3. 已撤回沉底
                  if ((a.status === "已撤回") !== (b.status === "已撤回")) return a.status === "已撤回" ? 1 : -1;
                  // 4. 排序方式
                  if (sortBy === "completeness") return (b.completenessScore ?? 0) - (a.completenessScore ?? 0);
                  if (sortBy === "price") return (a.quoteAmount ?? 0) - (b.quoteAmount ?? 0);
                  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                });
                const visible = sorted.filter((a: any) => showUnsuitable || a.interestStatus !== "不合适");
                const unsuitableCount = sorted.filter((a: any) => a.interestStatus === "不合适").length;

                return (
                  <>
                    {/* 排序栏 */}
                    <div className="flex items-center justify-between text-xs flex-wrap gap-2 px-1">
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">排序：</span>
                        {[
                          { v: "completeness", l: "完整度" },
                          { v: "price", l: "价格" },
                          { v: "time", l: "时间" },
                        ].map(o => (
                          <button key={o.v} onClick={() => setSortBy(o.v as any)}
                            className={`px-2 py-0.5 rounded-full border text-[11px] ${sortBy === o.v ? "bg-[#1F1F1F] text-white border-[#1F1F1F]" : "bg-white border-border"}`}>
                            {o.l}
                          </button>
                        ))}
                      </div>
                      {unsuitableCount > 0 && (
                        <button onClick={() => setShowUnsuitable(s => !s)} className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5">
                          {showUnsuitable ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          {showUnsuitable ? "收起不合适" : `展开 ${unsuitableCount} 个不合适`}
                        </button>
                      )}
                    </div>
                    {visible.map((app: any) => {
                      const isMine = !!user && app.applicantId === user.id;
                      const dimmed = app.interestStatus === "不合适" || app.status === "已撤回";
                      return (
                        <Card key={app.id} className={
                          app.status === "已被选择" ? "border-[#52C41A] bg-[#52C41A]/5"
                          : app.interestStatus === "感兴趣" ? "border-[#1677FF]/40 bg-blue-50/40"
                          : dimmed ? "opacity-60" : ""
                        }>
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-3 gap-2 flex-wrap">
                              <Link href={`/profile/${app.applicantId}`}>
                                <div className="flex items-center gap-2 cursor-pointer hover:opacity-80">
                                  <UserAvatar src={app.applicantAvatar} size={36} />
                                  <div>
                                    <div className="font-medium text-sm flex items-center gap-1 flex-wrap">
                                      {app.applicantNickname}
                                      {app.applicantHasDeposit && <Badge className="badge-success text-[10px] px-1 h-4">已缴保证金</Badge>}
                                      <Badge className={`${PROPOSAL_STATUS_COLOR[app.status] || "badge-default"} text-[10px] px-1 h-4`}>{app.status}</Badge>
                                      {app.interestStatus === "感兴趣" && <Badge className="text-[10px] px-1 h-4 text-white border-none" style={{background:"#FF7A00"}}>买家感兴趣</Badge>}
                                      {typeof app.completenessScore === "number" && (
                                        <Badge className="badge-default text-[10px] px-1 h-4">完整度 {app.completenessScore}</Badge>
                                      )}
                                    </div>
                                    <div className="text-xs text-muted-foreground">信用分 {app.applicantCreditScore}</div>
                                  </div>
                                </div>
                              </Link>
                              <span className="font-bold text-[#FF7A00] text-lg">￥{app.quoteAmount?.toLocaleString()}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mb-2 whitespace-pre-wrap">{app.description}</p>
                            {app.planNotes && <p className="text-xs text-muted-foreground mb-2 p-2 bg-muted/30 rounded">方案：{app.planNotes}</p>}
                            {app.needBuyerProvide && <p className="text-xs text-muted-foreground mb-2">需买家提供：{app.needBuyerProvide}</p>}
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-3">
                              <span>⏱ {app.period}</span>
                              <span>· 交付：{app.deliverables}</span>
                              <span>· 修改 {app.revisionCount} 次</span>
                              {app.supportPhased && <Badge className="badge-info text-[10px]">分阶段</Badge>}
                              {app.allowShowcase && <Badge className="badge-default text-[10px]">允许展示</Badge>}
                            </div>
                            {/* 行动按钮 */}
                            <div className="flex flex-wrap gap-2">
                              {/* V7.6-C2-A: 已过期/已失效时不可选择 */}
                              {isOwner && app.status !== "已被选择" && app.status !== "已撤回" && app.status !== "已失效" && !app.isExpired && !hasSelectedProposal && (
                                <ConfirmButton size="sm" className="btn-orange border-none gap-1"
                                  confirmTitle={`确认选择 ${app.applicantNickname} 的方案？`}
                                  confirmDescription={<>报价 ¥{app.quoteAmount} · 周期 {app.period}<br/>选中后将自动生成订单意向，同一需求其他方案将自动失效，需求自动关闭招募。</>}
                                  confirmActionText="确认选择"
                                  onConfirm={() => selectMutation.mutate(app.id)}
                                  disabled={selectMutation.isPending}>
                                  <CheckCheck className="h-3 w-3"/>选择此方案
                                </ConfirmButton>
                              )}
                              {/* V6.4: 买家标记感兴趣 / 不合适 / 撤销 */}
                              {isOwner && app.status !== "已被选择" && app.status !== "已撤回" && (
                                <>
                                  {app.interestStatus !== "感兴趣" && (
                                    <Button size="sm" variant="outline" className="gap-1 h-8"
                                      onClick={() => interestMutation.mutate({ appId: app.id, status: "感兴趣" })}
                                      disabled={interestMutation.isPending}>
                                      <ThumbsUp className="h-3 w-3"/>感兴趣
                                    </Button>
                                  )}
                                  {app.interestStatus !== "不合适" && (
                                    <Button size="sm" variant="ghost" className="gap-1 h-8 text-muted-foreground"
                                      onClick={() => interestMutation.mutate({ appId: app.id, status: "不合适" })}
                                      disabled={interestMutation.isPending}>
                                      <ThumbsDown className="h-3 w-3"/>不合适
                                    </Button>
                                  )}
                                  {app.interestStatus && (
                                    <Button size="sm" variant="ghost" className="gap-1 h-8 text-muted-foreground"
                                      onClick={() => interestMutation.mutate({ appId: app.id, status: null })}
                                      disabled={interestMutation.isPending}>
                                      <RotateCcw className="h-3 w-3"/>撤销
                                    </Button>
                                  )}
                                </>
                              )}
                              {isOwner && app.status !== "已撤回" && (
                                <ContactButton targetUserId={app.applicantId} size="sm" variant="outline" label="私信沟通" />
                              )}
                              {/* V6.4: 创作者撤回自己方案 */}
                              {isMine && app.status !== "已被选择" && app.status !== "已撤回" && (
                                <ConfirmButton size="sm" variant="outline" className="gap-1 border-destructive/40 text-destructive"
                                  confirmTitle="确认撤回此方案？"
                                  confirmDescription="撤回后该方案将不再向买家展示，状态变为「已撤回」，无法恢复。"
                                  confirmActionText="确认撤回"
                                  onConfirm={() => withdrawMutation.mutate(app.id)}
                                  disabled={withdrawMutation.isPending}>
                                  <Undo2 className="h-3 w-3"/>撤回方案
                                </ConfirmButton>
                              )}
                              {app.status === "已被选择" && (
                                <Badge className="badge-success text-xs gap-0.5"><CheckCheck className="h-3 w-3"/>该方案已被买家选中</Badge>
                              )}
                              {app.status === "已撤回" && (
                                <Badge className="badge-default text-xs">该方案已被创作者撤回</Badge>
                              )}
                              {/* V7.6-C2-A: 过期/失效状态标记 */}
                              {app.isExpired && app.status === "待审核" && (
                                <Badge className="badge-default text-xs gap-0.5 text-muted-foreground">
                                  <Clock className="h-3 w-3"/>报价已过期（24h 有效期）
                                </Badge>
                              )}
                              {app.status === "已失效" && (
                                <Badge className="badge-default text-xs text-muted-foreground">该方案已失效（需求已选定其他方案）</Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </>
                );
              })()}
            </TabsContent>

            <TabsContent value="qa" className="mt-4 space-y-3">
              <div className="flex justify-end">
                <Dialog open={clarOpen} onOpenChange={setClarOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">提问</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>向需求方提问</DialogTitle></DialogHeader>
                    <Textarea placeholder="输入您的问题..." value={clarQuestion} onChange={e => setClarQuestion(e.target.value)} rows={4} />
                    <Button onClick={() => clarMutation.mutate(clarQuestion)} disabled={!clarQuestion || clarMutation.isPending} className="w-full">
                      {clarMutation.isPending ? "提交中..." : "提交问题"}
                    </Button>
                  </DialogContent>
                </Dialog>
              </div>
              {(clarifications as any[]).length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">暂无问答</div>
              ) : (clarifications as any[]).map((c: any) => {
                const replyState = replyMap[c.id] || { content: "", replyToUserId: null, replyToNickname: null };
                const canDeleteQuestion = !!user && (user.id === c.userId || user.role === "admin" || user.role === "super_admin");
                return (
                <Card key={c.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <MessageSquare className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs text-primary font-medium">
                          {c.userId
                            ? <Link href={`/profile/${c.userId}`} className="hover:underline">{c.userNickname}</Link>
                            : c.userNickname
                          } 问：
                        </div>
                          <div className="text-sm whitespace-pre-wrap">{c.question}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">{new Date(c.createdAt).toLocaleString("zh-CN")}</div>
                        </div>
                      </div>
                      {canDeleteQuestion && (
                        <button onClick={() => { if (confirm("确认删除这条提问？删除后所有回复也将一并隐藏。")) deleteClarMutation.mutate(c.id); }}
                          className="text-[11px] text-muted-foreground hover:text-[#FF4D4F]">删除</button>
                      )}
                    </div>
                    {c.answer && (
                      <div className="flex items-start gap-2 pl-4 border-l-2 border-primary/30">
                        <div><span className="text-xs text-primary font-medium">需求方回复：</span><span className="text-sm text-muted-foreground">{c.answer}</span></div>
                      </div>
                    )}
                    {/* 一层回复列表 */}
                    {(c.replies || []).length > 0 && (
                      <div className="space-y-2 pl-4 border-l-2 border-gray-200">
                        {(c.replies as any[]).map((r) => {
                          const canDelReply = !!user && (user.id === r.userId || user.role === "admin" || user.role === "super_admin");
                          return (
                            <div key={r.id} className="text-sm flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <span className="text-xs text-primary font-medium">
                                  {r.userId
                                    ? <Link href={`/profile/${r.userId}`} className="hover:underline">{r.userNickname}</Link>
                                    : r.userNickname}
                                </span>
                                {r.replyToNickname && <span className="text-xs text-muted-foreground"> 回复 <span className="text-[#1677FF]">@{r.replyToNickname}</span></span>}
                                <span className="text-xs text-muted-foreground">：</span>
                                <span className="whitespace-pre-wrap">{r.content}</span>
                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                  {new Date(r.createdAt).toLocaleString("zh-CN")}
                                  {user && r.userId !== user.id && (
                                    <button onClick={() => setReplyFor(c.id, { replyToUserId: r.userId, replyToNickname: r.userNickname })}
                                      className="ml-2 text-[#1677FF] hover:underline">回复</button>
                                  )}
                                </div>
                              </div>
                              {canDelReply && (
                                <button onClick={() => { if (confirm("确认删除这条回复？")) deleteReplyMutation.mutate(r.id); }}
                                  className="text-[11px] text-muted-foreground hover:text-[#FF4D4F]">删除</button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {/* 回复输入框 */}
                    {user ? (
                      <div className="pt-2 border-t border-gray-100">
                        {replyState.replyToNickname && (
                          <div className="text-[11px] text-muted-foreground mb-1.5 flex items-center gap-2">
                            <span>回复 <span className="text-[#1677FF]">@{replyState.replyToNickname}</span></span>
                            <button onClick={() => setReplyFor(c.id, { replyToUserId: null, replyToNickname: null })} className="hover:text-foreground">取消</button>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Input value={replyState.content} onChange={e => setReplyFor(c.id, { content: e.target.value })}
                            placeholder={replyState.replyToNickname ? `回复 @${replyState.replyToNickname}` : "写下你的回复…"} maxLength={500}
                            className="h-9 text-sm" />
                          <Button size="sm" className="h-9"
                            onClick={() => replyMutation.mutate({ cid: c.id, content: replyState.content.trim(), replyToUserId: replyState.replyToUserId })}
                            disabled={!replyState.content.trim() || replyMutation.isPending}
                            style={{ background: "#1677FF", color: "#fff" }}>
                            {replyMutation.isPending ? "发送…" : "回复"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground pt-2 border-t border-gray-100">
                        <Link href={`/login?next=/tasks/${id}`} className="text-primary hover:underline">登录</Link> 后参与讨论
                      </p>
                    )}
                  </CardContent>
                </Card>
                );
              })}
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Budget card */}
          <Card className="border-primary/20 bg-primary/2">
            <CardContent className="p-5">
              <div className="text-center mb-4">
                <div className={`text-3xl font-bold mb-1 ${task.budgetType === 'negotiable' ? 'text-muted-foreground' : 'text-[#FF7A00]'}`}>{budget}</div>
                {task.needDeposit && task.depositAmount && (
                  <div className="text-xs font-medium text-amber-600 mt-1">
                    服务方履约保证金：{formatMoneyCents(task.depositAmount)}
                  </div>
                )}
              </div>
              {isOwner ? (
                <Link href={`/my/submissions`}>
                  <Button className="w-full bg-[#1677FF] text-white border-none text-base py-5 hover:bg-[#1677FF]/90">我的需求管理</Button>
                </Link>
              ) : myProposal ? (
                <Button className="w-full text-base py-5" disabled>已提交方案 · {myProposal.status}</Button>
              ) : (
              <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full btn-orange border-none text-base py-5" disabled={task.status !== "招募中"}>
                    {task.status === "招募中" ? "提交方案 / 报价" : task.status === "已关闭招募" ? "需求已关闭招募" : task.status}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>提交方案</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    {/* V8.1-D1: 保证金要求提示 */}
                    {task.needDeposit && task.depositAmount && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                        <span className="font-semibold block mb-0.5">该需求要求服务方履约保证金：{formatMoneyCents(task.depositAmount)}</span>
                        如果你的方案被选中，后续需要按平台规则缴纳该保证金。请确认你接受该要求后再提交方案。本轮提交方案不需立即缴纳。
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium mb-1 block">报价金额（元）*</label>
                        <Input type="number" placeholder="如 800" value={applyForm.quoteAmount} onChange={e => setApplyForm(f => ({ ...f, quoteAmount: e.target.value }))} />
                      </div>
                      <div>
                        <label className="text-xs font-medium mb-1 block">预计周期 *</label>
                        <Input placeholder="如：7 个工作日" value={applyForm.period} onChange={e => setApplyForm(f => ({ ...f, period: e.target.value }))} />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block">交付内容 *</label>
                      <Input placeholder="MP4 成片 + 工程文件 + 字幕" value={applyForm.deliverables} onChange={e => setApplyForm(f => ({ ...f, deliverables: e.target.value }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium mb-1 block">修改次数</label>
                        <Input type="number" value={applyForm.revisionCount} onChange={e => setApplyForm(f => ({ ...f, revisionCount: e.target.value }))} />
                      </div>
                      <label className="flex items-center gap-2 mt-5 text-sm">
                        <Checkbox checked={applyForm.supportPhased} onCheckedChange={(v) => setApplyForm(f => ({ ...f, supportPhased: !!v }))}/>
                        <span>支持分阶段交付</span>
                      </label>
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block">方案说明 *</label>
                      <Textarea placeholder="工作流程、采用的工具、为什么适合这个需求..." value={applyForm.description} onChange={e => setApplyForm(f => ({ ...f, description: e.target.value }))} rows={3} />
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block">需要买家提供（可选）</label>
                      <Input placeholder="参考链接 / 素材 / 账号信息" value={applyForm.needBuyerProvide} onChange={e => setApplyForm(f => ({ ...f, needBuyerProvide: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block">阶段说明 / 权属说明（可选）</label>
                      <Textarea placeholder="如：第一阶段提供脚本，第二阶段成片；版权归买家" value={applyForm.planNotes} onChange={e => setApplyForm(f => ({ ...f, planNotes: e.target.value }))} rows={2} />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={applyForm.allowShowcase} onCheckedChange={(v) => setApplyForm(f => ({ ...f, allowShowcase: !!v }))}/>
                      <span>完成后允许在我的作品橱窗展示</span>
                    </label>
                    <div className="text-xs text-muted-foreground p-2 bg-gray-50 rounded">
                      <AlertCircle className="inline h-3 w-3 mr-1 text-gray-400"/>提交后由买家在方案列表中选择，被选中将自动生成订单意向并开通私信。请勿在描述中放微信、QQ 等外部联系方式。
                    </div>
                    <Button
                      className="w-full btn-orange border-none"
                      disabled={!applyForm.quoteAmount || !applyForm.period || !applyForm.deliverables || !applyForm.description || applyMutation.isPending}
                      onClick={() => applyMutation.mutate({ ...applyForm, quoteAmount: parseInt(applyForm.quoteAmount), revisionCount: parseInt(applyForm.revisionCount) })}
                    >
                      {applyMutation.isPending ? "提交中..." : "提交方案"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              )}
              {/* 买家次按钮：私信买家 */}
              {!isOwner && task.publisherId && user?.id !== task.publisherId && (
                <div className="mt-2">
                  <ContactButton
                    targetUserId={task.publisherId}
                    isOfficialExample={!!task.isOfficialExample}
                    variant="outline"
                    fullWidth
                    label="立即私信买家"
                    className="border-primary/30"
                  />
                </div>
              )}
              <div className="mt-2 flex gap-2">
                <div className="flex-1"><ReportDialog targetType="task" targetId={Number(id)} buttonLabel="举报需求" buttonClassName="w-full text-muted-foreground gap-1" /></div>
                {task.publisherId && <div className="flex-1"><ReportDialog targetType="user" targetId={task.publisherId} buttonLabel="举报发布者" buttonClassName="w-full text-muted-foreground gap-1" /></div>}
              </div>
              {task.needDeposit && task.depositAmount && (
                <div className="mt-3 p-3 bg-blue-50 rounded-lg text-xs text-blue-700">
                  <Shield className="inline h-3 w-3 mr-1" />该需求要求接单方缴纳 {formatMoneyCents(task.depositAmount)} 保证金
                </div>
              )}
            </CardContent>
          </Card>

          {/* Publisher info */}
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold mb-3 text-sm">需求方信息</h3>
              <Link href={`/profile/${task.publisherId}`}>
                <div className="flex items-center gap-3 mb-3 hover:opacity-80">
                  <UserAvatar src={task.publisherAvatar} size={40} />
                  <div>
                    <div className="font-medium text-sm">{task.publisherNickname}</div>
                    <div className="text-xs text-muted-foreground">信用分 {task.publisherCreditScore}</div>
                  </div>
                </div>
              </Link>
              <div className="space-y-1 text-xs text-muted-foreground">
                <div className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-[#52C41A]" />平台已实名认证</div>
                {task.allowNegotiate && <div className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-primary" />支持价格协商</div>}
              </div>
            </CardContent>
          </Card>

          {/* Safety tips */}
          <Card className="bg-muted/30 border-dashed">
            <CardContent className="p-4">
              <div className="flex items-center gap-1.5 mb-2 text-sm font-medium">
                <AlertCircle className="h-4 w-4 text-amber-500" />交易安全提示
              </div>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• 请通过平台消息沟通，保留证据</li>
                <li>• 确认需求文档后再开始制作</li>
                <li>• 请通过平台支付宝付款，切勿私下交易</li>
                <li>• 如有争议可申请平台仲裁</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </>
  );
}
