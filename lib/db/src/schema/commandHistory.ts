import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const commandHistoryTable = pgTable("command_history", {
  id: serial("id").primaryKey(),
  serverId: text("server_id"),
  command: text("command").notNull(),
  output: text("output").notNull().default(""),
  exitCode: integer("exit_code").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCommandHistorySchema = createInsertSchema(commandHistoryTable).omit({ id: true, createdAt: true });
export type InsertCommandHistory = z.infer<typeof insertCommandHistorySchema>;
export type CommandHistory = typeof commandHistoryTable.$inferSelect;
