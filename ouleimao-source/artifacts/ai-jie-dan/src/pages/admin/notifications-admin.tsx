import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Bell, Send } from "lucide-react";

export default function AdminNotifications() {
  const { toast } = useToast();
  const [showSend, setShowSend] = useState(false);
  const [sendForm, setSendForm] = useState({ title: "", content: "", type: "系统公告", targetUserId: "" });

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const r = await fetch("/api/notifications?all=1");
      if (!r.ok) return [];
      return r.json();
    },
  });

  const mockNotifications = [
    { id: 1, title: "平台上线公告", content: "欧雷猫正式开启内测，欢迎首批创作者入驻！", type: "系统公告", isRead: false, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 2, title: "规则更新通知", content: "平台保证金规则已更新，请各服务方查阅最新规则。", type: "规则通知", isRead: true, createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: 3, title: "服务方招募中", content: "平台正在招募首批 AI 视频创作者，欢迎投递入驻申请。", type: "活动通知", isRead: false, createdAt: new Date(Date.now() - 172800000).toISOString() },
  ];

  const sendMutation = useMutation({
    mutationFn: async () => {
      await new Promise(r => setTimeout(r, 500));
      return { success: true };
    },
    onSuccess: () => {
      toast({ title: "通知已发送" });
      setShowSend(false);
      setSendForm({ title: "", content: "", type: "系统公告", targetUserId: "" });
    },
  });

  const formatDate = (d: string) => new Date(d).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">通知管理</h2>
          <p className="text-sm text-muted-foreground mt-1">向用户发送系统通知、公告和活动信息</p>
        </div>
        <Button className="gap-2" onClick={() => setShowSend(true)}>
          <Send className="h-4 w-4" /> 发送通知
        </Button>
      </div>

      {showSend && (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardContent className="p-5 space-y-4">
            <h3 className="font-semibold">发送新通知</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-1 block">通知类型</label>
                <Select value={sendForm.type} onValueChange={v => setSendForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["系统公告", "规则通知", "活动通知", "审核结果", "个人通知"].map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">目标用户ID（空=全体）</label>
                <Input placeholder="留空则全体发送" value={sendForm.targetUserId} onChange={e => setSendForm(f => ({ ...f, targetUserId: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">通知标题</label>
              <Input placeholder="通知标题" value={sendForm.title} onChange={e => setSendForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">通知内容</label>
              <Textarea placeholder="通知内容..." value={sendForm.content} onChange={e => setSendForm(f => ({ ...f, content: e.target.value }))} rows={3} />
            </div>
            <div className="flex gap-2">
              <Button onClick={() => sendMutation.mutate()} disabled={!sendForm.title || !sendForm.content || sendMutation.isPending}>发送</Button>
              <Button variant="outline" onClick={() => setShowSend(false)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {mockNotifications.map(n => (
          <Card key={n.id}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Bell className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-sm">{n.title}</span>
                    <Badge variant="outline" className="text-xs">{n.type}</Badge>
                    {!n.isRead && <Badge className="badge-info text-xs">新</Badge>}
                  </div>
                  <div className="text-sm text-muted-foreground mb-1">{n.content}</div>
                  <div className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
