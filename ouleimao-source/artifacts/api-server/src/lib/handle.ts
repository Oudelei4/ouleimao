import { db, usersTable } from "@workspace/db";
import { sql } from "drizzle-orm";

// V7.4-A: 为新注册用户生成下一个 jd##### 接单号
// 通过 SELECT MAX + 多次重试 + 时间戳兜底，DB unique 索引仍是最终保证
export async function nextHandle(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const result: any = await db.execute(sql`
      SELECT COALESCE(MAX(CAST(SUBSTRING(handle FROM 3) AS INT)), 0)::int AS m
      FROM ${usersTable}
      WHERE handle ~ '^jd[0-9]+$'
    `);
    const row = Array.isArray(result) ? result[0] : result?.rows?.[0];
    const maxN = Number(row?.m ?? 0) || 0;
    const next = maxN + 1 + attempt;
    const candidate = `jd${String(next).padStart(5, "0")}`;
    const checkRes: any = await db.execute(sql`
      SELECT 1 AS ok FROM ${usersTable} WHERE handle = ${candidate} LIMIT 1
    `);
    const exists = Array.isArray(checkRes) ? checkRes[0] : checkRes?.rows?.[0];
    if (!exists) return candidate;
  }
  // 兜底：使用毫秒级时间戳后 8 位（极小概率冲突时由 DB unique 拒绝触发上层 500，可重试注册）
  return `jd${Date.now().toString().slice(-8)}`;
}
