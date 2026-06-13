import { useState } from "react";
import { Play, ImageIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export type ThumbItem = {
  id: number;
  mediaUrl: string;
  kind: string;
  moderationStatus?: string | null;
};

function ThumbStatus({ status }: { status?: string | null }) {
  if (status === "pending") {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-md">
        <span className="text-[9px] text-white leading-tight text-center px-0.5">审核中</span>
      </div>
    );
  }
  if (status === "rejected") {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-red-900/60 rounded-md">
        <span className="text-[9px] text-white leading-tight text-center px-0.5">未通过</span>
      </div>
    );
  }
  return null;
}

/**
 * V7.6-B6 信息流缩略图（列表卡片用）：最多 3 格；视频显示首帧 + 播放图标。
 * 卡片为 Link 时，本组件不可嵌套 Link/Button，全部为非交互 div/img。
 * V7.6-C1.3: pending → 灰色"审核中"遮罩；rejected → 红色"未通过"遮罩
 */
export function MediaThumb({ items, max = 3 }: { items?: ThumbItem[] | null; max?: number }) {
  if (!items || items.length === 0) return null;
  const shown = items.slice(0, max);
  const extra = items.length - shown.length;
  return (
    <div className="flex items-center gap-1 mt-2">
      {shown.map((m) => (
        <div
          key={m.id}
          className="relative w-14 h-14 rounded-md overflow-hidden border bg-muted/40 shrink-0"
        >
          {m.kind === "video" ? (
            <>
              <video src={m.mediaUrl} className="w-full h-full object-cover" preload="metadata" muted />
              <div className="absolute inset-0 flex items-center justify-center bg-black/15">
                <Play className="h-4 w-4 text-white drop-shadow" fill="currentColor" />
              </div>
            </>
          ) : (
            <img src={m.mediaUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
          )}
          <ThumbStatus status={m.moderationStatus} />
        </div>
      ))}
      {extra > 0 && (
        <div className="w-14 h-14 rounded-md border bg-muted/30 flex items-center justify-center text-[11px] text-muted-foreground shrink-0">
          +{extra}
        </div>
      )}
      <span className="ml-1 text-[10px] text-muted-foreground inline-flex items-center gap-0.5">
        <ImageIcon className="h-3 w-3" />{items.length}
      </span>
    </div>
  );
}

/**
 * V8.3-C5 需求大厅图片缩略图入口：
 * - 不再用全宽 16:9 大图撑高卡片，改为一排小方形缩略图（72px / 移动 64px）。
 * - 0张 → null；1~2张全部显示；3+张显示前 3 个，第 3 个叠加 +N。
 * - 点击缩略图打开前端弹层预览（不跳转任务详情）；卡片整体是 Link，
 *   故点击必须 preventDefault + stopPropagation。
 */
function GalleryThumb({
  m,
  sizeClass,
  overlay,
  onOpen,
}: {
  m: ThumbItem;
  sizeClass: string;
  overlay?: React.ReactNode;
  onOpen: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`relative ${sizeClass} rounded-lg overflow-hidden bg-gray-100 border shrink-0 focus:outline-none focus:ring-2 focus:ring-[#1677FF]/40`}
    >
      {m.kind === "video" ? (
        <>
          <video src={m.mediaUrl} className="w-full h-full object-cover" preload="metadata" muted />
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <Play className="h-4 w-4 text-white drop-shadow" fill="currentColor" />
          </div>
        </>
      ) : (
        <img
          src={m.mediaUrl}
          alt=""
          className="w-full h-full object-cover"
          loading="lazy"
          onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }}
        />
      )}
      <ThumbStatus status={m.moderationStatus} />
      {overlay}
    </button>
  );
}

export function TaskImageGallery({ items }: { items?: ThumbItem[] | null }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  if (!items || items.length === 0) return null;

  const shown = items.slice(0, 3);
  const extra = items.length - shown.length;
  const sizeClass = items.length === 1
    ? "w-16 h-16 md:w-[72px] md:h-[72px]"
    : "w-14 h-14 md:w-16 md:h-16";

  const openAt = (i: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex(i);
    setOpen(true);
  };

  const active = items[index];
  const go = (delta: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex((cur) => (cur + delta + items.length) % items.length);
  };

  return (
    <div className="mt-3" onClick={(e) => e.preventDefault()}>
      <div className="flex items-center gap-1.5">
        {shown.map((m, i) => (
          <GalleryThumb
            key={m.id}
            m={m}
            sizeClass={sizeClass}
            onOpen={openAt(i)}
            overlay={i === 2 && extra > 0 ? (
              <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                <span className="text-white font-bold text-sm leading-none">+{extra}</span>
              </div>
            ) : undefined}
          />
        ))}
        <span className="ml-0.5 text-[10px] text-muted-foreground inline-flex items-center gap-0.5">
          <ImageIcon className="h-3 w-3" />{items.length}
        </span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-2xl p-0 bg-black/95 border-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="relative flex items-center justify-center min-h-[50vh] max-h-[80vh]">
            {active?.kind === "video" ? (
              <video src={active.mediaUrl} controls className="max-h-[80vh] max-w-full" />
            ) : (
              <img src={active?.mediaUrl} alt="" className="max-h-[80vh] max-w-full object-contain" />
            )}
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={go(-1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                  aria-label="上一张"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={go(1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                  aria-label="下一张"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/50 text-white text-xs">
                  {index + 1} / {items.length}
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
