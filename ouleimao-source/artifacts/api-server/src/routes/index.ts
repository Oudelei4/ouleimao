import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import tasksRouter from "./tasks";
import applicationsRouter from "./applications";
import ordersRouter from "./orders";
import messagesRouter from "./messages";
import walletRouter from "./wallet";
import notificationsRouter from "./notifications";
import reportsRouter from "./reports";
import adminRouter from "./admin";
import submissionsRouter from "./submissions";
import authRouter from "./auth";
import circleRouter from "./circle";
import circleInteractionsRouter from "./circle-interactions";
import adminModRouter from "./admin-mod";
import worksShowcaseRouter from "./works-showcase";
import homeRouter from "./home";
import orderIntentsRouter from "./order-intents";
import creatorsRouter from "./creators";
import adminLeadsRouter from "./admin-leads";
import feedbacksRouter from "./feedbacks";
import systemRouter from "./system";
import servicesRouter from "./services";
import resourcesRouter from "./resources";
import adminServicesRouter from "./admin-services";
import adminResourcesRouter from "./admin-resources";
import storageRouter from "./storage";
import creatorBoostRouter from "./creator-boost";
import supportRouter from "./support";
import adminBootstrapRouter from "./admin-bootstrap";
import adminFounderRouter from "./admin-founder";
import adminDataGovernanceRouter from "./admin-data-governance";
import adminV72Router from "./admin-v72";
import analyticsRouter from "./analytics";
import announcementsRouter from "./announcements";
import paymentOrdersRouter from "./payment-orders";
import paymentMiscRouter from "./payment-misc";
import followsRouter from "./follows";
import adminExtrasRouter from "./admin-extras";
import adminContentRouter from "./admin-content";
import adminMediaReviewsRouter from "./admin-media-reviews";
import adminSettlementsRouter from "./admin-settlements";
import adminOpsDashboardRouter from "./admin-ops-dashboard";
import reviewsRouter from "./reviews";
import payoutRouter from "./payout";
import oauthRouter from "./oauth";
import devRouter from "./dev-routes";
import categoriesRouter from "./categories";
import capabilitiesRouter from "./capabilities";
import subMerchantRouter from "./sub-merchant";
import adminSubMerchantsRouter from "./admin-sub-merchants";
import publicValidateRouter from "./public-validate";
import { attachUser, requireAdmin } from "../lib/auth";

const IS_DEV = process.env["NODE_ENV"] !== "production";

const router: IRouter = Router();

router.use(attachUser as any);
router.use(publicValidateRouter);
router.use(healthRouter);
router.use(systemRouter);
router.use(storageRouter);
router.use(feedbacksRouter);
router.use(authRouter);
router.use(circleRouter);
router.use(circleInteractionsRouter);
router.use(worksShowcaseRouter);
router.use(homeRouter);
router.use(servicesRouter);
router.use(resourcesRouter);
// V7.1 公开端点：bootstrap（仅在没有 super_admin 时可用，自带 token 校验） + 访客统计
router.use(adminBootstrapRouter);
router.use(analyticsRouter);
// V7.8-A1.1: 公开分类接口（仅返回 isHidden=false 的分类）
router.use(categoriesRouter);
// V7.3: announcements (public /announcements/active + admin /admin/announcements/*)
router.use(announcementsRouter);
// V7.5-A: 真实支付回调占位（公开 — 不做任何状态变更）
router.use(paymentMiscRouter);
// Protect all /api/admin/* endpoints (requires logged-in admin)
router.use("/admin", requireAdmin as any);
router.use(adminV72Router);
router.use(adminFounderRouter);
router.use(adminDataGovernanceRouter);
router.use(adminServicesRouter);
router.use(adminResourcesRouter);
router.use(adminModRouter);
router.use(adminExtrasRouter);
router.use(adminContentRouter);
router.use(adminMediaReviewsRouter);
router.use(adminSettlementsRouter);
router.use(adminOpsDashboardRouter);
router.use(reviewsRouter);
router.use(payoutRouter);
router.use(oauthRouter);
router.use(adminLeadsRouter);
router.use(creatorsRouter);
router.use(orderIntentsRouter);
router.use(paymentOrdersRouter);
router.use(followsRouter);
router.use(usersRouter);
router.use(tasksRouter);
router.use(applicationsRouter);
router.use(ordersRouter);
router.use(messagesRouter);
router.use(walletRouter);
router.use(notificationsRouter);
router.use(reportsRouter);
router.use(adminRouter);
router.use(submissionsRouter);
router.use(creatorBoostRouter);
router.use(supportRouter);
router.use(capabilitiesRouter);
// V8.4-A: 微信平台收付通 — 服务方进件 + 管理员视图（WECHAT_ECOMMERCE_ENABLED=false 时 safe-fail）
router.use(subMerchantRouter);
router.use(adminSubMerchantsRouter);

// DEV only — 不在生产环境注册
if (IS_DEV) router.use(devRouter);

export default router;
