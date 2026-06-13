#!/usr/bin/env node
// V7.3.3 按钮反馈静态巡检 — 扫描 .tsx 文件，找出可疑无反馈按钮
// 输出 logs/button-audit-report.md
// 用法：node scripts/audit-buttons.mjs

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = "artifacts/ai-jie-dan/src";
const OUT = "logs/button-audit-report.md";
mkdirSync("logs", { recursive: true });

const ACTION_LABELS = ["提交", "删除", "隐藏", "发布", "联系", "保存", "编辑", "确认", "下架", "上架", "关闭", "恢复", "投稿", "申请", "取消", "拒绝", "通过"];
const DANGER_LABELS = ["删除", "下架", "拒绝", "封禁", "清空", "重置"];

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const findings = [];

function scan(file) {
  const src = readFileSync(file, "utf8");
  const rel = relative(".", file);

  // 1) <Button>label</Button> 没有 onClick / href（直接子按钮，不在 Link 内）
  const btnRe = /<Button\b([^>]*)>([\s\S]*?)<\/Button>/g;
  let m;
  while ((m = btnRe.exec(src)) !== null) {
    const attrs = m[1];
    const inner = m[2].replace(/<[^>]+>/g, "").trim().slice(0, 40);
    const hasOn = /onClick|onSubmit|type=["']submit["']|asChild|disabled/.test(attrs);
    const before = src.slice(Math.max(0, m.index - 60), m.index);
    const inLink = /<Link[^>]*>\s*$/.test(before);
    if (!hasOn && !inLink && ACTION_LABELS.some(l => inner.includes(l))) {
      findings.push({ file: rel, label: inner, issue: "Button 无 onClick/type/disabled，且未包在 <Link> 内", suggest: "加 onClick handler 或包 <Link>，或改 disabled 并说明原因" });
    }
    if (DANGER_LABELS.some(l => inner.includes(l)) && hasOn) {
      // 检查同文件是否有 confirm/AlertDialog/window.confirm/二次确认
      const hasConfirm = /AlertDialog|window\.confirm|confirm\(|确定要|不可恢复|二次确认/.test(src);
      if (!hasConfirm) {
        findings.push({ file: rel, label: inner, issue: "危险按钮无明显二次确认", suggest: "加 AlertDialog 或 window.confirm" });
      }
    }
  }

  // 2) <button> 原生标签也扫一遍
  const rawRe = /<button\b([^>]*)>([\s\S]*?)<\/button>/g;
  while ((m = rawRe.exec(src)) !== null) {
    const attrs = m[1];
    const inner = m[2].replace(/<[^>]+>/g, "").trim().slice(0, 40);
    if (!/onClick|type=["']submit["']|disabled/.test(attrs) && ACTION_LABELS.some(l => inner.includes(l))) {
      findings.push({ file: rel, label: inner, issue: "原生 <button> 无 onClick/type", suggest: "加 onClick 或改 type=button + handler" });
    }
  }

  // 3) 相对路径 admin/xxx（缺少前导 /）
  const relAdmin = src.match(/href=["']admin\/[a-z\-/]+["']/g);
  if (relAdmin) {
    for (const h of relAdmin) {
      findings.push({ file: rel, label: h, issue: "相对路径 admin/xxx，应改 /admin/xxx 或 ~/admin/xxx", suggest: "前缀 / 或 ~" });
    }
  }

  // 4) disabled 但同行/邻近无说明（启发式：disabled 后 50 字符内无 title= 或 中文注释）
  const disRe = /disabled(?:=\{[^}]*\}|)\s*[^>]{0,80}>/g;
  while ((m = disRe.exec(src)) !== null) {
    const ctx = src.slice(Math.max(0, m.index - 80), Math.min(src.length, m.index + 200));
    if (!/title=|aria-label|disabledReason|未开放|内测|不可|登录后|官方示例|自己/.test(ctx)) {
      // skip — 太多噪音，只统计
    }
  }
}

for (const f of walk(ROOT)) scan(f);

// 去重相同 (file,label,issue)
const seen = new Set();
const uniq = findings.filter(f => {
  const k = `${f.file}|${f.label}|${f.issue}`;
  if (seen.has(k)) return false;
  seen.add(k); return true;
});

const md = [
  `# 按钮反馈巡检报告 · V7.3.3`,
  ``,
  `生成时间：${new Date().toISOString()}`,
  `扫描范围：${ROOT}`,
  `共发现 **${uniq.length}** 项疑似问题（启发式扫描，需人工复核）。`,
  ``,
  `| 文件 | 按钮文案 | 疑似问题 | 建议修复 |`,
  `|---|---|---|---|`,
  ...uniq.map(f => `| \`${f.file}\` | ${f.label.replace(/\|/g, "\\|")} | ${f.issue} | ${f.suggest} |`),
  ``,
  `## 启发式说明`,
  ``,
  `- 仅扫描静态文本，不能 100% 准确。可能误报：通过组件 wrapper 间接绑定 onClick 的；通过 react-hook-form handleSubmit 绑定的。`,
  `- 不会扫到通过 ContactButton / EditButton 等组件封装的合规按钮。`,
  `- 危险按钮二次确认检测仅看本文件是否出现 AlertDialog/confirm 关键字，可能漏报。`,
].join("\n");

writeFileSync(OUT, md, "utf8");
console.log(`✓ 共 ${uniq.length} 项疑似问题，报告已写入 ${OUT}`);
console.log(`Top 10:`);
uniq.slice(0, 10).forEach(f => console.log(`  ${f.file} | ${f.label} | ${f.issue}`));
