// V8.4-A: 服务方「微信二级商户入驻」页面
// 展示进件状态、多步骤填写引导、签约入口、驳回原因。
// 当 ecommerceEnabled=false 时展示「即将开放」提示，但仍允许填写草稿资料。

import { useState, useEffect } from "react";
import { useLocation } from "wouter";

const SUBJECT_TYPE_LABELS: Record<string, string> = {
  small_micro:    "小微商户（无营业执照）",
  personal:       "个人卖家",
  individual_biz: "个体工商户",
  enterprise:     "企业",
  other:          "其他合法主体",
};

interface MerchantRecord {
  id: number;
  subjectType: string;
  businessName?: string;
  settlementBankName?: string;
  settlementAccountName?: string;
  applymentId?: string;
  applymentState: string;
  applymentStateDesc?: string;
  signState: string;
  signUrl?: string;
  subMchid?: string;
  settlementAccountStatus?: string;
  wechatReviewReason?: string;
  submittedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  lastSyncedAt?: string;
  // derived
  stateLabel: string;
  nextStep: string;
  isFullyApproved: boolean;
  hasLegalName: boolean;
  hasLegalIdNo: boolean;
  hasContactName: boolean;
  hasContactMobile: boolean;
  hasSettlementAccount: boolean;
  ecommerceEnabled: boolean;
}

interface ApiResp {
  ok: boolean;
  merchant: MerchantRecord | null;
  ecommerceEnabled?: boolean;
  stub?: boolean;
  message?: string;
  error?: string;
}

const STATE_BADGE_CLASS: Record<string, string> = {
  draft:                       "badge-default",
  pending_submission:          "badge-warning",
  checking:                    "badge-warning",
  auditing:                    "badge-warning",
  pending_sign:                "badge-info",
  signed:                      "badge-info",
  pending_account_validation:  "badge-info",
  approved:                    "badge-success",
  rejected:                    "badge-danger",
  frozen:                      "badge-danger",
  cancelled:                   "badge-default",
};

