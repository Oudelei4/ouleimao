// V8.4-A: 管理员「微信二级商户」管理页面
// 列表展示 + 状态过滤 + 主动同步入口

import { useState, useEffect } from "react";

const STATE_LABELS: Record<string, string> = {
  draft:                       "草稿",
  pending_submission:          "待提交",
  checking:                    "核实中",
  auditing:                    "审核中",
  pending_sign:                "待签约",
  signed:                      "已签约",
  pending_account_validation:  "待账户验证",
  approved:                    "已通过",
  rejected:                    "已驳回",
  frozen:                      "已冻结",
  cancelled:                   "已注销",
};

const STATE_BADGE: Record<string, string> = {
  approved:  "badge-success",
  rejected:  "badge-danger",
  frozen:    "badge-danger",
  cancelled: "badge-default",
  draft:     "badge-default",
  signed:    "badge-info",
  pending_sign: "badge-info",
  pending_account_validation: "badge-info",
  auditing:  "badge-warning",
  checking:  "badge-warning",
  pending_submission: "badge-warning",
};

interface MerchantRow {
  id: number;
  userId: number;
  subjectType: string;
  businessName?: string;
  applymentId?: string;
  applymentState: string;
  applymentStateDesc?: string;
  signState: string;
  subMchid?: string;
  settlementAccountStatus?: string;
  wechatReviewReason?: string;
  submittedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  lastSyncedAt?: string;
  isFullyApproved: boolean;
  stateLabel: string;
  nextStep: string;
}

interface ApiListResp {
  ok: boolean;
  data: MerchantRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

const SUBJECT_TYPE_LABELS: Record<string, string> = {
  small_micro:    "小微",
  personal:       "个人卖家",
  individual_biz: "个体工商户",
  enterprise:     "企业",
  other:          "其他",
};

export default function AdminSubMerchants() {
  const [merchants, setMerchants] = useState<MerchantRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [stateFilter, setStateFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function load(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "30" });
      if (stateFilter) params.set("state", stateFilter);
      const resp = await fetch(`/api/admin/sub-merchants?${params}`, { credentials: "include" });
      const data: ApiListResp = await resp.json();
      if (data.ok) {
        setMerchants(data.data);
        setPagination(data.pagination);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(1); }, [stateFilter]);

  async function handleSync(id: number) {
    setSyncing(id);
    try {
      const resp = await fetch(`/api/admin/sub-merchants/${id}/sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      if (data.ok && data.synced) {
        showToast("同步成功");
        setMerchants((prev) => prev.map((m) => m.id === id ? { ...m, ...data.merchant } : m));
      } else {
        showToast(data.message ?? data.error ?? "同步失败");
      }
    } finally {
      setSyncing(null);
    }
  }

  const stateOptions = Object.entries(STATE_LABELS);

  return (
    <div className="px-4 py-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800">微信二级商户管理</h1>
          <p className="text-sm text-gray-500 mt-1">V8.4-A · 平台收付通进件审核状态</p>
        </div>
        <div className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
          共 {pagination.total} 条记录
        </div>
      </div>

      {toast && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">{toast}</div>
      )}

      {/* 过滤栏 */}
      <div className="flex items-center gap-3 mb-5">
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
        >
          <option value="">全部状态</option>
          {stateOptions.map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
        <button
          onClick={() => load(1)}
          disabled={loading}
          className="border border-gray-200 text-gray-600 hover:bg-gray-50 px-3 py-2 text-sm rounded-lg disabled:opacity-50"
        >
          {loading ? "刷新中…" : "刷新"}
        </button>
      </div>

      {/* 表格 */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        {loading && merchants.length === 0 ? (
          <div className="p-10 text-center text-gray-400">加载中…</div>
        ) : merchants.length === 0 ? (
          <div className="p-10 text-center text-gray-400">暂无记录</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">用户 ID</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">主体类型</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">商户名称</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">状态</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">二级商户号</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">最近同步</th>
                <th className="text-right px-4 py-3 text-gray-600 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {merchants.map((m) => (
                <>
                  <tr
                    key={m.id}
                    className="border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer"
                    onClick={() => setExpanded(expanded === m.id ? null : m.id)}
                  >
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">#{m.userId}</td>
                    <td className="px-4 py-3">{SUBJECT_TYPE_LABELS[m.subjectType] ?? m.subjectType}</td>
                    <td className="px-4 py-3 text-gray-700">{m.businessName ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${STATE_BADGE[m.applymentState] ?? "badge-default"} text-xs`}>
                        {STATE_LABELS[m.applymentState] ?? m.applymentState}
                      </span>
                      {m.isFullyApproved && (
                        <span className="ml-2 text-xs text-green-600">✅</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      {m.subMchid ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {m.lastSyncedAt ? new Date(m.lastSyncedAt).toLocaleDateString("zh-CN") : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleSync(m.id); }}
                        disabled={syncing === m.id}
                        className="text-xs text-blue-600 hover:underline disabled:opacity-40"
                      >
                        {syncing === m.id ? "同步中…" : "同步"}
                      </button>
                    </td>
                  </tr>
                  {/* 展开详情行 */}
                  {expanded === m.id && (
                    <tr key={`${m.id}-detail`} className="bg-blue-50/30">
                      <td colSpan={7} className="px-4 py-4">
                        <div className="grid grid-cols-2 gap-4 text-xs text-gray-600">
                          <div>
                            <div className="text-gray-400 mb-1">申请单号</div>
                            <div className="font-mono">{m.applymentId ?? "—"}</div>
                          </div>
                          <div>
                            <div className="text-gray-400 mb-1">签约状态</div>
                            <div>{m.signState === "signed" ? "✓ 已签约" : "未签约"}</div>
                          </div>
                          <div>
                            <div className="text-gray-400 mb-1">结算账户状态</div>
                            <div>{m.settlementAccountStatus ?? "—"}</div>
                          </div>
                          <div>
                            <div className="text-gray-400 mb-1">下一步</div>
                            <div>{m.nextStep}</div>
                          </div>
                          {m.wechatReviewReason && (
                            <div className="col-span-2">
                              <div className="text-red-400 mb-1">驳回原因</div>
                              <div className="text-red-600">{m.wechatReviewReason}</div>
                            </div>
                          )}
                          {m.applymentStateDesc && (
                            <div className="col-span-2">
                              <div className="text-gray-400 mb-1">状态说明</div>
                              <div>{m.applymentStateDesc}</div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 分页 */}
      {pagination.pages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          {Array.from({ length: pagination.pages }, (_, i) => (
            <button
              key={i + 1}
              onClick={() => load(i + 1)}
              className={`px-3 py-1 text-sm rounded ${
                pagination.page === i + 1
                  ? "bg-blue-600 text-white"
                  : "border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* 平台收付通说明 */}
      <div className="mt-6 p-4 bg-amber-50 border border-amber-100 rounded-lg text-xs text-amber-700">
        <strong>平台收付通状态说明：</strong>
        当前 WECHAT_ECOMMERCE_ENABLED=false，所有「同步」操作将返回 stub 响应。
        进件记录已持久化到 DB，待平台开通电商权限后自动激活同步功能。
      </div>
    </div>
  );
}
