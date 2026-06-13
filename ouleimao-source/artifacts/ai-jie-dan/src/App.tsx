import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MainLayout } from "@/components/layout/MainLayout";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { AuthProvider } from "@/lib/auth";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { PageViewReporter } from "@/components/PageViewReporter";

// ---------- Public pages ----------
const Home = lazy(() => import("@/pages/home"));
const Tasks = lazy(() => import("@/pages/tasks/index"));
const VideoTasks = lazy(() => import("@/pages/tasks/video"));
const TaskDetail = lazy(() => import("@/pages/tasks/detail"));
const Join = lazy(() => import("@/pages/join"));
const Circle = lazy(() => import("@/pages/circle"));
const CircleDetail = lazy(() => import("@/pages/circle-detail"));
const WorksIndex = lazy(() => import("@/pages/works/index"));
const WorksDetail = lazy(() => import("@/pages/works/detail"));
const CreatorsList = lazy(() => import("@/pages/creators/index"));
const CreatorDetail = lazy(() => import("@/pages/creators/detail"));
const ServicesIndex = lazy(() => import("@/pages/services/index"));
const ServiceDetail = lazy(() => import("@/pages/services/detail"));
const AiResources = lazy(() => import("@/pages/ai-resources"));
const ResourceDetail = lazy(() => import("@/pages/resources/detail"));
const LocalBusiness = lazy(() => import("@/pages/local-business"));
const Imagination = lazy(() => import("@/pages/imagination"));
const CreatorBoost = lazy(() => import("@/pages/creator-boost"));
const UseCaseDetail = lazy(() => import("@/pages/use-cases/detail"));
const Guide = lazy(() => import("@/pages/guide"));
const Rules = lazy(() => import("@/pages/rules"));
const Terms = lazy(() => import("@/pages/terms"));
const Privacy = lazy(() => import("@/pages/privacy"));
const Beta = lazy(() => import("@/pages/beta"));
const Support = lazy(() => import("@/pages/support"));
const Feedback = lazy(() => import("@/pages/feedback"));
const Report = lazy(() => import("@/pages/report"));
const Contact = lazy(() => import("@/pages/contact"));
const Profile = lazy(() => import("@/pages/profile"));
const Login = lazy(() => import("@/pages/login"));
const ForgotPassword = lazy(() => import("@/pages/forgot-password"));
const NotFound = lazy(() => import("@/pages/not-found"));

// ---------- Authenticated / user pages ----------
const Publish = lazy(() => import("@/pages/publish"));
const Messages = lazy(() => import("@/pages/messages/index"));
const MessageDetail = lazy(() => import("@/pages/messages/detail"));
const My = lazy(() => import("@/pages/my/index"));
const MyOrders = lazy(() => import("@/pages/my/orders"));
const MyTasks = lazy(() => import("@/pages/my/tasks"));
const Wallet = lazy(() => import("@/pages/my/wallet"));
const MyPaymentOrders = lazy(() => import("@/pages/my/payment-orders"));
const MySubmissions = lazy(() => import("@/pages/my/submissions"));
const MyIntents = lazy(() => import("@/pages/my/intents"));
const MySettings = lazy(() => import("@/pages/my/settings"));
const MyEdit = lazy(() => import("@/pages/my/edit"));
const MyServices = lazy(() => import("@/pages/my/services"));
const MyContent = lazy(() => import("@/pages/my/content"));
const MySecurity = lazy(() => import("@/pages/my/security"));
const MyFollows = lazy(() => import("@/pages/my/follows"));
const MyReports = lazy(() => import("@/pages/my/reports"));
const MyPayoutAccount = lazy(() => import("@/pages/my/payout-account"));
const MySettlements = lazy(() => import("@/pages/my/settlements"));
const MyDeposits = lazy(() => import("@/pages/my/deposits"));
const MyCapabilities = lazy(() => import("@/pages/my/capabilities"));
const MyMatchedTasks = lazy(() => import("@/pages/my/matched-tasks"));
const MyResources = lazy(() => import("@/pages/my/resources"));
const MySupport = lazy(() => import("@/pages/my/support"));
const MyInteractions = lazy(() => import("@/pages/my/interactions"));
const MySubMerchant = lazy(() => import("@/pages/my/sub-merchant"));
const Notifications = lazy(() => import("@/pages/notifications"));
const OrderDetail = lazy(() => import("@/pages/orders/payment-detail"));
const OrderPayPage = lazy(() => import("@/pages/orders/payment"));
const PayResultPage = lazy(() => import("@/pages/orders/pay-result"));
const OrderRefundPage = lazy(() => import("@/pages/orders/refund"));
const OrderIntentDetail = lazy(() => import("@/pages/order-intents/detail"));
const WorksPost = lazy(() => import("@/pages/works/post"));
const CardPost = lazy(() => import("@/pages/cards/post"));
const CardEdit = lazy(() => import("@/pages/cards/edit"));
const TaskEdit = lazy(() => import("@/pages/tasks/edit"));
const ServiceEdit = lazy(() => import("@/pages/services/edit"));
const ResourceEdit = lazy(() => import("@/pages/resources/edit"));
const ResourcePost = lazy(() => import("@/pages/resources/post"));
const SupportContact = lazy(() => import("@/pages/support/contact"));
const QaMobileChecklist = lazy(() => import("@/pages/qa-mobile-checklist"));
const StyleColor = lazy(() => import("@/pages/style-color"));

