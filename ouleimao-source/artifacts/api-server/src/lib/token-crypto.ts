// V8.0-B: AES-256-GCM token 加密工具
// TOKEN_ENCRYPTION_KEY 必须是 64 位十六进制字符串（32 字节），存 env secret
import crypto from "crypto";

function getKey(): Buffer {
  const raw = (process.env.TOKEN_ENCRYPTION_KEY ?? "").trim();
  if (raw.length !== 64) {
    throw new Error("TOKEN_ENCRYPTION_KEY missing or invalid (must be 64 hex chars = 32 bytes)");
  }
  return Buffer.from(raw, "hex");
}

export function isTokenCryptoConfigured(): boolean {
  const raw = (process.env.TOKEN_ENCRYPTION_KEY ?? "").trim();
  return raw.length === 64;
}

/** 加密：返回 base64 格式的 IV(12B) || AuthTag(16B) || Ciphertext */
export function encryptToken(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

/** 解密：接受 encryptToken 输出的 base64 字符串 */
export function decryptToken(ciphertext: string): string {
  const key = getKey();
  const buf = Buffer.from(ciphertext, "base64");
  const iv        = buf.subarray(0, 12);
  const tag       = buf.subarray(12, 28);
  const encrypted = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return (
    decipher.update(encrypted).toString("utf8") +
    decipher.final("utf8")
  );
}
