import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { db, usersTable, apiKeysTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { signToken } from "../../lib/jwt.js";
import { requireAuth } from "../../middlewares/auth.js";

const router: IRouter = Router();

// GET /api/auth/status — check if app is set up
router.get("/auth/status", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).limit(1);
  res.json({ isSetup: users.length > 0 });
});

// POST /api/auth/setup — first-time setup
router.post("/auth/setup", async (req, res): Promise<void> => {
  const existing = await db.select().from(usersTable).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "App is already set up" });
    return;
  }

  const { password } = req.body as { password?: string };
  if (!password || password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db.insert(usersTable).values({ passwordHash }).returning();

  const token = signToken({ userId: user.id });
  req.log.info({ userId: user.id }, "App setup complete");

  res.status(201).json({
    token,
    user: { id: user.id, createdAt: user.createdAt },
  });
});

// POST /api/auth/login
router.post("/auth/login", async (req, res): Promise<void> => {
  const { password } = req.body as { password?: string };
  if (!password) {
    res.status(400).json({ error: "Password is required" });
    return;
  }

  const [user] = await db.select().from(usersTable).limit(1);
  if (!user) {
    res.status(401).json({ error: "App not set up" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    req.log.warn({ userId: user.id }, "Failed login attempt");
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  const token = signToken({ userId: user.id });
  req.log.info({ userId: user.id }, "User logged in");

  res.json({
    token,
    user: { id: user.id, createdAt: user.createdAt },
  });
});

// GET /api/auth/me
router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ id: user.id, createdAt: user.createdAt });
});

// GET /api/auth/apikeys
router.get("/auth/apikeys", requireAuth, async (req, res): Promise<void> => {
  const keys = await db
    .select({
      id: apiKeysTable.id,
      name: apiKeysTable.name,
      preview: apiKeysTable.preview,
      createdAt: apiKeysTable.createdAt,
    })
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, req.userId!))
    .orderBy(desc(apiKeysTable.createdAt));

  res.json(keys);
});

// POST /api/auth/apikeys
router.post("/auth/apikeys", requireAuth, async (req, res): Promise<void> => {
  const { name } = req.body as { name?: string };
  if (!name?.trim()) {
    res.status(400).json({ error: "Name is required" });
    return;
  }

  // Generate a secure random API key
  const rawKey = `sp_${crypto.randomBytes(32).toString("hex")}`;
  const keyHash = await bcrypt.hash(rawKey, 10);
  const preview = rawKey.slice(0, 12) + "...";

  const [apiKey] = await db
    .insert(apiKeysTable)
    .values({
      userId: req.userId!,
      name: name.trim(),
      keyHash,
      preview,
    })
    .returning();

  req.log.info({ keyId: apiKey.id, name: apiKey.name }, "API key created");

  res.status(201).json({
    id: apiKey.id,
    name: apiKey.name,
    key: rawKey, // shown once
    preview: apiKey.preview,
    createdAt: apiKey.createdAt,
  });
});

// DELETE /api/auth/apikeys/:id
router.delete("/auth/apikeys/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [deleted] = await db
    .delete(apiKeysTable)
    .where(eq(apiKeysTable.id, id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "API key not found" });
    return;
  }

  req.log.info({ keyId: id }, "API key revoked");
  res.sendStatus(204);
});

export default router;
