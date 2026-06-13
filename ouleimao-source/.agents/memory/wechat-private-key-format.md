---
name: WeChat private key secret format
description: Why WeChat Native create-payment fails with a generic error, and how to diagnose/fix the merchant private key secret.
---

# WeChat merchant private key (WECHAT_PAY_PRIVATE_KEY) format failures

**Symptom:** WeChat Native create-payment returns HTTP 400 `WECHAT_API_ERROR`; frontend shows "获取支付二维码失败". Looks like a WeChat-side rejection but is NOT.

**Reality:** `createWechatPayment` wraps the whole flow (signing + fetch) in one try/catch and returns `WECHAT_API_ERROR` with the raw exception message — it does NOT log the WeChat response body. So a *local signing* failure is indistinguishable from a *WeChat API* rejection in logs. The actual request may never leave the server.

**Root cause seen:** `crypto.createSign(...).sign(pem)` throws `error:1E08010C:DECODER routines::unsupported`. This is OpenSSL failing to parse the private key PEM. The key *material* was valid (base64→DER pkcs8/pkcs1 parsed fine); only the **whitespace formatting** of the stored secret was broken — the PEM had its newlines collapsed to **spaces** (one-line `-----BEGIN PRIVATE KEY----- <base64 with spaces> -----END PRIVATE KEY-----`). `wrapPem()` returns the value as-is whenever it contains `-----BEGIN`, so a space-mangled PEM goes straight to OpenSSL and fails.

**How to diagnose without printing the secret:** a throwaway node script that reads `process.env.WECHAT_PAY_PRIVATE_KEY` and prints ONLY structural booleans (length, has `-----BEGIN`, has real `\n`, has literal `\\n`, has spaces) and the result of several `crypto.createPrivateKey` parse strategies (as-is / wrapPem / de-escape / pkcs1 / base64→DER). Never print key bytes. Respects the "never display secret values" rule.

**Robust fix (works with existing unmodifiable wrapPem):** re-store the secret as the **base64 body ONLY**, with the `-----BEGIN/END PRIVATE KEY-----` marker lines removed. When there is no `-----BEGIN`, `wrapPem` strips ALL whitespace (`/\s+/g`) and re-wraps into a clean PKCS#8 PEM — so it is robust even if newlines get re-collapsed to spaces on paste. Verified: signing succeeds after this.

**Why:** a global secret cannot be set by the agent (no setEnvVars on secrets); the user must re-enter it. The body-only form is the format least likely to be re-mangled by paste tooling.

**Also note:** create-payment requests seen only in DEV workflow logs + dev DB (order present in dev, prod read-replica empty) means the user was testing in the **preview/dev** environment, not the published prod site. Real WeChat test must run on the prod domain (notify_url points to prod); dev-created orders' callbacks won't match in prod.