export default function MySubMerchant() {
  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [merchant, setMerchant] = useState<MerchantRecord | null>(null);
  const [ecommerceEnabled, setEcommerceEnabled] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // 表单草稿
  const [subjectType, setSubjectType] = useState("individual_biz");
  const [businessName, setBusinessName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [showForm, setShowForm] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    setLoading(true);
    try {
      const resp = await fetch("/api/my/sub-merchant", { credentials: "include" });
      const data: ApiResp = await resp.json();
      if (data.merchant) {
        setMerchant(data.merchant);
        setEcommerceEnabled(data.merchant.ecommerceEnabled ?? false);
        setSubjectType(data.merchant.subjectType);
        setBusinessName(data.merchant.businessName ?? "");
        setBankName(data.merchant.settlementBankName ?? "");
        setAccountName(data.merchant.settlementAccountName ?? "");
      } else {
        setEcommerceEnabled(data.ecommerceEnabled ?? false);
        setShowForm(true);
      }
    } catch {
      setError("加载失败，请刷新重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleSaveDraft() {
    setSaving(true);
    try {
      const resp = await fetch("/api/my/sub-merchant", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectType,
          businessName: businessName || undefined,
          settlementBankName: bankName || undefined,
          settlementAccountName: accountName || undefined,
          // 注意：当前版本不在浏览器端加密敏感字段（未接入字段加密 SDK）
          // 正式接入时在此处调用加密后再传 *Enc 字段
        }),
      });
      const data: ApiResp = await resp.json();
      if (data.ok && data.merchant) {
        setMerchant(data.merchant);
        setShowForm(false);
        showToast("草稿已保存");
      } else {
        showToast(data.error ?? "保存失败");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!confirm("确认提交进件申请？提交后需等待微信审核，资料不可修改。")) return;
    setSaving(true);
    try {
      const resp = await fetch("/api/my/sub-merchant/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data: ApiResp & { stub?: boolean } = await resp.json();
      if (data.ok) {
        showToast(data.stub ? "资料已保存，平台收付通开通后将提交微信审核" : "已提交，请等待微信审核");
        await load();
      } else {
        showToast(data.error ?? "提交失败");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const resp = await fetch("/api/my/sub-merchant/sync", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      if (data.ok && data.synced) {
        showToast("状态已同步");
        await load();
      } else {
        showToast(data.message ?? data.error ?? "同步失败");
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleGetSignUrl() {
    try {
      const resp = await fetch("/api/my/sub-merchant/sign", { credentials: "include" });
      const data = await resp.json();
      if (data.ok && data.signUrl) {
        window.open(data.signUrl, "_blank");
      } else {
        showToast(data.message ?? data.error ?? "无法获取签约链接");
      }
    } catch {
      showToast("获取签约链接失败");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">加载中…</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* 顶部导航 */}
      <div className="flex items-center gap-2 mb-6">
        <button onClick={() => navigate("/my")} className="text-gray-400 hover:text-gray-600 text-sm">← 返回</button>
        <h1 className="text-xl font-bold text-gray-800">微信二级商户认证</h1>
      </div>

      {/* Toast 提示 */}
      {toast && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">{toast}</div>
      )}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">{error}</div>
      )}

      {/* 功能说明 */}
      {!ecommerceEnabled && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <div className="flex items-center gap-2 text-amber-700 font-medium text-sm mb-1">
            ⏳ 平台收付通功能即将开放
          </div>
          <p className="text-sm text-amber-600">
            您可以提前填写资料保存为草稿。平台完成微信服务商资质申请后，您的进件申请将自动提交审核。
          </p>
        </div>
      )}

      {/* 已有记录：显示状态卡片 */}
      {merchant && !showForm && (
        <div className="space-y-4">
          {/* 状态概览 */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-sm text-gray-500 mb-1">进件状态</div>
                <span className={`badge ${STATE_BADGE_CLASS[merchant.applymentState] ?? "badge-default"} text-sm px-3 py-1`}>
                  {merchant.stateLabel}
                </span>
              </div>
              {merchant.isFullyApproved && (
                <div className="text-green-600 text-sm font-medium flex items-center gap-1">
                  ✅ 可接单收款
                </div>
              )}
            </div>

            {/* 主体类型和基本信息 */}
            <div className="grid grid-cols-2 gap-3 text-sm mb-4">
              <div>
                <span className="text-gray-400">主体类型</span>
                <div className="font-medium">{SUBJECT_TYPE_LABELS[merchant.subjectType] ?? merchant.subjectType}</div>
              </div>
              {merchant.businessName && (
                <div>
                  <span className="text-gray-400">商户名称</span>
                  <div className="font-medium">{merchant.businessName}</div>
                </div>
              )}
              {merchant.subMchid && (
                <div>
                  <span className="text-gray-400">二级商户号</span>
                  <div className="font-medium font-mono text-xs">{merchant.subMchid}</div>
                </div>
              )}
              {merchant.applymentId && (
                <div>
                  <span className="text-gray-400">申请单号</span>
                  <div className="font-medium font-mono text-xs">{merchant.applymentId}</div>
                </div>
              )}
            </div>

            {/* 资料填写完整度 */}
            <div className="border-t pt-3 mb-4">
              <div className="text-xs text-gray-400 mb-2">资料填写情况</div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "法人姓名", done: merchant.hasLegalName },
                  { label: "身份证号", done: merchant.hasLegalIdNo },
                  { label: "联系人", done: merchant.hasContactName },
                  { label: "手机号", done: merchant.hasContactMobile },
                  { label: "结算账户", done: merchant.hasSettlementAccount },
                ].map(({ label, done }) => (
                  <span key={label} className={`text-xs px-2 py-0.5 rounded-full ${done ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-400"}`}>
                    {done ? "✓" : "○"} {label}
                  </span>
                ))}
              </div>
            </div>

            {/* 下一步提示 */}
            <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-700 mb-4">
              {merchant.nextStep}
            </div>

            {/* 驳回原因 */}
            {merchant.wechatReviewReason && merchant.applymentState === "rejected" && (
              <div className="bg-red-50 border border-red-100 rounded-lg p-3 text-sm text-red-600 mb-4">
                <strong>驳回原因：</strong>{merchant.wechatReviewReason}
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex flex-wrap gap-2">
              {["draft", "rejected"].includes(merchant.applymentState) && (
                <button
                  onClick={() => setShowForm(true)}
                  className="btn-orange px-4 py-2 text-sm rounded-lg"
                >
                  {merchant.applymentState === "rejected" ? "修改并重新提交" : "继续填写资料"}
                </button>
              )}
              {["draft", "rejected", "pending_submission"].includes(merchant.applymentState) && (
                <button
                  onClick={handleSubmit}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm rounded-lg disabled:opacity-50"
                >
                  {saving ? "提交中…" : "提交进件申请"}
                </button>
              )}
              {merchant.applymentState === "pending_sign" && merchant.subMchid && (
                <button
                  onClick={handleGetSignUrl}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 text-sm rounded-lg"
                >
                  点击签约
                </button>
              )}
              {merchant.applymentId && (
                <button
                  onClick={handleSync}
                  disabled={syncing}
                  className="border border-gray-200 text-gray-600 hover:bg-gray-50 px-4 py-2 text-sm rounded-lg disabled:opacity-50"
                >
                  {syncing ? "同步中…" : "同步状态"}
                </button>
              )}
            </div>

            {merchant.lastSyncedAt && (
              <div className="text-xs text-gray-400 mt-3">
                上次同步：{new Date(merchant.lastSyncedAt).toLocaleString("zh-CN")}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 表单：新建或编辑草稿 */}
      {(!merchant || showForm) && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h2 className="text-base font-semibold text-gray-800 mb-4">
            {merchant ? "修改进件资料" : "填写进件资料"}
          </h2>
          <p className="text-sm text-gray-500 mb-5">
            平台将代您向微信申请二级商户资质，审核通过后可通过微信收付通安全收款。
            <strong className="text-gray-700"> 敏感信息（身份证、银行卡）将加密存储。</strong>
          </p>

          <div className="space-y-4">
            {/* 主体类型 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                主体类型 <span className="text-red-500">*</span>
              </label>
              <select
                value={subjectType}
                onChange={(e) => setSubjectType(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              >
                {Object.entries(SUBJECT_TYPE_LABELS).map(([v, label]) => (
                  <option key={v} value={v}>{label}</option>
                ))}
              </select>
            </div>

            {/* 商户名称 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">商户名称</label>
              <input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="填写营业执照上的主体名称（小微/个人卖家可留空）"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* 结算银行名称 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">结算银行</label>
              <input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="如：中国工商银行"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* 结算账户名 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">结算账户名</label>
              <input
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="银行卡开户人姓名"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* 敏感字段说明 */}
            <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-500">
              <strong>📋 以下资料将在安全通道中录入：</strong><br />
              法人/经营者姓名、身份证号、超级管理员手机号、结算银行卡号。<br />
              当前版本请先保存公开信息草稿，平台开通收付通后将提供安全录入页面。
            </div>

            {/* 操作 */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleSaveDraft}
                disabled={saving}
                className="btn-orange px-5 py-2 text-sm rounded-lg disabled:opacity-50"
              >
                {saving ? "保存中…" : "保存草稿"}
              </button>
              {merchant && showForm && (
                <button
                  onClick={() => setShowForm(false)}
                  className="border border-gray-200 text-gray-600 px-5 py-2 text-sm rounded-lg"
                >
                  取消
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 底部说明 */}
      <div className="mt-6 text-xs text-gray-400 space-y-1">
        <p>• 微信二级商户认证是平台收付通的前提，完成后交易资金由微信平台托管，安全有保障。</p>
        <p>• 审核通常需要 1-3 个工作日，驳回后可修改资料重新提交。</p>
        <p>• 如有疑问请联系平台客服。</p>
      </div>
    </div>
  );
}
