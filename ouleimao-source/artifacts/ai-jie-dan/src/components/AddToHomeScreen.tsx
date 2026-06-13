/**
 * V7.7-E 添加到桌面引导
 * - iOS Safari: 显示"点击分享 → 添加到主屏幕"说明
 * - Android Chrome: 拦截 beforeinstallprompt 显示横幅
 * - 只对移动端显示，已是 standalone 或已关闭则不再显示
 */
import { useState, useEffect, useCallback } from "react";
import { X, Share, Plus } from "lucide-react";

const DISMISS_KEY = "ouleimao_a2hs_dismissed";
const SESSION_KEY = "ouleimao_a2hs_session";

type Platform = "ios" | "android" | null;

function detectPlatform(): Platform {
  if (typeof window === "undefined") return null;
  const ua = navigator.userAgent;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator && (window.navigator as any).standalone);
  if (isStandalone) return null;

  const isIOS = /iPad|iPhone|iPod/.test(ua) && !/CriOS/.test(ua) && !/FxiOS/.test(ua);
  const isAndroid = /Android/.test(ua);
  const isMobile = isIOS || (isAndroid && "ontouchstart" in window);

  if (!isMobile) return null;
  if (isIOS) return "ios";
  if (isAndroid) return "android";
  return null;
}

export function AddToHomeScreen() {
  const [platform, setPlatform] = useState<Platform>(null);
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const dismissed = localStorage.getItem(DISMISS_KEY);
    const sessionSeen = sessionStorage.getItem(SESSION_KEY);
    if (dismissed || sessionSeen) return;

    const p = detectPlatform();
    if (!p) return;

    if (p === "ios") {
      // iOS: delay 3s after page load before showing
      const t = setTimeout(() => {
        setPlatform("ios");
        setVisible(true);
        sessionStorage.setItem(SESSION_KEY, "1");
      }, 3000);
      return () => clearTimeout(t);
    }

    if (p === "android") {
      const handler = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e);
        setPlatform("android");
        setVisible(true);
        sessionStorage.setItem(SESSION_KEY, "1");
      };
      window.addEventListener("beforeinstallprompt", handler);
      return () => window.removeEventListener("beforeinstallprompt", handler);
    }

    return undefined;
  }, []);

  const dismiss = useCallback((permanent = false) => {
    setVisible(false);
    if (permanent) localStorage.setItem(DISMISS_KEY, "1");
  }, []);

  const installAndroid = useCallback(async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      dismiss(true);
    } else {
      dismiss(false);
    }
    setDeferredPrompt(null);
  }, [deferredPrompt, dismiss]);

  if (!visible || !platform) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[200] safe-area-bottom">
      <div
        className="mx-3 mb-3 rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: "#fff", border: "1.5px solid #e8f0fe" }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-2">
          <img
            src="/brand/ouleimao-logo.png"
            alt="欧雷猫"
            className="w-10 h-10 rounded-xl object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm leading-tight">欧雷猫 AI接单广场</div>
            <div className="text-xs text-muted-foreground mt-0.5">添加到桌面，随时接单不错过</div>
          </div>
          <button
            onClick={() => dismiss(false)}
            className="p-1 rounded-full text-muted-foreground hover:bg-muted transition-colors shrink-0"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {platform === "ios" && (
          <div className="px-4 pb-4">
            <div className="bg-blue-50 rounded-xl p-3 text-xs space-y-2">
              <p className="font-semibold text-[#1677FF]">iOS 添加到桌面步骤：</p>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#1677FF] text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                <span className="text-muted-foreground">点击 Safari 底部的 <Share className="h-3 w-3 inline text-[#1677FF]" /> 分享按钮</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#1677FF] text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                <span className="text-muted-foreground">向下滚动找到 <strong>「添加到主屏幕」</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#1677FF] text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                <span className="text-muted-foreground">点击右上角 <strong>「添加」</strong> 即可</span>
              </div>
            </div>
            <button
              onClick={() => dismiss(true)}
              className="mt-3 text-xs text-muted-foreground w-full text-center"
            >
              不再提示
            </button>
          </div>
        )}

        {platform === "android" && (
          <div className="px-4 pb-4 flex gap-2">
            <button
              onClick={installAndroid}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ background: "#1677FF" }}
            >
              <Plus className="h-4 w-4" />
              添加到桌面
            </button>
            <button
              onClick={() => dismiss(true)}
              className="px-4 py-2.5 rounded-xl text-sm text-muted-foreground border border-border"
            >
              不再提示
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
