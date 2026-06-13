import { db, userActivityLogsTable } from "@workspace/db";

export interface ActivityInput {
  actorUserId: number;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId?: number | null;
  relatedTaskId?: number | null;
  relatedApplicationId?: number | null;
  relatedOrderIntentId?: number | null;
  note?: string | null;
}

export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await db.insert(userActivityLogsTable).values({
      actorUserId: input.actorUserId,
      actorRole: input.actorRole ?? "user",
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      relatedTaskId: input.relatedTaskId ?? null,
      relatedApplicationId: input.relatedApplicationId ?? null,
      relatedOrderIntentId: input.relatedOrderIntentId ?? null,
      note: input.note ?? null,
    });
  } catch (e) {
    // Activity log failures must never break the main operation
    console.error("[activity log failed]", e);
  }
}
