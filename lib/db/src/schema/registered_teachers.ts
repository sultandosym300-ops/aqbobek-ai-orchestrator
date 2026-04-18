import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const registeredTeachersTable = pgTable("registered_teachers", {
  id: serial("id").primaryKey(),
  telegramUserId: text("telegram_user_id").notNull().unique(),
  telegramUsername: text("telegram_username"),
  teacherName: text("teacher_name").notNull(),
  activeClass: text("active_class"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertRegisteredTeacherSchema = createInsertSchema(registeredTeachersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertRegisteredTeacher = z.infer<typeof insertRegisteredTeacherSchema>;
export type RegisteredTeacher = typeof registeredTeachersTable.$inferSelect;
