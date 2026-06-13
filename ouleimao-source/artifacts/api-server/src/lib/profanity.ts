import { db, profanityWordsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

let cache: { words: { word: string; severity: string }[]; loadedAt: number } | null = null;
const CACHE_MS = 60 * 1000;

export async function getProfanityWords() {
  const now = Date.now();
  if (cache && now - cache.loadedAt < CACHE_MS) return cache.words;
  const rows = await db.select().from(profanityWordsTable).where(eq(profanityWordsTable.enabled, true));
  cache = { words: rows.map(r => ({ word: r.word, severity: r.severity })), loadedAt: now };
  return cache.words;
}

export function clearProfanityCache() { cache = null; }

const PHONE_RE = /(?<!\d)(1[3-9]\d{9}|\d{3}-\d{4}-\d{4}|\d{3}\s\d{4}\s\d{4})(?!\d)/g;
const QQ_RE = /(?<![a-zA-Z0-9])([1-9]\d{4,11})(?![a-zA-Z0-9])/g;

export interface RiskResult {
  riskLevel: "none" | "low" | "medium" | "high";
  matched: string[];
  warnings: string[];
}

export async function checkRisk(text: string): Promise<RiskResult> {
  if (!text) return { riskLevel: "none", matched: [], warnings: [] };
  const words = await getProfanityWords();
  const matched: string[] = [];
  const warnings: string[] = [];
  let highestSeverity = 0;
  const sevMap: Record<string, number> = { low: 1, medium: 2, high: 3 };

  const lower = text.toLowerCase();
  for (const w of words) {
    if (lower.includes(w.word.toLowerCase())) {
      matched.push(w.word);
      const s = sevMap[w.severity] || 1;
      if (s > highestSeverity) highestSeverity = s;
    }
  }

  if (PHONE_RE.test(text)) { matched.push("手机号"); highestSeverity = Math.max(highestSeverity, 3); }
  if (QQ_RE.test(text)) {
    const qqMatches = text.match(QQ_RE);
    if (qqMatches && qqMatches.some(m => m.length >= 5 && m.length <= 12)) {
      matched.push("QQ号");
      highestSeverity = Math.max(highestSeverity, 2);
    }
  }

  if (matched.length > 0) {
    warnings.push("请勿私下交易，脱离平台交易将无法获得资金保障、仲裁和售后支持。");
  }

  const level: RiskResult["riskLevel"] = highestSeverity === 0 ? "none" : highestSeverity === 1 ? "low" : highestSeverity === 2 ? "medium" : "high";
  return { riskLevel: level, matched, warnings };
}
