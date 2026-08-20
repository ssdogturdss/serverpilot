import { Router, type IRouter } from "express";
import { db, auditLogTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { requireAuth } from "../../middlewares/auth.js";

const router: IRouter = Router();

// GET /api/audit
router.get("/audit", requireAuth, async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(req.query.limit as string || "100", 10), 500);

  const entries = await db
    .select()
    .from(auditLogTable)
    .orderBy(desc(auditLogTable.createdAt))
    .limit(limit);

  res.json(entries);
});

export default router;
