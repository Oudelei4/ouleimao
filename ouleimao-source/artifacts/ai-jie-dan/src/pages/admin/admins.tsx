import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Shield, Key } from "lucide-react";

const ROLE_BADGE: Record<string, string> = {
  super_admin: "badge-danger",
  admin: "badge-info",
  staff: "badge-default",
  operator: "badge-default",
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: "超级管理员",
  admin: "管理员",
  staff: "运营",
  operator: "客服",
  user: "普通用户",
};

export default function AdminAdmins() {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [newAdmin, setNewAdmin] = useState({ nickname: "", account: "", role: "admin" });

  const { data: admins = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/users", "admin_only"],
    queryFn: async () => {
      const r = await fetch("/api/admin/users?role=admin&limit=100", { credentials: "include" });
      if (!r.ok) return [];
      const json = await r.json();
      const list = Array.isArray(json) ? json : (json.list ?? json.users ?? []);
      return list.filter((u: any) =>
        ["super_admin", "admin", "staff", "operator"].includes(u.role)
      );
    },
  });

  const handleAdd = () => {
    if (!newAdmin.nickname || !newAdmin.account) return;
    toast({ title: "提示", description: "请在用户管理页找到对应用户，直接修改其角色为管理员。当前不支持直接创建后台账号。" });
    setShowAdd(false);
    setNewAdmin({ nickname: "", account: "", role: "admin" });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">管理员账号</h2>
          <p className="text-sm text-muted-foreground mt-1">显示所有 admin / super_admin / staff / operator 角色用户</p>
        </div>
        <Button className="gap-2" onClick={() => setShowAdd(v => !v)}>
          <Plus className="h-4 w-4" /> 新增管理员
        </Button>
      </div>

      {showAdd && (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardContent className="p-5 space-y-4">
            <h3 className="font-semibold">新增管理员</h3>
            <p className="text-xs text-muted-foreground">在"用户管理"中找到已注册用户，修改其 role 字段即可赋予管理权限。</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-1 block">用户账号</label>
                <Input placeholder="已注册用户的账号" value={newAdmin.account} onChange={e => setNewAdmin(f => ({ ...f, account: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">角色</label>
                <select className="w-full border rounded-md px-3 py-2 text-sm" value={newAdmin.role} onChange={e => setNewAdmin(f => ({ ...f, role: e.target.value }))}>
                  <option value="admin">管理员</option>
                  <option value="staff">运营</option>
                  <option value="operator">客服</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleAdd} disabled={!newAdmin.account}>确认</Button>
              <Button variant="outline" onClick={() => setShowAdd(false)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : admins.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground">
            <Shield className="mx-auto h-10 w-10 mb-3 opacity-30" />
            <div>暂无运营人员</div>
            <div className="text-xs mt-1">可在用户管理中将账号角色改为 admin / staff / operator</div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {admins.map((admin: any) => (
            <Card key={admin.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Shield className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{admin.nickname}</span>
                        <Badge className={`text-xs ${ROLE_BADGE[admin.role] ?? "badge-default"}`}>
                          {ROLE_LABEL[admin.role] ?? admin.role}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        @{admin.account ?? admin.handle ?? `user#${admin.id}`}
                        {admin.createdAt && <> · 注册：{new Date(admin.createdAt).toLocaleDateString("zh-CN")}</>}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => toast({ title: "提示", description: "请在用户管理中直接重置密码。" })}>
                      <Key className="h-3.5 w-3.5" /> 重置密码
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
