import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sendTransactionEmail, getBaseUrl } from "./email.js";
import { logger } from "./logger.js";

export type NotifyType =
  | "message.new"
  | "message.quote"
  | "message.stage_plan"
  | "message.remote_assist"
  | "message.confirm_quote"
  | "message.confirm_stage_plan"
  | "order"
  | "report"
  | "review";

export interface NotifyInput {
  userId: number;
  type: NotifyType;
  title: string;
  content: string;
  relatedId?: number | null;
  relatedType?: string | null;
}

export interface EmailOpts {
  subject: string;
  title: string;
  body: string;
  ctaPath: string;
  ctaText?: string;
}

export async function createNotification(input: NotifyInput): Promise<void> {
  try {
    await db.insert(notificationsTable).values({
      userId: input.userId,
      type: input.type,
      title: input.title,
      content: input.content,
      relatedId: input.relatedId ?? null,
      relatedType: input.relatedType ?? null,
      isRead: false,
    });
  } catch (e) {
    logger.error({ err: e }, "[notify] createNotification failed");
  }
}

/**
 * 创建站内通知 + 异步发送邮件（fire-and-forget）。
 * 邮件发送失败不影响主流程，失败写 logger。
 */
export async function notifyWithEmail(input: NotifyInput, emailOpts?: EmailOpts): Promise<void> {
  await createNotification(input);
  if (emailOpts) {
    setImmediate(() => {
      _sendEmailToUser(input.userId, emailOpts).catch((e) => {
        logger.error({ err: e, userId: input.userId }, "notifyWithEmail: unexpected dispatch error");
      });
    });
  }
}

/**
 * 仅发邮件（fire-and-forget），不写站内通知。
 * 用于已在事务内插入 notificationsTable 的场景，事务外补发邮件。
 */
export function sendNotificationEmail(userId: number, opts: EmailOpts): void {
  setImmediate(() => {
    _sendEmailToUser(userId, opts).catch((e) => {
      logger.error({ err: e, userId }, "sendNotificationEmail: unexpected dispatch error");
    });
  });
}

async function _sendEmailToUser(userId: number, opts: EmailOpts): Promise<void> {
  try {
    const [user] = await db
      .select({ email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, userId));
    if (!user?.email) return;
    const ctaUrl = `${getBaseUrl()}${opts.ctaPath}`;
    const result = await sendTransactionEmail(
      user.email,
      opts.subject,
      opts.title,
      opts.body,
      ctaUrl,
      opts.ctaText ?? "查看详情",
    );
    if (!result.ok) {
      logger.warn({ userId, subject: opts.subject, error: result.error }, "Transaction email failed (non-fatal)");
    }
  } catch (e) {
    logger.error({ err: e, userId }, "_sendEmailToUser: unexpected error");
  }
}
