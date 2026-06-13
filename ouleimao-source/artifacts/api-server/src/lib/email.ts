import nodemailer from "nodemailer";
import { logger } from "./logger.js";

const SMTP_HOST = process.env["SMTP_HOST"];
const SMTP_PORT = parseInt(process.env["SMTP_PORT"] ?? "465", 10);
const SMTP_USER = process.env["SMTP_USER"];
const SMTP_PASS = process.env["SMTP_PASS"];
const SMTP_FROM = process.env["SMTP_FROM"] ?? (SMTP_USER ? `欧雷猫 <${SMTP_USER}>` : "欧雷猫 <noreply@ouleimao.com>");
const IS_DEV = process.env["NODE_ENV"] !== "production";

export function isEmailServiceConfigured(): boolean {
  return !!(SMTP_HOST && SMTP_USER && SMTP_PASS);
}

export function getBaseUrl(): string {
  const pub = process.env["PUBLIC_BASE_URL"] ?? process.env["APP_BASE_URL"];
  if (pub) return pub.replace(/\/$/, "");
  const domains = process.env["REPLIT_DOMAINS"];
  if (domains) {
    const first = domains.split(",")[0]?.trim();
    if (first) return `https://${first}`;
  }
  return "https://ouleimao.top";
}

let _transporter: nodemailer.Transporter | null = null;
function getTransporter(): nodemailer.Transporter {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return _transporter;
}

export type SendResult = { ok: true } | { ok: false; error: string };

export async function sendVerificationEmail(email: string, code: string, type: "register" | "reset"): Promise<SendResult> {
  const subject = type === "register" ? "【欧雷猫】注册验证码" : "【欧雷猫】重置密码验证码";
  const action = type === "register" ? "完成注册" : "重置密码";
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#fff;border:1px solid #eee;border-radius:12px">
      <div style="text-align:center;margin-bottom:24px">
        <span style="font-size:28px">🐱</span>
        <h2 style="margin:8px 0;color:#1F1F1F;font-size:18px">欧雷猫</h2>
      </div>
      <p style="color:#555;font-size:14px;line-height:1.6">您正在 <strong>${action}</strong>，请使用以下验证码：</p>
      <div style="background:#F5F5F5;border-radius:8px;padding:20px;text-align:center;margin:20px 0">
        <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:#1677FF">${code}</span>
      </div>
      <p style="color:#888;font-size:13px">验证码 <strong>10 分钟</strong>内有效，请勿泄露给他人。</p>
      <p style="color:#aaa;font-size:12px;margin-top:24px">如果您未发起此请求，请忽略本邮件。</p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
      <p style="color:#ccc;font-size:11px;text-align:center">欧雷猫 · AI 供需撮合平台</p>
    </div>
  `;

  if (!isEmailServiceConfigured()) {
    if (IS_DEV) {
      logger.info({ email, code, type }, "[DEV-ONLY] Verification code (never logged in production)");
      return { ok: true };
    }
    return { ok: false, error: "邮件服务暂未配置，请联系管理员" };
  }

  try {
    await getTransporter().sendMail({ from: SMTP_FROM, to: email, subject, html });
    logger.info({ email, type }, "Verification email sent");
    return { ok: true };
  } catch (e: any) {
    logger.error({ err: e, email, type }, "Failed to send verification email");
    return { ok: false, error: "邮件发送失败，请稍后重试" };
  }
}

/** 交易类通知邮件（非阻塞，失败不影响主流程，由调用方 fire-and-forget） */
export async function sendTransactionEmail(
  to: string,
  subject: string,
  title: string,
  body: string,
  ctaUrl: string,
  ctaText = "查看详情",
): Promise<SendResult> {
  if (!isEmailServiceConfigured()) {
    if (IS_DEV) {
      logger.info({ to, subject, ctaUrl }, "[DEV-ONLY] Transaction email (SMTP not configured, not sent)");
      return { ok: true };
    }
    return { ok: false, error: "邮件服务未配置" };
  }
  const html = buildTransactionHtml(title, body, ctaUrl, ctaText);
  try {
    await getTransporter().sendMail({ from: SMTP_FROM, to, subject, html });
    logger.info({ to, subject }, "Transaction email sent");
    return { ok: true };
  } catch (e: any) {
    logger.error({ err: e, to, subject }, "Failed to send transaction email");
    return { ok: false, error: e.message ?? "发送失败" };
  }
}

function buildTransactionHtml(title: string, body: string, ctaUrl: string, ctaText: string): string {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;max-width:520px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e8e8e8">
      <div style="background:#1677FF;padding:24px 28px;text-align:center">
        <span style="font-size:24px">🐱</span>
        <div style="color:#fff;font-size:16px;font-weight:700;margin-top:6px">欧雷猫</div>
        <div style="color:rgba(255,255,255,0.75);font-size:11px;margin-top:2px">AI 供需撮合平台</div>
      </div>
      <div style="padding:28px 28px 24px">
        <h2 style="color:#1F1F1F;font-size:17px;margin:0 0 14px;line-height:1.4">${title}</h2>
        <div style="color:#555;font-size:14px;line-height:1.7;margin-bottom:24px">${body}</div>
        <div style="text-align:center;margin:20px 0">
          <a href="${ctaUrl}" style="display:inline-block;background:#1677FF;color:#fff;text-decoration:none;padding:12px 36px;border-radius:8px;font-size:14px;font-weight:600">${ctaText}</a>
        </div>
        <hr style="border:none;border-top:1px solid #eee;margin:20px 0">
        <p style="color:#aaa;font-size:11px;text-align:center;margin:0;line-height:1.6">
          欧雷猫 · AI 供需撮合平台 &nbsp;·&nbsp; 如有疑问请 <a href="${ctaUrl.split("/orders")[0]}/support" style="color:#1677FF;text-decoration:none">联系客服</a><br>
          <small style="color:#ccc">此邮件由系统自动发送，请勿直接回复</small>
        </p>
      </div>
    </div>
  `;
}

export function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}
