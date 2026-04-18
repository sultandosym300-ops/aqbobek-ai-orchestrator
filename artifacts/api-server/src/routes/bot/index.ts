import { Router } from "express";
import { db } from "@workspace/db";
import { botMessagesTable, registeredTeachersTable, attendanceRecordsTable } from "@workspace/db";
import { handleUpdate, handleCallbackQuery } from "../../bot/telegram.js";
import { eq, count, sql, desc, and, gte } from "drizzle-orm";
import { logger } from "../../lib/logger.js";
import { CLASS_SIZES } from "../../bot/school_data.js";

const botRouter = Router();

botRouter.post("/webhook", async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (body["callback_query"]) {
      await handleCallbackQuery(body["callback_query"] as Parameters<typeof handleCallbackQuery>[0]);
    } else {
      await handleUpdate(body as Parameters<typeof handleUpdate>[0]);
    }
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Webhook error");
    res.status(200).json({ ok: true });
  }
});

botRouter.get("/messages", async (req, res) => {
  try {
    const limit = Number(req.query["limit"] ?? 50);
    const offset = Number(req.query["offset"] ?? 0);
    const messageType = req.query["messageType"] as string | undefined;

    const baseQuery = messageType
      ? db.select().from(botMessagesTable).where(eq(botMessagesTable.messageType, messageType))
      : db.select().from(botMessagesTable);

    const messages = await baseQuery.orderBy(desc(botMessagesTable.createdAt)).limit(limit).offset(offset);

    const totalResult = messageType
      ? await db.select({ count: count() }).from(botMessagesTable).where(eq(botMessagesTable.messageType, messageType))
      : await db.select({ count: count() }).from(botMessagesTable);

    res.json({ messages, total: totalResult[0]?.count ?? 0 });
  } catch (err) {
    logger.error({ err }, "Error fetching messages");
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

botRouter.get("/stats", async (req, res) => {
  try {
    const [totalMessages] = await db.select({ count: count() }).from(botMessagesTable);
    const [nutritionReports] = await db
      .select({ count: count() })
      .from(botMessagesTable)
      .where(eq(botMessagesTable.messageType, "nutrition"));
    const [incidentReports] = await db
      .select({ count: count() })
      .from(botMessagesTable)
      .where(eq(botMessagesTable.messageType, "incident"));
    const [generalMessages] = await db
      .select({ count: count() })
      .from(botMessagesTable)
      .where(eq(botMessagesTable.messageType, "general"));

    const [totalUsers] = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${botMessagesTable.telegramUserId})` })
      .from(botMessagesTable);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [todayMessages] = await db
      .select({ count: count() })
      .from(botMessagesTable)
      .where(sql`${botMessagesTable.createdAt} >= ${today}`);

    const [registeredTeachersCount] = await db.select({ count: count() }).from(registeredTeachersTable);

    // Attendance reports count (from dedicated table — more reliable than bot_messages for nutrition)
    const [attendanceReports] = await db.select({ count: count() }).from(attendanceRecordsTable);

    // Use the max of messageType count and attendance_records count for nutrition display
    const nutritionCount = Math.max(Number(nutritionReports?.count ?? 0), Number(attendanceReports?.count ?? 0));

    res.json({
      totalMessages: totalMessages?.count ?? 0,
      totalUsers: totalUsers?.count ?? 0,
      nutritionReports: nutritionCount,
      incidentReports: incidentReports?.count ?? 0,
      generalMessages: generalMessages?.count ?? 0,
      todayMessages: todayMessages?.count ?? 0,
      registeredTeachers: registeredTeachersCount?.count ?? 0,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching stats");
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

botRouter.get("/daily-stats", async (req, res) => {
  try {
    // Last 7 days of message counts per day and per type
    const rows = await db.execute(sql`
      SELECT
        DATE(created_at) as day,
        message_type,
        COUNT(*) as cnt
      FROM bot_messages
      WHERE created_at >= NOW() - INTERVAL '7 days'
      GROUP BY DATE(created_at), message_type
      ORDER BY day ASC
    `);

    // Build a map keyed by date string
    const dayMap: Record<string, { day: string; nutrition: number; incident: number; general: number; total: number }> = {};

    // Pre-fill last 7 days with 0
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const key = d.toISOString().slice(0, 10);
      dayMap[key] = { day: key, nutrition: 0, incident: 0, general: 0, total: 0 };
    }

    for (const row of rows.rows as { day: string; message_type: string; cnt: string }[]) {
      const key = String(row.day).slice(0, 10);
      if (!dayMap[key]) continue;
      const cnt = parseInt(row.cnt);
      dayMap[key]!.total += cnt;
      if (row.message_type === "nutrition") dayMap[key]!.nutrition += cnt;
      else if (row.message_type === "incident") dayMap[key]!.incident += cnt;
      else dayMap[key]!.general += cnt;
    }

    res.json({ days: Object.values(dayMap) });
  } catch (err) {
    logger.error({ err }, "Error fetching daily stats");
    res.status(500).json({ error: "Failed to fetch daily stats" });
  }
});

botRouter.get("/attendance", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const date = (req.query["date"] as string) || today;

    const records = await db
      .select()
      .from(attendanceRecordsTable)
      .where(eq(attendanceRecordsTable.reportDate, date))
      .orderBy(attendanceRecordsTable.className);

    res.json({ records, date });
  } catch (err) {
    logger.error({ err }, "Error fetching attendance");
    res.status(500).json({ error: "Failed to fetch attendance" });
  }
});

botRouter.get("/teachers", async (req, res) => {
  try {
    const teachers = await db
      .select()
      .from(registeredTeachersTable)
      .orderBy(desc(registeredTeachersTable.createdAt));

    const enriched = teachers.map((t) => ({
      ...t,
      classSize: t.activeClass ? (CLASS_SIZES[t.activeClass] ?? 0) : null,
    }));

    res.json({ teachers: enriched, total: enriched.length });
  } catch (err) {
    logger.error({ err }, "Error fetching teachers");
    res.status(500).json({ error: "Failed to fetch teachers" });
  }
});

export default botRouter;
