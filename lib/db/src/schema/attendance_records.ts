import { pgTable, text, serial, date, integer, timestamp, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const attendanceRecordsTable = pgTable("attendance_records", {
  id: serial("id").primaryKey(),
  reportDate: date("report_date").notNull(),
  className: text("class_name").notNull(),
  classSize: integer("class_size").notNull(),
  absentCount: integer("absent_count").notNull().default(0),
  presentCount: integer("present_count").notNull(),
  mealCount: integer("meal_count"),
  teacherName: text("teacher_name"),
  telegramUserId: text("telegram_user_id"),
  rawMessage: text("raw_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  unique("attendance_date_class_unique").on(t.reportDate, t.className),
]);

export const insertAttendanceRecordSchema = createInsertSchema(attendanceRecordsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAttendanceRecord = z.infer<typeof insertAttendanceRecordSchema>;
export type AttendanceRecord = typeof attendanceRecordsTable.$inferSelect;
