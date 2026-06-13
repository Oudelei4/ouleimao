import { useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Shield, CheckCircle2, Ban, MicOff, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ConfirmButton } from "@/components/ConfirmButton";

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/users", search, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page) });
      if (search) params.set("search", search);
      const r = await fetch(`/api/admin/users?${params}`, { credentials: "include" });
      return r.json();
    },
  });

  const action = useMutation({
    mutationFn: async ({ id, op, days }: { id: number; op: string; days?: number }) => {
      const r = await fetch(`/api/admin/users/${id}/${op}`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "操作失败");
      return r.json();
    },
    onSuccess: () => { toast({ title: "操作成功" }); qc.invalidateQueries({ queryKey: ["/api/admin/users"] }); },
    onError: (e: any) => toast({ title: "失败", description: e.message, variant: "destructive" }),
  });

  const users = data?.users ?? [];
  const total = data?.total ?? 0;

  const getStatus = (u: any) => {
    const now = Date.now();
    if (u.bannedUntil && new Date(u.bannedUntil).getTime() > now) return { label: "已封禁", cls: "badge-danger" };
    if (u.mutedUntil && new Date(u.mutedUntil).getTime() > now) return { label: "禁言中", cls: "badge-warning" };
    if (u.status === "banned") return { label: "已封禁", cls: "badge-danger" };
    return { label: "正常", cls: "badge-success" };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">用户管理</h1>
        <p className="text-muted-foreground text-sm">共 {total} 名用户。可以禁言、封禁、解禁。</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="搜索昵称 / 接单号 / 账号..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>用户</TableHead>
              <TableHead>接单号</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>信用分</TableHead>
              <TableHead>保证金</TableHead>
              <TableHead>任务数</TableHead>
              <TableHead>订单数</TableHead>
              <TableHead>违规数</TableHead>
              <TableHead>注册时间</TableHead>
              <TableHead className="w-[260px]">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 10 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : users.map((user: any) => {
              const st = getStatus(user);
              const isMuted = user.mutedUntil && new Date(user.mutedUntil).getTime() > Date.now();
              const isBanned = (user.bannedUntil && new Date(user.bannedUntil).getTime() > Date.now()) || user.status === "banned";
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <UserAvatar src={user.avatar} size={32} />
                      <div>
                        <div className="font-medium text-sm flex items-center gap-1">
                          {user.nickname}
                          {user.isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
                        </div>
                        <div className="text-xs text-muted-foreground">ID: {user.id}{user.role==="admin"?" · 管理员":""}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell><span className="text-xs font-mono text-[#1677FF]">{user.handle ?? "-"}</span></TableCell>
                  <TableCell><Badge className={`${st.cls} text-xs`}>{st.label}</Badge></TableCell>
                  <TableCell>
                    <span className={user.creditScore >= 90 ? "text-[#52C41A] font-bold" : user.creditScore >= 75 ? "text-[#FF7A00] font-bold" : "text-[#FF4D4F] font-bold"}>
                      {user.creditScore}
                    </span>
                  </TableCell>
                  <TableCell>{user.hasDeposit ? <Badge className="badge-success text-xs"><Shield className="h-3 w-3 mr-0.5" />已缴</Badge> : <Badge className="badge-default text-xs">未缴</Badge>}</TableCell>
                  <TableCell className="text-sm">{user.taskCount}</TableCell>
                  <TableCell className="text-sm">{user.orderCount}</TableCell>
                  <TableCell>{user.violationCount > 0 ? <Badge className="badge-danger text-xs">{user.violationCount}</Badge> : <span className="text-muted-foreground text-sm">0</span>}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(user.createdAt).toLocaleDateString("zh-CN")}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {!isMuted ? (
                        <Button variant="outline" size="sm" className="h-7 text-xs"
                          onClick={() => { const d = prompt("禁言天数（默认 7）", "7"); if (d !== null) action.mutate({ id: user.id, op: "mute", days: parseInt(d) || 7 }); }}>
                          <MicOff className="h-3 w-3 mr-1" />禁言
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" className="h-7 text-xs text-[#FF7A00] border-[#FF7A00]/30"
                          onClick={() => action.mutate({ id: user.id, op: "unmute" })}>
                          <RotateCcw className="h-3 w-3 mr-1" />解禁言
                        </Button>
                      )}
                      {!isBanned ? (
                        <ConfirmButton
                          variant="outline" size="sm" className="h-7 text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
                          confirmTitle={`确认封禁 ${user.nickname}？`}
                          confirmDescription="封禁后该用户将无法登录、发帖、私信。如需自定义天数请使用「自定义封禁」。封禁默认 30 天。"
                          confirmActionText="封禁 30 天" destructive
                          onConfirm={() => action.mutate({ id: user.id, op: "ban", days: 30 })}
                        >
                          <Ban className="h-3 w-3 mr-1" />封禁
                        </ConfirmButton>
                      ) : (
                        <Button variant="outline" size="sm" className="h-7 text-xs text-[#52C41A] border-[#52C41A]/30"
                          onClick={() => action.mutate({ id: user.id, op: "unban" })}>
                          <RotateCcw className="h-3 w-3 mr-1" />解封
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {total > 20 && (
          <div className="flex justify-center p-4 gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>上一页</Button>
            <span className="flex items-center text-sm text-muted-foreground px-2">第 {page} 页</span>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={users.length < 20}>下一页</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
