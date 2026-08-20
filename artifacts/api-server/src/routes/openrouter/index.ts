import { Router, type IRouter } from "express";
import { db, conversationsTable, messagesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import {
  createOpenRouterClient,
  isOpenRouterConfigured,
} from "@workspace/integrations-openrouter-ai";
import { requireAuth } from "../../middlewares/auth.js";

const router: IRouter = Router();

// All openrouter routes require a valid JWT
router.use("/openrouter", requireAuth);
const MODEL = "meta-llama/llama-3.3-70b-instruct";

// GET /api/openrouter/conversations
router.get("/openrouter/conversations", async (_req, res): Promise<void> => {
  const convos = await db.select().from(conversationsTable).orderBy(asc(conversationsTable.createdAt));
  res.json(convos);
});

// POST /api/openrouter/conversations
router.post("/openrouter/conversations", async (req, res): Promise<void> => {
  const { title } = req.body as { title?: string };
  if (!title?.trim()) {
    res.status(400).json({ error: "title is required" });
    return;
  }

  const [convo] = await db.insert(conversationsTable).values({ title: title.trim() }).returning();
  res.status(201).json(convo);
});

// GET /api/openrouter/conversations/:id
router.get("/openrouter/conversations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [convo] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!convo) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const msgs = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, id)).orderBy(asc(messagesTable.createdAt));
  res.json({ ...convo, messages: msgs });
});

// DELETE /api/openrouter/conversations/:id
router.delete("/openrouter/conversations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [deleted] = await db.delete(conversationsTable).where(eq(conversationsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.sendStatus(204);
});

// GET /api/openrouter/conversations/:id/messages
router.get("/openrouter/conversations/:id/messages", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const msgs = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, id)).orderBy(asc(messagesTable.createdAt));
  res.json(msgs);
});

// POST /api/openrouter/conversations/:id/messages — SSE streaming
router.post("/openrouter/conversations/:id/messages", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { content } = req.body as { content?: string };

  if (!content?.trim()) {
    res.status(400).json({ error: "content is required" });
    return;
  }

  if (!isOpenRouterConfigured()) {
    res.status(503).json({
      error:
        "AI is not configured. Set OPENROUTER_API_KEY on the API server and restart it.",
    });
    return;
  }

  const [convo] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!convo) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Save user message
  await db.insert(messagesTable).values({ conversationId: id, role: "user", content: content.trim() });

  // Fetch conversation history for context
  const history = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, id)).orderBy(asc(messagesTable.createdAt));

  const systemPrompt = `You are ServerPilot AI, an expert server administrator assistant. You help users manage Ubuntu Linux servers, Docker containers, Git repositories, and system administration tasks. When asked to perform actions on a server, provide clear commands. Format commands in code blocks. Be concise and practical.`;

  const chatMessages = [
    { role: "system" as const, content: systemPrompt },
    ...history.map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
  ];

  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  let fullResponse = "";

  try {
    const openrouter = createOpenRouterClient();
    const stream = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const chunkContent = chunk.choices[0]?.delta?.content;
      if (chunkContent) {
        fullResponse += chunkContent;
        res.write(`data: ${JSON.stringify({ content: chunkContent })}\n\n`);
      }
    }

    // Save assistant message
    await db.insert(messagesTable).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: String(err) })}\n\n`);
    res.end();
  }
});

export default router;