// ---------- Admin pages ----------
const AdminBootstrap = lazy(() => import("@/pages/admin-bootstrap"));
const AdminComingSoon = lazy(() => import("@/pages/admin/coming-soon"));
const Dashboard = lazy(() => import("@/pages/admin/dashboard"));
const AdminUsers = lazy(() => import("@/pages/admin/users"));
const AdminTasks = lazy(() => import("@/pages/admin/tasks"));
const AdminOrders = lazy(() => import("@/pages/admin/orders"));
const AdminFinance = lazy(() => import("@/pages/admin/finance"));
const AdminDeposits = lazy(() => import("@/pages/admin/deposits"));
const AdminWithdrawals = lazy(() => import("@/pages/admin/withdrawals"));
const AdminArbitrations = lazy(() => import("@/pages/admin/arbitrations"));
const AdminReports = lazy(() => import("@/pages/admin/reports"));
const AdminNotifications = lazy(() => import("@/pages/admin/notifications-admin"));
const AdminContent = lazy(() => import("@/pages/admin/content"));
const AdminRisk = lazy(() => import("@/pages/admin/risk"));
const AdminCategories = lazy(() => import("@/pages/admin/categories"));
const AdminSettings = lazy(() => import("@/pages/admin/settings"));
const AdminLogs = lazy(() => import("@/pages/admin/logs"));
const AdminAdmins = lazy(() => import("@/pages/admin/admins"));
const AdminSubmissions = lazy(() => import("@/pages/admin/submissions"));
const AdminPayoutAccounts = lazy(() => import("@/pages/admin/payout-accounts"));
const AdminProviders = lazy(() => import("@/pages/admin/providers"));
const AdminMatchmaking = lazy(() => import("@/pages/admin/matchmaking"));
const AdminPosts = lazy(() => import("@/pages/admin/posts"));
const AdminProfanity = lazy(() => import("@/pages/admin/profanity"));
const AdminLeads = lazy(() => import("@/pages/admin/leads"));
const AdminFeedbacks = lazy(() => import("@/pages/admin/feedbacks"));
const AdminServices = lazy(() => import("@/pages/admin/services"));
const AdminResources = lazy(() => import("@/pages/admin/resources"));
const AdminCreatorBoost = lazy(() => import("@/pages/admin/creator-boost"));
const AdminSupportTickets = lazy(() => import("@/pages/admin/support-tickets"));
const AdminPaymentOrders = lazy(() => import("@/pages/admin/payment-orders"));
const AdminPaymentSettings = lazy(() => import("@/pages/admin/payment-settings"));
const AdminBusinessCert = lazy(() => import("@/pages/admin/business-cert"));
const AdminInbox = lazy(() => import("@/pages/admin/inbox"));
const AdminDataGovernance = lazy(() => import("@/pages/admin/data-governance"));
const AdminGuide = lazy(() => import("@/pages/admin/guide"));
const AdminAnalytics = lazy(() => import("@/pages/admin/analytics"));
const AdminSystem = lazy(() => import("@/pages/admin/system"));
const AdminAuditLogs = lazy(() => import("@/pages/admin/audit-logs"));
const AdminRiskLogs = lazy(() => import("@/pages/admin/risk-logs"));
const AdminContentReviews = lazy(() => import("@/pages/admin/content-reviews"));
const AdminComments = lazy(() => import("@/pages/admin/comments"));
const AdminMedia = lazy(() => import("@/pages/admin/media"));
const AdminMediaReviews = lazy(() => import("@/pages/admin/media-reviews"));
const AdminAnnouncements = lazy(() => import("@/pages/admin/announcements"));
const AdminSettlements = lazy(() => import("@/pages/admin/settlements"));
const AdminSubMerchants = lazy(() => import("@/pages/admin/sub-merchants"));

