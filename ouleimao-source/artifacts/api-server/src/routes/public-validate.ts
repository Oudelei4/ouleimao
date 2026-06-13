import { Router, type Request, type Response } from "express";
import { db, tasksTable, servicesTable, resourcesTable, worksShowcaseTable, providerApplicationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// Static set of valid use-case slugs (mirrors USE_CASES in frontend services-catalog.ts)
const VALID_USE_CASE_SLUGS = new Set([
  "tool-rescue",
  "local-business",
  "study",
  "content-creator",
  "office",
  "side-hustle",
]);

// Static set of official service slugs (mirrors OFFICIAL_SERVICES in frontend services-catalog.ts)
const VALID_OFFICIAL_SERVICE_SLUGS = new Set([
  "openclaw-install",
  "comfyui-rescue",
  "dify-knowledgebase",
  "n8n-workflow",
  "local-shop-video",
  "xhs-content-plan",
  "study-material",
  "ai-video-script",
  "small-tool",
  "service-bot",
]);

/**
 * GET /api/public/validate
 *
 * Used by nginx auth_request to check public entity existence before serving the SPA.
 * Reads X-Entity-Type and X-Entity-Id from request headers (set by nginx).
 *
 * Service IDs can be either "db-123" (DB row) or a plain slug (official example).
 *
 * Returns:
 *   204 No Content  — entity exists and is publicly visible → nginx serves index.html
 *   401 Unauthorized — entity missing/hidden/deleted → nginx serves 404 page
 *
 * Fails open (204) on unexpected errors so transient DB issues never block valid pages.
 */
router.get("/public/validate", async (req: Request, res: Response) => {
  const type = (req.headers["x-entity-type"] as string | undefined)?.toLowerCase().trim();
  const rawId = (req.headers["x-entity-id"] as string | undefined)?.trim();

  if (!type || !rawId) {
    res.status(401).end();
    return;
  }

  try {
    switch (type) {
      case "task": {
        const numId = parseInt(rawId, 10);
        if (isNaN(numId)) { res.status(401).end(); return; }
        const [row] = await db
          .select({ id: tasksTable.id })
          .from(tasksTable)
          .where(
            and(
              eq(tasksTable.id, numId),
              eq(tasksTable.isHidden, false),
              eq(tasksTable.isDeleted, false),
              eq(tasksTable.isClosed, false),
            ),
          )
          .limit(1);
        res.status(row ? 204 : 401).end();
        return;
      }

      case "service": {
        if (rawId.startsWith("db-")) {
          // DB service — strip prefix and look up by numeric ID
          const numId = parseInt(rawId.slice(3), 10);
          if (isNaN(numId)) { res.status(401).end(); return; }
          const [row] = await db
            .select({ id: servicesTable.id })
            .from(servicesTable)
            .where(
              and(
                eq(servicesTable.id, numId),
                eq(servicesTable.status, "approved"),
                eq(servicesTable.isHidden, false),
                eq(servicesTable.isDeleted, false),
              ),
            )
            .limit(1);
          res.status(row ? 204 : 401).end();
        } else {
          // Official service slug — static list check (no DB round-trip needed)
          res.status(VALID_OFFICIAL_SERVICE_SLUGS.has(rawId) ? 204 : 401).end();
        }
        return;
      }

      case "resource": {
        const numId = parseInt(rawId, 10);
        if (isNaN(numId)) { res.status(401).end(); return; }
        const [row] = await db
          .select({ id: resourcesTable.id })
          .from(resourcesTable)
          .where(
            and(
              eq(resourcesTable.id, numId),
              eq(resourcesTable.status, "approved"),
              eq(resourcesTable.isHidden, false),
              eq(resourcesTable.isDeleted, false),
            ),
          )
          .limit(1);
        res.status(row ? 204 : 401).end();
        return;
      }

      case "work": {
        const numId = parseInt(rawId, 10);
        if (isNaN(numId)) { res.status(401).end(); return; }
        // Align with canViewWork() in works-showcase routes:
        // anonymous crawlers only see public, non-hidden works.
        const [row] = await db
          .select({ id: worksShowcaseTable.id })
          .from(worksShowcaseTable)
          .where(
            and(
              eq(worksShowcaseTable.id, numId),
              eq(worksShowcaseTable.isHidden, false),
              eq(worksShowcaseTable.visibility, "public"),
            ),
          )
          .limit(1);
        res.status(row ? 204 : 401).end();
        return;
      }

      case "creator": {
        const numId = parseInt(rawId, 10);
        if (isNaN(numId)) { res.status(401).end(); return; }
        const [row] = await db
          .select({ id: providerApplicationsTable.id })
          .from(providerApplicationsTable)
          .where(
            and(
              eq(providerApplicationsTable.id, numId),
              eq(providerApplicationsTable.status, "已通过"),
            ),
          )
          .limit(1);
        res.status(row ? 204 : 401).end();
        return;
      }

      case "use-case": {
        res.status(VALID_USE_CASE_SLUGS.has(rawId) ? 204 : 401).end();
        return;
      }

      default:
        // Unknown type — fail open so we don't block unforeseen routes
        res.status(204).end();
        return;
    }
  } catch (err) {
    // Fail open: transient DB errors must not convert valid pages into 404s
    logger.warn({ err, type, id: rawId }, "public/validate DB error — failing open");
    res.status(204).end();
  }
});

export default router;
