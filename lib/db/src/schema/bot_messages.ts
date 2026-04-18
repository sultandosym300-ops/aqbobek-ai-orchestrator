import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const botMessagesTable = pgTable("bot_messages", {
  id: serial("id").primaryKey(),
  telegramUserId: text("telegram_user_id").notNull(),
  telegramUsername: text("telegram_username"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  chatId: text("chat_id").notNull(),
  messageText: text("message_text").notNull(),
  messageType: text("message_type").notNull().default("general"),
  aiResponse: text("ai_response"),
  teacherName: text("teacher_name"),
  activeClass: text("active_class"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertBotMessageSchema = createInsertSchema(botMessagesTable).omit({ id: true, createdAt: true });
export type InsertBotMessage = z.infer<typeof insertBotMessageSchema>;
export type BotMessage = typeof botMessagesTable.$inferSelect;
