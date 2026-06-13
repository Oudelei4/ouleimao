import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  "已缴纳": "badge-success",
  "未缴": "badge-default",
  "冻结中": "badge-warning",
};

export default function AdminDeposits() {
  const { data: deposits = [], isLoading } = useQuery({
    queryKey: ["admin-deposits"],
    queryFn: async () => {
      const r = await fetch("/api/admin/deposits");
      return r.json();
    },
  });

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold">保证金管理</h2>
        <p className="text-sm text-muted-foreground mt-1">查看服务方的信用保证金缴纳状态</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "已缴纳用户", value: deposits.filter((d: any) => d.status === "已缴纳").length, color: "text-success" },
          { label: "未缴纳用户", value: deposits.filter((d: any) => d.status === "未缴").length, color: "text-muted-foreground" },
          { label: "保证金总额", value: `¥${deposits.filter((d: any) => d.status === "已缴纳").reduce((s: number, d: any) => s + d.amount, 0)}`, color: "text-primary" },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-4 text-center">
              <div className={`text-2xl font-bold mb-1 ${stat.color}`}>{stat.value}</div>
              <div className="text-sm text-muted-foreground">{stat.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-muted-foreground">加载中...</div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {["ID", "用户", "保证金类型", "金额", "状态"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {deposits.map((d: any) => (
                  <tr key={d.id} className="border-t hover:bg-muted/30">
                    <td className="px-4 py-3 text-muted-foreground">#{d.id}</td>
                    <td className="px-4 py-3 font-medium">{d.userNickname}</td>
                    <td className="px-4 py-3">{d.depositType}</td>
                    <td className="px-4 py-3">¥{d.amount}</td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs ${STATUS_COLORS[d.status] ?? "badge-default"}`}>{d.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
