import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Play, ImageIcon } from "lucide-react";

export type MediaItem = {
  id: number;
  mediaUrl: string;
  kind: string;
  mimeType?: string | null;
  moderationStatus?: string | null;
};

function ModerationOverlay({ status }: { status?: string | null }) {
  if (status === "pending") {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg">
        <span className="text-[11px] text-white bg-gray-600/90 px-2 py-0.5 rounded">审核中</span>
      </div>
    );
  }
  if (status === "rejected") {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-red-900/60 rounded-lg">
        <span className="text-[11px] text-white bg-red-600/90 px-2 py-0.5 rounded">未通过审核</span>
      </div>
    );
  }
  return null;
}

export function MediaGallery({ items, label = "上传素材" }: { items?: MediaItem[] | null; label?: string }) {
  const [active, setActive] = useState<MediaItem | null>(null);
  if (!items || items.length === 0) return null;
  const isPending = (m: MediaItem) => m.moderationStatus === "pending";
  const isRejected = (m: MediaItem) => m.moderationStatus === "rejected";
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
        <ImageIcon className="h-3 w-3" />{label} · {items.length}
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {items.map(m => (
          <button
            key={m.id}
            type="button"
            onClick={() => !isPending(m) && !isRejected(m) && setActive(m)}
            className="relative aspect-square rounded-lg overflow-hidden border bg-muted/30 hover:opacity-90 transition"
            disabled={isPending(m) || isRejected(m)}
          >
            {m.kind === "video" ? (
              <>
                <video src={m.mediaUrl} className="w-full h-full object-cover" preload="metadata" />
                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <Play className="h-6 w-6 text-white drop-shadow" fill="currentColor" />
                </div>
              </>
            ) : (
              <img src={m.mediaUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
            )}
            <ModerationOverlay status={m.moderationStatus} />
          </button>
        ))}
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-3xl p-2 bg-black border-none">
          {active && (active.kind === "video" ? (
            <video src={active.mediaUrl} controls autoPlay className="w-full max-h-[80vh] rounded" />
          ) : (
            <img src={active.mediaUrl} alt="" className="w-full max-h-[80vh] object-contain rounded" />
          ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}
