---
name: env var vs secret precedence
description: On this repl, a "shared" env var overrides a same-named Secret in the running process — duplicates cause stale-value bugs.
---

# Shared env var overrides same-named Secret

When the SAME key exists in BOTH the "shared" env-var store AND the global Secrets
store, the running process resolves the **env-var value, not the secret value**.

**Symptom seen:** `WECHAT_PAY_ENABLED` and `WECHAT_PAY_NOTIFY_URL` lived in both
stores. Setting the *secret* to the correct value had no effect — `channel-status`
kept reporting the stale shared-env value (`enabled=true`, temp dev domain) until
the shared-env duplicates were deleted (`deleteEnvVars` env=shared). After deletion
+ api-server restart, the secret values won.

**Why:** dual-source keys are ambiguous; the env-var layer shadows secrets here.

**How to apply:**
- Before trusting a secret value, check it isn't ALSO defined as a shared/dev/prod
  env var (`viewEnvVars`). If it is, that env value is what the app sees.
- Keep each key in ONE store only. For sensitive/credential keys, keep in Secrets
  and delete any env-var duplicate.
- Agent CANNOT write/delete Secrets — only `requestEnvVar` (user enters) or the
  Secrets UI. Agent CAN setEnvVars/deleteEnvVars for env vars. So to make a secret
  "win", delete the env-var duplicate rather than trying to edit the secret.
- Changes require an api-server **restart** (dev) and a **republish** (Deployment)
  to take effect.
