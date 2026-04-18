import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scheduleTable = pgTable("schedule_entries", {
  id: serial("id").primaryKey(),
  dayOfWeek: integer("day_of_week").notNull(),
  lessonNumber: integer("lesson_number").notNull(),
  className: text("class_name").notNull(),
  subjectName: text("subject_name").notNull(),
  teacherName: text("teacher_name").notNull(),
  roomNumber: text("room_number"),
  isSubstitution: text("is_substitution").default("false"),
  substituteFor: text("substitute_for"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertScheduleSchema = createInsertSchema(scheduleTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSchedule = z.infer<typeof insertScheduleSchema>;
export type ScheduleEntry = typeof scheduleTable.$inferSelect;
