import { db, auditLogsTable } from "@workspace/db";
import type { AuthedRequest } from "./auth";

export async function logAdminAction(
  req: AuthedRequest,
  action: string,
  targetType: string,
  targetId: number | string,
  note?: string | null,
  opts?: {
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    reason?: string | null;
  },
): Promise<void> {
  try {
    const adminId = req.user?.id;
    if (!adminId) return;
    const tid = typeof targetId === "string" ? parseInt(targetId, 10) || 0 : targetId;
    await db.insert(auditLogsTable).values({
      adminId,
      action,
      targetType,
      targetId: tid,
      note: note ?? null,
      reason: opts?.reason ?? null,
      beforeSnapshot: opts?.before ?? null,
      afterSnapshot: opts?.after ?? null,
    });
  } catch (e) {
    req.log?.error?.({ err: e }, "audit log failed");
  }
}
