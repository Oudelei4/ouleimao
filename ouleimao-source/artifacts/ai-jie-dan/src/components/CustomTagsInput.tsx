import { useState } from "react";
import { X } from "lucide-react";

const SENSITIVE = ["黄", "赌", "色", "毒", "代孕", "刷单", "走私", "暴力"];

export function CustomTagsInput({
  value, onChange, max = 10, maxLen = 12, placeholder = "自定义标签，回车确认",
}: {
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  maxLen?: number;
  placeholder?: string;
}) {
  const [input, setInput] = useState("");
  const [err, setErr] = useState("");

  const add = () => {
    const t = input.trim();
    if (!t) return;
    setErr("");
    if (t.length > maxLen) { setErr(`单个标签不超过 ${maxLen} 字`); return; }
    if (value.length >= max) { setErr(`最多 ${max} 个标签`); return; }
    if (value.includes(t)) { setErr("已存在该标签"); return; }
    if (SENSITIVE.some(w => t.includes(w))) { setErr("含敏感词，请换一个"); return; }
    onChange([...value, t]);
    setInput("");
  };
  const remove = (t: string) => onChange(value.filter(x => x !== t));

  return (
    <div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value.slice(0, maxLen + 2))}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="flex-1 h-9 px-3 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          maxLength={maxLen + 4}
        />
        <button
          type="button"
          onClick={add}
          className="px-3 h-9 rounded-md text-xs font-medium border hover:bg-muted"
        >添加</button>
      </div>
      <div className="text-[11px] text-muted-foreground mt-1.5">
        ≤ {maxLen} 字 · 最多 {max} 个 · 回车快速添加
      </div>
      {err && <div className="text-[11px] text-destructive mt-1">{err}</div>}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {value.map(t => (
            <span key={t}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs"
              style={{ background: "#F0F0F0", color: "#444", border: "1px solid #D9D9D9" }}>
              {t}
              <button type="button" onClick={() => remove(t)} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
