import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { taskSubmissionsTable, providerApplicationsTable, matchmakingRecordsTable, tasksTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, requireNotMuted, type AuthedRequest } from "../lib/auth";
import { logAdminAction } from "../lib/audit";
import { logActivity } from "../lib/activity";
import { sanitizeOwnedMediaIds } from "./storage";
import { publicPublishLimiter, checkPublishTexts } from "../lib/publish-guard";

const router: IRouter = Router();

// ─── Task Submissions (需登录) ─────────────────────────────────────
router.post("/submissions", requireAuth as any, requireNotMuted as any, publicPublishLimiter, async (req: AuthedRequest, res): Promise<void> => {
  try {
    const body = req.body;
    if (!body.category || !body.title || !body.description) {
      res.status(400).json({ error: "需求分类、标题和描述为必填项" });
      return;
    }
    const risk = checkPublishTexts(body.title, body.description);
    if (!risk.ok) { res.status(400).json({ error: risk.reason }); return; }

    // V8.3-C5.1: 保证金字段处理（与 POST /api/tasks 一致；depositAmount 以分存储）
    const rawNeedDeposit = body.needDeposit === true || body.needDeposit === "true";
    let rawDepositAmount: number | null = null;
    if (rawNeedDeposit) {
      const da = parseInt(String(body.depositAmount ?? "0"), 10);
      if (isNaN(da) || da < 1000) {
        res.status(400).json({ error: "保证金最小为 ¥10（1000 分）" }); return;
      }
      // 不得超过预算上限（预算以元存储，depositAmount 以分存储）
      const budgetCapYuan = body.budgetMax ? parseInt(String(body.budgetMax), 10) : body.budgetFixed ? parseInt(String(body.budgetFixed), 10) : null;
      if (budgetCapYuan && da > budgetCapYuan * 100) {
        res.status(400).json({ error: `保证金不得超过预算上限（¥${budgetCapYuan}）` }); return;
      }
      if (!budgetCapYuan && da > 100000) {
        res.status(400).json({ error: "无预算上限时保证金最大为 ¥1000" }); return;
      }
      rawDepositAmount = da;
    }

    const cleanMediaIds = await sanitizeOwnedMediaIds(body.mediaIds, req.user!.id);

    // V7.0.2: submission + task 主表双写改为单事务，失败整体回滚，避免「已提交但未上广场」脏状态
    const { row, taskRow } = await db.transaction(async (tx) => {
      const [taskRow] = await tx.insert(tasksTable).values({
        publisherId: req.user!.id,
        title: body.title,
        category: body.category,
        description: body.description,
        budgetType: body.budgetType ?? "negotiable",
        budgetMin: body.budgetMin ?? null,
        budgetMax: body.budgetMax ?? null,
        budgetFixed: body.budgetFixed ?? null,
        deadline: body.deadline ?? "面议",
        deliveryDays: (() => {
          const n = Number(body.deliveryDays);
          if (!Number.isFinite(n) || n <= 0) return null;
          return Math.min(365, Math.max(1, Math.floor(n)));
        })(),
        videoType: body.videoType ?? null,
        videoDuration: body.videoDuration ?? null,
        mediaIds: cleanMediaIds,
        isExclusive: body.needExclusive ?? false,
        isCommercial: body.needCommercial ?? false,
        allowNegotiate: body.allowNegotiate ?? true,
        status: "招募中",
        publishMode: body.publishMode ?? "quick",
        // V7.8-D1: 履约保障要求持久化
        guaranteeRequirement: ["none", "suggested", "required"].includes(body.guaranteeRequirement)
          ? body.guaranteeRequirement : "none",
        // V8.3-C5.1: 服务方履约保证金（needDeposit / depositAmount，分）
        needDeposit: rawNeedDeposit,
        depositAmount: rawDepositAmount,
        // V8.3-E1: 匹配标签与服务方类型（与 POST /api/tasks 一致）
        matchTags: Array.isArray(body.matchTags) ? body.matchTags : [],
        recommendedProviderTypes: Array.isArray(body.recommendedProviderTypes) ? body.recommendedProviderTypes : [],
      }).returning();

      const [row] = await tx.insert(taskSubmissionsTable).values({
        userId: req.user!.id,
        category: body.category,
        title: body.title,
        description: body.description,
        budgetType: body.budgetType ?? "negotiable",
        budgetMin: body.budgetMin ?? null,
        budgetMax: body.budgetMax ?? null,
        budgetFixed: body.budgetFixed ?? null,
        deadline: body.deadline ?? null,
        needVideo: body.needVideo ?? false,
        videoDuration: body.videoDuration ?? null,
        videoType: body.videoType ?? null,
        referenceLinks: body.referenceLinks ?? null,
        contactName: body.contactName ?? null,
        contactWechat: body.contactWechat ?? null,
        contactPhone: body.contactPhone ?? null,
        contactEmail: body.contactEmail ?? null,
        allowNegotiate: body.allowNegotiate ?? true,
        needExclusive: body.needExclusive ?? false,
        needCommercial: body.needCommercial ?? false,
        noShowcase: body.noShowcase ?? false,
        mediaIds: cleanMediaIds,
        // V7.0.2: 镜像到 tasks 主表后回填真实 task id
        adminNote: `[V7.0.2 已自动同步到 AI广场 · tasks.id=${taskRow.id}]`,
      }).returning();

      return { row, taskRow };
    });

    await logActivity({
      actorUserId: req.user!.id,
      action: "task.publish",
      targetType: "task",
      targetId: taskRow.id,
      note: `${body.category} · ${String(body.title).slice(0, 40)}（submission #${row.id}）`,
    });

    res.status(201).json({ ...row, taskId: taskRow.id, taskStatus: taskRow.status });
  } catch (e) {
    req.log.error(e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// ─── Provider Applications (需登录) ────────────────────────────
router.post("/provider-applications", requireAuth as any, requireNotMuted as any, publicPublishLimiter, async (req: AuthedRequest, res): Promise<void> => {
  try {
    const body = req.body;
    if (!body.nickname || !body.portfolioLinks) {
      res.status(400).json({ error: "昵称和作品链接为必填项" });
      return;
    }
    const riskCheck = checkPublishTexts(body.nickname, body.selfIntro, body.aiTools);
    if (!riskCheck.ok) { res.status(400).json({ error: riskCheck.reason }); return; }
    // V6.6.6: 一人一名片——已存在时引导编辑，避免重复创建
    const existed = await db.select().from(providerApplicationsTable)
      .where(eq(providerApplicationsTable.userId, req.user!.id));
    if (existed.length > 0) {
      res.status(409).json({ error: "你已有接单名片，请前往编辑", existingId: existed[0].id });
      return;
    }
    const acceptStatus = ["open", "limited", "busy"].includes(body.acceptStatus) ? body.acceptStatus : "open";
    const [row] = await db.insert(providerApplicationsTable).values({
      userId: req.user!.id,
      nickname: body.nickname,
      teamOrIndividual: body.teamOrIndividual ?? "individual",
      expertise: body.expertise ?? [],
      aiTools: body.aiTools ?? "",
      portfolioLinks: body.portfolioLinks,
      taskTypes: body.taskTypes ?? [],
      priceMin: body.priceMin ?? null,
      priceMax: body.priceMax ?? null,
      supportVideo: body.supportVideo ?? false,
      supportLongVideo: body.supportLongVideo ?? false,
      supportPhased: body.supportPhased ?? false,
      contactWechat: body.contactWechat ?? null,
      contactPhone: body.contactPhone ?? null,
      contactEmail: body.contactEmail ?? null,
      willingDeposit: body.willingDeposit ?? false,
      selfIntro: body.selfIntro ?? null,
      skills: Array.isArray(body.skills) ? body.skills : [],
      acceptStatus,
      mediaIds: await sanitizeOwnedMediaIds(body.mediaIds, req.user!.id),
    }).returning();
    await logActivity({
      actorUserId: req.user!.id,
      action: "provider_application.submit",
      targetType: "provider_application",
      targetId: row.id,
      note: `提交接单名片：${row.nickname}`,
    });
    res.status(201).json(row);
  } catch (e) {
    req.log.error(e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// ─── Admin: 查看需求提交列表 ────────────────────────────────────────────────
router.get("/submissions/mine", requireAuth as any, async (req: AuthedRequest, res): Promise<void> => {
  const items = await db.select().from(taskSubmissionsTable)
    .where(eq(taskSubmissionsTable.userId, req.user!.id))
    .orderBy(desc(taskSubmissionsTable.createdAt));
  // V7.6-B5: 让前端卡片可跳详情页。优先解析 adminNote 中的 `tasks.id=N`（事务双写时写入）；
  // 若 adminNote 被管理员覆盖或历史数据无标记，则按 publisherId + title + createdAt 近似匹配兜底。
  // 注：不改 DB schema，纯运行时映射。
  const myTasks = await db.select().from(tasksTable)
    .where(eq(tasksTable.publisherId, req.user!.id));
  const enriched = items.map((it: any) => {
    let taskId: number | null = null;
    if (typeof it.adminNote === "string") {
      const m = it.adminNote.match(/tasks\.id\s*=\s*(\d+)/);
      if (m) taskId = parseInt(m[1], 10);
    }
    if (!taskId) {
      // 兜底：找发布者一致 + 标题一致 + 创建时间在 ±10 秒内的任务
      const subTime = it.createdAt instanceof Date ? it.createdAt.getTime() : new Date(it.createdAt).getTime();
      const match = myTasks
        .filter((t: any) => t.title === it.title)
        .map((t: any) => ({ t, diff: Math.abs(new Date(t.createdAt).getTime() - subTime) }))
        .filter(x => x.diff <= 10_000)
        .sort((a, b) => a.diff - b.diff)[0];
      if (match) taskId = match.t.id;
    }
    const matchedTask = taskId ? myTasks.find((t: any) => t.id === taskId) : null;
    return {
      ...it,
      taskId,
      taskIsDeleted: matchedTask?.isDeleted ?? false,
      taskIsHidden: matchedTask?.isHidden ?? false,
      taskIsClosed: matchedTask?.isClosed ?? false,
    };
  });
  res.json(enriched);
});

router.get("/admin/submissions", async (req, res): Promise<void> => {
  const { status, includeHidden } = req.query;
  let items = await db.select().from(taskSubmissionsTable).orderBy(desc(taskSubmissionsTable.createdAt));
  if (status && typeof status === "string" && status !== "全部") {
    items = items.filter(i => i.status === status);
  }
  if (includeHidden !== "1") {
    items = items.filter(i => !i.isHidden);
  }
  res.json(items);
});

router.patch("/admin/submissions/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const {
    status, adminNote, isHidden,
    isHomeRecommended, isHotDirection, isOfficialExample, isFeatured, isToolRescue,
    audienceTag, operatorNote,
  } = req.body;
  const patch: any = {};
  const actions: string[] = [];
  if (status !== undefined) { patch.status = status; actions.push(`状态→${status}`); }
  if (adminNote !== undefined) { patch.adminNote = adminNote; actions.push("更新备注"); }
  if (isHidden !== undefined) { patch.isHidden = !!isHidden; actions.push(isHidden ? "隐藏" : "恢复"); }
  // V5.8 运营推荐字段
  if (isHomeRecommended !== undefined) { patch.isHomeRecommended = !!isHomeRecommended; actions.push(isHomeRecommended ? "+首页推荐" : "-首页推荐"); }
  if (isHotDirection !== undefined) { patch.isHotDirection = !!isHotDirection; actions.push(isHotDirection ? "+热门方向" : "-热门方向"); }
  if (isOfficialExample !== undefined) { patch.isOfficialExample = !!isOfficialExample; actions.push(isOfficialExample ? "+官方示例" : "-官方示例"); }
  if (isFeatured !== undefined) { patch.isFeatured = !!isFeatured; actions.push(isFeatured ? "+精选需求" : "-精选需求"); }
  if (isToolRescue !== undefined) { patch.isToolRescue = !!isToolRescue; actions.push(isToolRescue ? "+工具急救" : "-工具急救"); }
  if (audienceTag !== undefined) { patch.audienceTag = audienceTag || null; actions.push(`人群→${audienceTag || "无"}`); }
  if (operatorNote !== undefined) { patch.operatorNote = operatorNote; actions.push("更新运营备注"); }
  const [row] = await db.update(taskSubmissionsTable)
    .set(patch)
    .where(eq(taskSubmissionsTable.id, id))
    .returning();
  await logAdminAction(req, "submission.update", "task_submission", id, actions.join(" · ") || null);
  res.json(row);
});

// ─── Admin: 查看服务方入驻申请 ───────────────────────────────────────────────
router.get("/admin/provider-applications", async (req, res): Promise<void> => {
  const { status } = req.query;
  let items = await db.select().from(providerApplicationsTable).orderBy(desc(providerApplicationsTable.createdAt));
  if (status && typeof status === "string") {
    items = items.filter(i => i.status === status);
  }
  res.json(items);
});

router.patch("/admin/provider-applications/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const { status, adminNote } = req.body;
  const [row] = await db.update(providerApplicationsTable)
    .set({ status, adminNote })
    .where(eq(providerApplicationsTable.id, id))
    .returning();
  await logAdminAction(req, "provider_application.update", "provider_application", id, status ? `状态→${status}` : null);
  res.json(row);
});

// ─── Admin: 人工撮合记录 ─────────────────────────────────────────────────────
router.get("/admin/matchmaking", async (_req, res): Promise<void> => {
  const items = await db.select().from(matchmakingRecordsTable).orderBy(desc(matchmakingRecordsTable.createdAt));
  res.json(items);
});

router.post("/admin/matchmaking", async (req: AuthedRequest, res): Promise<void> => {
  const { submissionId, providerId, note, contactStatus } = req.body;
  const [row] = await db.insert(matchmakingRecordsTable).values({
    submissionId: submissionId ?? null,
    providerId: providerId ?? null,
    note: note ?? null,
    contactStatus: contactStatus ?? "未联系",
    adminId: req.user!.id,
  }).returning();
  await logAdminAction(req, "matchmaking.create", "matchmaking", row.id, `提交#${submissionId} ↔ 服务方#${providerId}`);
  res.status(201).json(row);
});

router.patch("/admin/matchmaking/:id", async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  const { contactStatus, result } = req.body;
  const [row] = await db.update(matchmakingRecordsTable)
    .set({ contactStatus, result })
    .where(eq(matchmakingRecordsTable.id, id))
    .returning();
  await logAdminAction(req, "matchmaking.update", "matchmaking", id, contactStatus || result || null);
  res.json(row);
});

export default router;
