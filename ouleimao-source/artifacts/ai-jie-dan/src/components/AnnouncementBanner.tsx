import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, X } from "lucide-react";
import { useAuth } from "@/lib/auth";

type Ann = {
  id: number; title: string; content: string;
  kind: "normal" | "warn" | "festival";
  pinned: boolean; popup: boolean; read: boolean;
};

const DISMISS_KEY = "ann_dismiss_v1";
function loadDismissed(): Set<number> {
  try { return new Set(JSON.parse(sessionStorage.getItem(DISMISS_KEY) || "[]")); } catch { return new Set(); }
}
function saveDismissed(s: Set<number>) {
  try { sessionStorage.setItem(DISMISS_KEY, JSON.stringify(Array.from(s))); } catch {}
}

const kindCls: Record<string, string> = {
  normal: "bg-[#1677FF]/10 border-[#1677FF]/30 text-[#1677FF]",
  warn: "bg-[#FFF1F0] border-[#FF4D4F]/30 text-[#FF4D4F]",
  festival: "bg-[#FFF9D6] border-[#FFD21E] text-[#AD6800]",
};

export function AnnouncementBanner() {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState<Set<number>>(() => loadDismissed());
  const [popupAnn, setPopupAnn] = useState<Ann | null>(null);

  const { data: list = [] } = useQuery<Ann[]>({
    queryKey: ["/api/announcements/active"],
    queryFn: async () => { const r = await fetch("/api/announcements/active", { credentials: "include" }); if (!r.ok) return []; return r.json(); },
    refetchInterval: 60_000,
  });

  // 弹窗：选最新一条 popup 且未读
  useEffect(() => {
    const target = list.find(a => a.popup && !a.read && !dismissed.has(a.id));
    if (target) setPopupAnn(target);
  }, [list, dismissed]);

  const visible = list.filter(a => !dismissed.has(a.id)).slice(0, 1);
  if (visible.length === 0 && !popupAnn) return null;

  const markRead = async (id: number) => {
    if (!user) return;
    try { await fetch(`/api/announcements/${id}/read`, { method: "POST", credentials: "include" }); } catch {}
  };
  const dismiss = (id: number) => {
    const next = new Set(dismissed); next.add(id); setDismissed(next); saveDismissed(next);
    markRead(id);
  };

  return (
    <>
      {visible.map(a => (
        <div key={a.id} className={`border-b ${kindCls[a.kind] ?? kindCls.normal}`}>
          <div className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-2 text-xs">
            <Megaphone className="h-3.5 w-3.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-bold mr-2">{a.title}</span>
              <span className="opacity-90">{a.content}</span>
            </div>
            <button onClick={() => dismiss(a.id)} className="p-1 hover:opacity-70 shrink-0" aria-label="关闭"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      ))}

      {popupAnn && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" onClick={() => { dismiss(popupAnn.id); setPopupAnn(null); }}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold mb-3 ${kindCls[popupAnn.kind] ?? kindCls.normal}`}>
              <Megaphone className="h-3.5 w-3.5" />平台公告
            </div>
            <h3 className="text-lg font-bold mb-2">{popupAnn.title}</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed mb-5">{popupAnn.content}</p>
            <button
              className="w-full h-10 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-white font-bold"
              onClick={() => { dismiss(popupAnn.id); setPopupAnn(null); }}
            >我已知晓</button>
          </div>
        </div>
      )}
    </>
  );
}
