import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, Loader2 } from "lucide-react";

type Props = {
  placeholder?: string;
  className?: string;
};

export function HandleSearchBox({ placeholder = "按接单号找人，例如 jd00043", className }: Props) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = q.trim();
    if (!raw) { toast({ title: "请输入接单号" }); return; }
    // 大小写不敏感 + 去掉 @ / "接单号：" 前缀
    const cleaned = raw.replace(/^接单号[:：]?\s*/i, "").replace(/^@/, "").toLowerCase();
    if (!cleaned) { toast({ title: "请输入接单号" }); return; }
    setLoading(true);
    try {
      const r = await fetch(`/api/users/by-handle/${encodeURIComponent(cleaned)}`);
      if (r.status === 404) { toast({ title: "没有找到这个接单号", variant: "destructive" }); return; }
      if (!r.ok) { toast({ title: "搜索失败，请重试", variant: "destructive" }); return; }
      const u = await r.json();
      if (!u?.id) { toast({ title: "没有找到这个接单号", variant: "destructive" }); return; }
      navigate(`/profile/${u.id}`);
    } catch {
      toast({ title: "搜索失败，请重试", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className={`flex gap-2 ${className ?? ""}`}>
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="pl-8 h-9 text-sm"
          inputMode="text"
          autoComplete="off"
        />
      </div>
      <Button type="submit" size="sm" disabled={loading} className="bg-[#1677FF] hover:bg-[#0E5DD8] text-white border-none gap-1">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
        搜索
      </Button>
    </form>
  );
}