const queryClient = new QueryClient();

function AdminPathFix({ rest }: { rest: string }) {
  const [, navigate] = useLocation();
  useEffect(() => { navigate(`/admin/${rest}`, { replace: true }); }, [rest, navigate]);
  return null;
}

function Router() {
  return (
    <Suspense fallback={null}>
      <Switch>
        {/* Admin Routes */}
        <Route path="/admin" nest>
          <AdminLayout>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/inbox" component={AdminInbox} />
              <Route path="/analytics" component={AdminAnalytics} />
              <Route path="/system" component={AdminSystem} />
              <Route path="/audit-logs" component={AdminAuditLogs} />
              <Route path="/risk-logs" component={AdminRiskLogs} />
              <Route path="/content-reviews" component={AdminContentReviews} />
              <Route path="/comments" component={AdminComments} />
              <Route path="/media" component={AdminMedia} />
              <Route path="/media-reviews" component={AdminMediaReviews} />
              <Route path="/announcements" component={AdminAnnouncements} />
              <Route path="/transactions" component={AdminFinance} />
              <Route path="/data-governance" component={AdminDataGovernance} />
              <Route path="/guide" component={AdminGuide} />
              <Route path="/submissions" component={AdminSubmissions} />
              <Route path="/providers" component={AdminProviders} />
              <Route path="/matchmaking" component={AdminMatchmaking} />
              <Route path="/leads" component={AdminLeads} />
              <Route path="/feedbacks" component={AdminFeedbacks} />
              <Route path="/services" component={AdminServices} />
              <Route path="/resources" component={AdminResources} />
              <Route path="/creator-boost" component={AdminCreatorBoost} />
              <Route path="/support-tickets" component={AdminSupportTickets} />
              <Route path="/users" component={AdminUsers} />
              <Route path="/tasks" component={AdminTasks} />
              <Route path="/orders" component={AdminOrders} />
              <Route path="/payment-orders" component={AdminPaymentOrders} />
              <Route path="/payment-settings" component={AdminPaymentSettings} />
              <Route path="/finance" component={AdminFinance} />
              <Route path="/deposits" component={AdminDeposits} />
              <Route path="/withdrawals" component={AdminWithdrawals} />
              <Route path="/arbitrations" component={AdminArbitrations} />
              <Route path="/reports" component={AdminReports} />
              <Route path="/settlements" component={AdminSettlements} />
              <Route path="/sub-merchants" component={AdminSubMerchants} />
              <Route path="/payout-accounts" component={AdminPayoutAccounts} />
              <Route path="/notifications" component={AdminNotifications} />
              <Route path="/content" component={AdminContent} />
              <Route path="/risk" component={AdminRisk} />
              <Route path="/posts" component={AdminPosts} />
              <Route path="/profanity" component={AdminProfanity} />
              <Route path="/categories" component={AdminCategories} />
              <Route path="/settings" component={AdminSettings} />
              <Route path="/logs" component={AdminLogs} />
              <Route path="/admins" component={AdminAdmins} />
              <Route path="/business-cert" component={AdminBusinessCert} />
              <Route component={NotFound} />
            </Switch>
          </AdminLayout>
        </Route>

        {/* Login + Super-admin bootstrap (no layout) */}
        <Route path="/login" component={Login} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/admin/bootstrap" component={AdminBootstrap} />

        {/* Compat: legacy /admin/admin/* paths redirect to /admin/* */}
        <Route path="/admin/admin/:rest*">
          {(p: any) => <AdminPathFix rest={p?.rest ?? ""} />}
        </Route>

        {/* Founder alias - same gated AdminLayout, just an obscure URL */}
        <Route path="/founder" nest>
          <AdminLayout>
            <Switch><Route path="/" component={Dashboard} /><Route component={NotFound} /></Switch>
          </AdminLayout>
        </Route>

        {/* Style sandbox (independent, no MainLayout, does not affect production pages) */}
        <Route path="/style-color" component={StyleColor} />

        {/* Frontend Routes */}
        <Route>
          <MainLayout>
            <AnnouncementBanner />
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/tasks" component={Tasks} />
              <Route path="/tasks/video" component={VideoTasks} />
              <Route path="/tasks/:id/edit" component={TaskEdit} />
              <Route path="/tasks/:id" component={TaskDetail} />
              <Route path="/publish" component={Publish} />
              <Route path="/join" component={Join} />
              <Route path="/local-business" component={LocalBusiness} />
              <Route path="/circle" component={Circle} />
              <Route path="/circle/post" component={Circle} />
              <Route path="/circle/:id" component={CircleDetail} />
              <Route path="/circle/posts/:id" component={CircleDetail} />
              <Route path="/my/interactions" component={MyInteractions} />
              <Route path="/works/post" component={WorksPost} />
              <Route path="/works/:id" component={WorksDetail} />
              <Route path="/works" component={WorksIndex} />
              <Route path="/cards/post" component={CardPost} />
              <Route path="/cards/edit" component={CardEdit} />
              <Route path="/my/card" component={CardEdit} />
              <Route path="/cards"><Redirect to="/creators" /></Route>
              <Route path="/cards/:id"><Redirect to="/creators" /></Route>
              <Route path="/creators" component={CreatorsList} />
              <Route path="/creators/:id" component={CreatorDetail} />
              <Route path="/order-intents/:id" component={OrderIntentDetail} />
              <Route path="/messages" component={Messages} />
              <Route path="/messages/:id" component={MessageDetail} />
              <Route path="/profile/:id" component={Profile} />
              <Route path="/my" component={My} />
              <Route path="/my/orders" component={MyOrders} />
              <Route path="/my/payment-orders" component={MyPaymentOrders} />
              <Route path="/my/tasks" component={MyTasks} />
              <Route path="/my/support" component={MySupport} />
              <Route path="/support/contact" component={SupportContact} />
              <Route path="/contact" component={Contact} />
              <Route path="/my/submissions" component={MySubmissions} />
              <Route path="/my/intents" component={MyIntents} />
              <Route path="/my/wallet" component={Wallet} />
              <Route path="/my/settings" component={MySettings} />
              <Route path="/my/edit" component={MyEdit} />
              <Route path="/my/services" component={MyServices} />
              <Route path="/my/content" component={MyContent} />
              <Route path="/my/security" component={MySecurity} />
              <Route path="/my/follows" component={MyFollows} />
              <Route path="/my/reports" component={MyReports} />
              <Route path="/my/payout-account" component={MyPayoutAccount} />
              <Route path="/my/settlements" component={MySettlements} />
              <Route path="/my/deposits" component={MyDeposits} />
              <Route path="/my/capabilities" component={MyCapabilities} />
              <Route path="/my/sub-merchant" component={MySubMerchant} />
              <Route path="/my/matched-tasks" component={MyMatchedTasks} />
              <Route path="/services" component={ServicesIndex} />
              <Route path="/services/:id/edit" component={ServiceEdit} />
              <Route path="/services/:id" component={ServiceDetail} />
              <Route path="/imagination" component={Imagination} />
              {/* V8.2-B1.1: /one-yuan 统一跳转 /resources */}
              <Route path="/one-yuan"><Redirect to="/resources" /></Route>
              <Route path="/one-yuan/post"><Redirect to="/resources" /></Route>
              <Route path="/one-yuan/:id"><Redirect to="/resources" /></Route>
              <Route path="/resources" component={AiResources} />
              <Route path="/resources/post" component={ResourcePost} />
              <Route path="/resources/:id/edit" component={ResourceEdit} />
              <Route path="/resources/:id" component={ResourceDetail} />
              <Route path="/my/resources" component={MyResources} />
              <Route path="/creator-boost" component={CreatorBoost} />
              <Route path="/use-cases/:topic" component={UseCaseDetail} />
              <Route path="/orders/pay-result" component={PayResultPage} />
              <Route path="/orders/:id/pay" component={OrderPayPage} />
              <Route path="/orders/:id/refund" component={OrderRefundPage} />
              <Route path="/orders/:id" component={OrderDetail} />
              {/* V7.8-L: 友好路径别名 */}
              <Route path="/platform-rules"><Redirect to="/rules" /></Route>
              <Route path="/payment-guide"><Redirect to="/rules/payment" /></Route>
              <Route path="/dispute-guide"><Redirect to="/rules/dispute" /></Route>
              <Route path="/guide" component={Guide} />
              <Route path="/rules" component={Rules} />
              <Route path="/rules/:topic" component={Rules} />
              <Route path="/beta" component={Beta} />
              <Route path="/terms" component={Terms} />
              <Route path="/privacy" component={Privacy} />
              <Route path="/qa/mobile-checklist" component={QaMobileChecklist} />
              <Route path="/support" component={Support} />
              <Route path="/feedback" component={Feedback} />
              <Route path="/report" component={Report} />
              <Route path="/notifications" component={Notifications} />
              <Route component={NotFound} />
            </Switch>
          </MainLayout>
        </Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <PageViewReporter />
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
