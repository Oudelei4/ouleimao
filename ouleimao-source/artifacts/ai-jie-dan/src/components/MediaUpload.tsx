import { useRef, useState } from "react";
import { ImagePlus, Video } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export type MediaItem = {
  id: number;
  kind: "image" | "video";
  name: string;
  size: number;
  mediaUrl: string;
  mediaKey?: string;
};

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 100 * 1024 * 1024;
const MAX_TOTAL = 150 * 1024 * 1024;

type Pending = {
  localId: string;
  kind: "image" | "video";
  name: string;
  size: number;
  previewUrl: string;
  progress: number;
  error?: string;
};

async function uploadOne(file: File, kind: "image" | "video", sourcePage?: string): Promise<MediaItem> {
  const reqRes = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || (kind === "image" ? "image/jpeg" : "video/mp4") }),
  });
  if (!reqRes.ok) {
    const err = await reqRes.json().catch(() => ({}));
    throw new Error(err.error || "请求上传地址失败");
  }
  const { uploadURL, objectPath } = await reqRes.json();
  const putRes = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type || (kind === "image" ? "image/jpeg" : "video/mp4") },
    body: file,
  });
  if (!putRes.ok) throw new Error(`上传到对象存储失败 (${putRes.status})`);
  const regRes = await fetch("/api/uploads/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      objectPath,
      name: file.name,
      size: file.size,
      contentType: file.type || (kind === "image" ? "image/jpeg" : "video/mp4"),
      sourcePage,
    }),
  });
  if (!regRes.ok) {
    const err = await regRes.json().catch(() => ({}));
    throw new Error(err.error || "登记媒体失败");
  }
  const row = await regRes.json();
  return { id: row.id, kind: row.kind, name: file.name, size: file.size, mediaUrl: row.mediaUrl, mediaKey: row.mediaKey };
}

export function MediaUpload({
  value,
  onChange,
  maxItems = 6,
  label = "添加图片/截图 / 视频",
  hint,
  sourcePage,
}: {
  value: MediaItem[];
  onChange: (next: MediaItem[]) => void;
  maxItems?: number;
  label?: string;
  hint?: string;
  sourcePage?: string;
}) {
  const { toast } = useToast();
  const imgRef = useRef<HTMLInputElement | null>(null);
  const vidRef = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);

  const handleFiles = async (files: FileList | null, kind: "image" | "video") => {
    if (!files || files.length === 0) return;
    const remaining = maxItems - value.length - pending.length;
    if (remaining <= 0) {
      toast({ title: `最多上传 ${maxItems} 项`, variant: "destructive" });
      return;
    }
    const arr = Array.from(files).slice(0, remaining);
    const limit = kind === "image" ? MAX_IMAGE : MAX_VIDEO;
    const currentTotal = value.reduce((s, v) => s + (v.size || 0), 0)
      + pending.reduce((s, p) => s + (p.size || 0), 0);
    let runningTotal = currentTotal;
    // 用 ref 累积本批已成功项，避免多文件并发/串行上传时 value 闭包陈旧造成丢项
    const baseline = value;
    const accumulated: MediaItem[] = [];
    for (const f of arr) {
      if (f.size > limit) {
        toast({
          title: `${f.name} 超过 ${kind === "image" ? "10MB" : "100MB"} 限制`,
          variant: "destructive",
        });
        continue;
      }
      if (runningTotal + f.size > MAX_TOTAL) {
        toast({
          title: "本批总大小超过 150MB，已停止添加",
          description: "请分批上传或先删除部分大文件",
          variant: "destructive",
        });
        break;
      }
      runningTotal += f.size;
      const localId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const previewUrl = URL.createObjectURL(f);
      const entry: Pending = { localId, kind, name: f.name, size: f.size, previewUrl, progress: 0 };
      setPending(p => [...p, entry]);
      try {
        const item = await uploadOne(f, kind, sourcePage);
        accumulated.push(item);
        onChange([...baseline, ...accumulated]);
        setPending(p => p.filter(x => x.localId !== localId));
        URL.revokeObjectURL(previewUrl);
      } catch (e: any) {
        setPending(p => p.map(x => x.localId === localId ? { ...x, error: e?.message || "上传失败" } : x));
        toast({ title: e?.message || "上传失败", variant: "destructive" });
      }
    }
  };

  const remove = (idx: number) => onChange(value.filter((_, i) => i !== idx));
  const dismissPending = (id: string) => setPending(p => p.filter(x => x.localId !== id));

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => imgRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1677FF]/30 bg-white text-sm font-medium text-[#1677FF] hover:bg-[#F0F7FF] transition-colors"
        >
          <ImagePlus className="h-4 w-4" />
          添加图片/截图
        </button>
        <button
          type="button"
          onClick={() => vidRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#FF7A00]/30 bg-white text-sm font-medium text-[#FF7A00] hover:bg-[#FFF7E6] transition-colors"
        >
          <Video className="h-4 w-4" />
          添加视频
        </button>
        <span className="text-[11px] text-muted-foreground">
          已选 {value.length}/{maxItems}{pending.length > 0 ? ` · 上传中 ${pending.length}` : ""}
        </span>
      </div>
      <input
        ref={imgRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => {
          handleFiles(e.target.files, "image");
          e.target.value = "";
        }}
      />
      <input
        ref={vidRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={e => {
          handleFiles(e.target.files, "video");
          e.target.value = "";
        }}
      />
      {(value.length > 0 || pending.length > 0) && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3">
          {value.map((m, i) => (
            <div
              key={`m-${m.id}`}
              className="relative rounded-lg overflow-hidden border bg-[#FAFAFA] aspect-square"
              style={{ borderColor: "#EEE7C8" }}
            >
              {m.kind === "image" ? (
                <img src={m.mediaUrl} alt={m.name} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <video src={m.mediaUrl} className="w-full h-full object-cover" muted preload="metadata" />
              )}
              <div className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[10px] px-1 py-0.5 text-center">
                {m.kind === "image" ? "图片" : "视频"}
              </div>
              <button
                type="button"
                onClick={() => remove(i)}
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white text-xs leading-none flex items-center justify-center"
                aria-label="移除"
              >
                ×
              </button>
            </div>
          ))}
          {pending.map(p => (
            <div
              key={`p-${p.localId}`}
              className="relative rounded-lg overflow-hidden border bg-[#FAFAFA] aspect-square"
              style={{ borderColor: "#EEE7C8" }}
            >
              {p.kind === "image" ? (
                <img src={p.previewUrl} alt={p.name} className="w-full h-full object-cover opacity-60" />
              ) : (
                <video src={p.previewUrl} className="w-full h-full object-cover opacity-60" muted />
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-white text-[11px]">
                {p.error ? <span className="text-red-200">失败</span> : <span>上传中…</span>}
              </div>
              {p.error && (
                <button
                  type="button"
                  onClick={() => dismissPending(p.localId)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white text-xs leading-none flex items-center justify-center"
                  aria-label="移除"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
        {label}。{hint || "图片 ≤10MB / 视频 ≤100MB · 单次最多 6 个 / 总计 ≤150MB。"}
        <span className="text-[#1677FF]">已接入对象存储，刷新仍可显示。</span>
      </div>
    </div>
  );
}
