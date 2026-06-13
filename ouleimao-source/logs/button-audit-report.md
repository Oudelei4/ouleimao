# 按钮反馈巡检报告 · V7.3.3

生成时间：2026-06-10T18:39:10.310Z
扫描范围：artifacts/ai-jie-dan/src
共发现 **7** 项疑似问题（启发式扫描，需人工复核）。

| 文件 | 按钮文案 | 疑似问题 | 建议修复 |
|---|---|---|---|
| `artifacts/ai-jie-dan/src/pages/admin/audit-logs.tsx` | 重置 | 危险按钮无明显二次确认 | 加 AlertDialog 或 window.confirm |
| `artifacts/ai-jie-dan/src/pages/local-business.tsx` | 发布本地商家需求 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |
| `artifacts/ai-jie-dan/src/pages/local-business.tsx` | 不知道怎么写？用"其他需求"发布 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |
| `artifacts/ai-jie-dan/src/pages/resources/index.tsx` | 发布资料 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |
| `artifacts/ai-jie-dan/src/pages/services/detail.tsx` | 去发布我的需求 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |
| `artifacts/ai-jie-dan/src/pages/services/detail.tsx` | 我也想上架 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |
| `artifacts/ai-jie-dan/src/pages/services/index.tsx` | 去发布我的服务包 | Button 无 onClick/type/disabled，且未包在 <Link> 内 | 加 onClick handler 或包 <Link>，或改 disabled 并说明原因 |

## 启发式说明

- 仅扫描静态文本，不能 100% 准确。可能误报：通过组件 wrapper 间接绑定 onClick 的；通过 react-hook-form handleSubmit 绑定的。
- 不会扫到通过 ContactButton / EditButton 等组件封装的合规按钮。
- 危险按钮二次确认检测仅看本文件是否出现 AlertDialog/confirm 关键字，可能漏报。