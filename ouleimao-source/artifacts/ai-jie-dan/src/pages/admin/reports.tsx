import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink, AlertTriangle, Flag, ShieldAlert } from "lucide-react";

type ReportAction = "accepted" | "rejected";
const ACTION_LABEL: Record<ReportAction, string> = {
  accepted: "举报通过",
  rejected: "举报未通过",
};

const STATUS_FILTERS = [
  { value: "", label: "全部" },
  { value: "pending", label: "待处理" },
  { value: "reviewing", label: "处理中" },
  { value: "accepted", label: "举报通过" },
  { value: "rejected", label: "举报未通过" },
  { value: "malicious", label: "恶意举报" },
];

const STATUS_BADGE: Record<string, string> = {
  pending: "badge-warning",
  reviewing: "badge-info",
  accepted: "badge-success",
  resolved: "badge-success",
  rejected: "badge-default",
  malicious: "badge-danger",
};

const STATUS_LABEL_ZH: Record<string, string> = {
  pending: "待处理", reviewing: "处理中", accepted: "举报通过",
  resolved: "已处理", rejected: "举报未通过", malicious: "恶意举报",
};

// ─── 证据链弹窗 ───────────────────────────────────────────────────────────────
function EvidenceDialog({ report, onClose, onProcess }: {
  report: any;
  onClose: () => void;
  onProcess: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#FF4D4F]" />
            举报 #{report.id} · 证据链
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {/* 举报基本信息 */}
          <div className="rounded border p-3 space-y-2 bg-muted/20">
            <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">举报信息</p>
            <ERow label="举报人" value={
              report.reporterId
                ? <Link href={`/profile/${report.reporterId}`} className="text-[#1677FF] underline">{report.reporterNickname ?? `user#${report.reporterId}`}</Link>
                : report.reporterNickname ?? "—"
            } />
            <ERow label="被举报对象" value={
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="badge-default text-[10px]">{report.targetType}</Badge>
                {report.targetLink && !report.targetPreview?.includes("【已删除】") && !report.targetPreview?.includes("【已隐藏】") ? (
                  <Link href={report.targetLink} className="text-[#1677FF] underline inline-flex items-center gap-0.5">
                    {report.targetPreview}<ExternalLink className="h-3 w-3" />
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{report.targetPreview ?? "—"}</span>
                )}
                {(report.targetPreview?.includes("【已删除】") || report.targetPreview?.includes("【已隐藏】")) && (
                  <span className="text-[10px] text-[#FF4D4F] bg-red-50 border border-red-100 px-1.5 py-0.5 rounded">内容已下架，无法跳转</span>
                )}
              </div>
            } />
            {report.reportedUserId && (
              <ERow label="被举报用户" value={
                <Link href={`/profile/${report.reportedUserId}`} className="text-[#1677FF] underline">
                  {report.reportedNickname ?? `user#${report.reportedUserId}`}
                </Link>
              } />
            )}
            <ERow label="举报分类" value={<span className="font-medium text-[#FF7A00]">{report.category}</span>} />
            <ERow label="当前状态" value={<Badge className={`${STATUS_BADGE[report.status] ?? "badge-default"} text-xs`}>{STATUS_LABEL_ZH[report.status] ?? report.status}</Badge>} />
            <ERow label="举报时间" value={new Date(report.createdAt).toLocaleString("zh-CN")} />
          </div>

          {/* 关联订单 */}
          {report.relatedOrderId && (
            <div className="rounded border p-3 space-y-2 bg-muted/20">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">关联订单</p>
              <ERow label="支付订单 ID" value={`#${report.relatedOrderId}`} />
              <Link href={`/admin/payment-orders`} className="text-xs text-[#1677FF] underline">前往支付订单管理 →</Link>
            </div>
          )}

          {/* 举报详情 */}
          <div className="rounded border p-3 space-y-2">
            <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">举报说明</p>
            <div className="bg-muted/30 rounded p-2 text-xs leading-relaxed whitespace-pre-wrap">{report.description || "（无说明）"}</div>
          </div>

          {/* 证据媒体 */}
          <div className="rounded border p-3 space-y-2">
            <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">
              证据附件（{report.mediaCount > 0 ? `${report.mediaCount} 份` : "无"}）
            </p>
            {report.mediaCount > 0 ? (
              <p className="text-xs text-muted-foreground">
                举报人上传了 {report.mediaCount} 份证据文件。
                如需查看原始文件，请前往
                <Link href="/admin/media" className="text-[#1677FF] underline ml-1">媒体管理</Link>
                筛选关联举报。
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">无附件证据</p>
            )}
          </div>

          {/* 历史处理 */}
          {report.adminNote && (
            <div className="rounded border p-3 space-y-2">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">历史处理备注</p>
              <div className="bg-muted/30 rounded p-2 text-xs leading-relaxed whitespace-pre-wrap">{report.adminNote}</div>
            </div>
          )}

          {/* 审计日志链接 */}
          <div className="text-xs text-muted-foreground border-t pt-2">
            完整操作审计请前往
            <Link href="/admin/audit-logs" className="text-[#1677FF] underline ml-1">操作日志</Link>
            搜索 report #{report.id}。
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>关闭</Button>
          <Button onClick={onProcess} className="bg-[#FF4D4F] hover:bg-red-600 text-white min-h-[44px]">
            处理此举报
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ERow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-xs text-muted-foreground shrink-0 w-24">{label}</span>
      <span className="text-xs break-all flex-1">{value}</span>
    </div>
  );
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────
export default function AdminReports() {
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [evidenceId, setEvidenceId] = useState<number | null>(null);
  const [action, setAction] = useState<ReportAction>("accepted");
  const [note, setNote] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: reports = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/reports", status],
    queryFn: async () => {
      const params = status ? `?status=${status}` : "";
      const r = await fetch(`/api/admin/reports${params}`, { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const current = reports.find((r: any) => r.id === openId);
  const evidenceReport = reports.find((r: any) => r.id === evidenceId);

  const submit = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/admin/reports/${openId}/action`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error ?? "操作失败");
      }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: `已${ACTION_LABEL[action]}`, description: "举报人已收到通知" });
      qc.invalidateQueries({ queryKey: ["/api/admin/reports"] });
      setOpenId(null); setNote("");
    },
    onError: (e: Error) => toast({ title: "操作失败", description: e.message, variant: "destructive" }),
  });

  const openReport = (id: number, adminNote?: string) => {
    setOpenId(id); setAction("accepted"); setNote(adminNote ?? "");
  };

  const skeletons = (
    <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Flag className="h-5 w-5 text-[#FF4D4F]" />举报管理</h1>
        <p className="text-muted-foreground text-xs">{reports.length} 条举报 · 状态机：待处理 / 处理中 / 已处理 / 已驳回 / 恶意举报</p>
      </div>

      {/* 状态筛选 Tab */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {STATUS_FILTERS.map(f => (
          <button key={f.value} onClick={() => setStatus(f.value)}
            className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap border transition-colors min-h-[36px] shrink-0 ${status === f.value ? "bg-[#1677FF] text-white border-[#1677FF]" : "border-border text-muted-foreground"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {/* ─── 手机端卡片（< md）──────────────────────────────────────────────── */}
      <div className="md:hidden space-y-2">
        {isLoading ? skeletons : reports.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">暂无举报记录</CardContent></Card>
        ) : reports.map((r: any) => (
          <Card key={r.id} className={r.status === "pending" ? "border-amber-300 bg-amber-50/30" : ""}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">举报 #{r.id}</span>
                <Badge className={`${STATUS_BADGE[r.status] ?? "badge-default"} text-xs`}>
                  {STATUS_LABEL_ZH[r.status] ?? r.status}
                </Badge>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className="badge-default text-[10px]">{r.targetType}</Badge>
                  <span className="text-xs font-medium text-[#FF7A00]">{r.category}</span>
                </div>
                {r.targetPreview && (
                  <div className="text-xs text-muted-foreground truncate">
                    {r.targetLink ? (
                      <Link href={r.targetLink} className="text-[#1677FF] inline-flex items-center gap-0.5">
                        {r.targetPreview}<ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : r.targetPreview}
                  </div>
                )}
                <p className="text-xs text-muted-foreground line-clamp-2">{r.description}</p>
              </div>

              <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                <div className="text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">{r.reporterNickname}</span> 举报
                  {r.mediaCount > 0 && <span className="ml-2">· {r.mediaCount} 份证据</span>}
                  <span className="ml-2">{new Date(r.createdAt).toLocaleDateString("zh-CN")}</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="h-9 text-xs"
                    onClick={() => setEvidenceId(r.id)}>
                    <ShieldAlert className="h-3.5 w-3.5 mr-1" />查看证据链
                  </Button>
                  <Button size="sm" variant="outline" className="h-9 text-xs min-w-[52px]"
                    onClick={() => openReport(r.id, r.adminNote)}>
                    处理
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ─── 桌面端表格（>= md）────────────────────────────────────────────── */}
      <Card className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>举报人</TableHead>
              <TableHead>对象</TableHead>
              <TableHead>分类</TableHead>
              <TableHead>说明摘要</TableHead>
              <TableHead>证据</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 9 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>)}</TableRow>
              ))
            ) : reports.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center py-10 text-muted-foreground">暂无举报记录</TableCell></TableRow>
            ) : reports.map((r: any) => (
              <TableRow key={r.id} className={r.status === "pending" ? "bg-amber-50/30" : ""}>
                <TableCell className="text-xs text-muted-foreground">#{r.id}</TableCell>
                <TableCell className="text-sm">
                  <Link href={`/profile/${r.reporterId}`} className="hover:text-[#1677FF]">
                    {r.reporterNickname}
                  </Link>
                </TableCell>
                <TableCell className="text-sm">
                  <Badge className="badge-default text-[10px]">{r.targetType}</Badge>
                  <div className="text-xs mt-0.5 max-w-[180px] truncate">
                    {r.targetLink ? (
                      <Link href={r.targetLink} className="text-[#1677FF] hover:underline inline-flex items-center gap-0.5">
                        {r.targetPreview}<ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : r.targetPreview}
                  </div>
                </TableCell>
                <TableCell className="text-sm font-medium text-[#FF7A00]">{r.category}</TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{r.description}</TableCell>
                <TableCell className="text-xs">{r.mediaCount > 0 ? `${r.mediaCount} 份` : "—"}</TableCell>
                <TableCell><Badge className={`${STATUS_BADGE[r.status] ?? "badge-default"} text-xs`}>{STATUS_LABEL_ZH[r.status] ?? r.status}</Badge></TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("zh-CN")}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 text-xs"
                      onClick={() => setEvidenceId(r.id)}>
                      证据链
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs"
                      onClick={() => openReport(r.id, r.adminNote)}>
                      处理
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* ─── 证据链弹窗 ─────────────────────────────────────────────────────── */}
      {evidenceReport && (
        <EvidenceDialog
          report={evidenceReport}
          onClose={() => setEvidenceId(null)}
          onProcess={() => { setEvidenceId(null); openReport(evidenceReport.id, evidenceReport.adminNote); }}
        />
      )}

      {/* ─── 处理弹窗 ───────────────────────────────────────────────────────── */}
      <Dialog open={openId !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#FF4D4F]" />
              处理举报 #{openId}
            </DialogTitle>
          </DialogHeader>
          {current && (
            <div className="space-y-2 text-sm">
              <div className="text-xs text-muted-foreground">举报对象</div>
              <div className="font-medium">{current.targetType} · {current.targetPreview}</div>
              {current.targetLink && (
                <Link href={current.targetLink} className="text-[#1677FF] text-xs underline">查看相关页面 →</Link>
              )}
              <div className="text-xs text-muted-foreground pt-2 border-t">分类</div>
              <div className="font-medium text-[#FF7A00]">{current.category}</div>
              <div className="text-xs text-muted-foreground pt-2 border-t">举报说明</div>
              <div className="text-sm bg-muted/30 p-2 rounded">{current.description}</div>
              <div className="grid grid-cols-2 gap-2 pt-3 border-t">
                {(Object.keys(ACTION_LABEL) as ReportAction[]).map(a => (
                  <button key={a} type="button" onClick={() => setAction(a)}
                    className={`text-xs py-2.5 rounded border min-h-[44px] ${action === a ? "border-[#1677FF] bg-blue-50 text-[#1677FF] font-medium" : "border-input"}`}>
                    {ACTION_LABEL[a]}
                  </button>
                ))}
              </div>
              <Textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={500}
                placeholder="处理备注（可选，≤500 字，将通知举报人）" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenId(null)} disabled={submit.isPending}>取消</Button>
            <Button onClick={() => submit.mutate()} disabled={submit.isPending}
              className="bg-[#1677FF] hover:bg-blue-600 min-h-[44px]">
              {submit.isPending ? "提交中…" : `确认${ACTION_LABEL[action]}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
