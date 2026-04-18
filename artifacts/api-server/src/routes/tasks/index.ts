import { Router } from "express";
import { db } from "@workspace/db";
import { tasksTable, scheduleTable, registeredTeachersTable, insertScheduleSchema } from "@workspace/db";
import { eq, desc, sql, count, and, asc } from "drizzle-orm";
import { parseTasksFromText } from "../../bot/gemini-tasks.js";
import { findSubstitute, parseSickTeacherFromText } from "../../bot/gemini-substitution.js";
import { answerPolicyQuestion } from "../../bot/gemini-policy.js";
import { ORDERS_CONTEXT } from "../../data/orders.js";
import { LENTAS, validateLentaConflict, BELL_SCHEDULE } from "../../bot/erp-scheduler.js";
import { ai } from "@workspace/integrations-gemini-ai";
import { logger } from "../../lib/logger.js";

const tasksRouter = Router();

/**
 * Look up a registered teacher by name using multi-word fuzzy matching.
 * Tries exact match first, then scores by overlapping words.
 */
async function lookupTeacherByName(targetName: string): Promise<{ telegramUserId: string; teacherName: string } | null> {
  const allRegistered = await db.select().from(registeredTeachersTable);
  const target = targetName.trim().toLowerCase();
  const targetWords = target.split(/\s+/).filter(Boolean);

  let best: { row: typeof allRegistered[0]; score: number } | null = null;
  for (const row of allRegistered) {
    const rowWords = row.teacherName.trim().toLowerCase().split(/\s+/);
    if (row.teacherName.trim().toLowerCase() === target) return row;
    const matchCount = targetWords.filter((tw) =>
      rowWords.some((rw) => rw.startsWith(tw) || tw.startsWith(rw.slice(0, 4)))
    ).length;
    if (matchCount > 0 && (!best || matchCount > best.score)) {
      best = { row, score: matchCount };
    }
  }
  return best && best.score >= Math.min(2, targetWords.length) ? best.row : null;
}

// GET /api/tasks — list all tasks
tasksRouter.get("/", async (req, res) => {
  try {
    const status = req.query["status"] as string | undefined;
    const query = status
      ? db.select().from(tasksTable).where(eq(tasksTable.status, status))
      : db.select().from(tasksTable);
    const tasks = await query.orderBy(
      sql`CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`,
      desc(tasksTable.createdAt)
    );
    const [totalResult] = await db.select({ count: count() }).from(tasksTable);
    res.json({ tasks, total: totalResult?.count ?? 0 });
  } catch (err) {
    logger.error({ err }, "Error fetching tasks");
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

// POST /api/tasks — create task manually
tasksRouter.post("/", async (req, res) => {
  try {
    const { title, description, assigneeName, priority, dueDate, sourceText } = req.body as Record<string, string>;

    // Resolve assignee's Telegram ID for notification
    const assigneeRow = assigneeName ? await lookupTeacherByName(assigneeName) : null;
    const assigneeTelegramId = assigneeRow?.telegramUserId ?? null;

    const [task] = await db.insert(tasksTable).values({
      title,
      description,
      assigneeName,
      assigneeTelegramId,
      priority: priority ?? "medium",
      status: "open",
      dueDate,
      sourceText,
    }).returning();

    // Notify assignee via Telegram
    if (assigneeTelegramId) {
      await sendTaskNotification(assigneeTelegramId, {
        title,
        description: description ?? "",
        priority: priority ?? "medium",
      });
    }

    res.json({ task, notificationSent: !!assigneeTelegramId });
  } catch (err) {
    logger.error({ err }, "Error creating task");
    res.status(500).json({ error: "Failed to create task" });
  }
});

// PATCH /api/tasks/:id — update task status
tasksRouter.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params["id"] ?? "0");
    const { status, priority } = req.body as Record<string, string>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (status) updates["status"] = status;
    if (priority) updates["priority"] = priority;
    const [task] = await db.update(tasksTable).set(updates).where(eq(tasksTable.id, id)).returning();
    res.json({ task });
  } catch (err) {
    logger.error({ err }, "Error updating task");
    res.status(500).json({ error: "Failed to update task" });
  }
});

// DELETE /api/tasks/:id
tasksRouter.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params["id"] ?? "0");
    await db.delete(tasksTable).where(eq(tasksTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error deleting task");
    res.status(500).json({ error: "Failed to delete task" });
  }
});

// POST /api/tasks/from-voice — parse director voice/text into tasks
tasksRouter.post("/from-voice", async (req, res) => {
  try {
    const { text } = req.body as { text: string };
    if (!text) return res.status(400).json({ error: "text is required" });

    const parsedTasks = await parseTasksFromText(text);

    // Save all tasks to DB and send Telegram notifications
    const savedTasks = [];
    for (const pt of parsedTasks) {
      // Find assignee's Telegram ID using smart multi-word matching
      const teacherRow = await lookupTeacherByName(pt.assigneeName);
      const assigneeTelegramId = teacherRow?.telegramUserId ?? null;

      const [saved] = await db.insert(tasksTable).values({
        title: pt.title,
        description: pt.description,
        assigneeName: pt.assigneeName,
        assigneeTelegramId,
        priority: pt.priority,
        status: "open",
        dueDate: pt.dueDate ?? undefined,
        sourceText: text,
      }).returning();

      savedTasks.push(saved);

      // Send Telegram notification if we have the assignee's chat ID
      if (assigneeTelegramId) {
        await sendTaskNotification(assigneeTelegramId, pt);
      }
    }

    res.json({ tasks: savedTasks, parsed: parsedTasks });
  } catch (err) {
    logger.error({ err }, "Error parsing tasks from voice");
    res.status(500).json({ error: "Failed to parse tasks" });
  }
});

// GET /api/tasks/canteen-report — today's meal summary
tasksRouter.get("/canteen-report", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await db.execute(sql`
      SELECT
        class_name,
        class_size,
        absent_count,
        present_count,
        COALESCE(meal_count, present_count) as meal_count,
        teacher_name
      FROM attendance_records
      WHERE report_date = ${today}
      ORDER BY class_name
    `);

    const records = rows.rows as Array<{
      class_name: string;
      class_size: string;
      absent_count: string;
      present_count: string;
      meal_count: string;
      teacher_name: string;
    }>;

    const totalPortions = records.reduce((sum, r) => sum + parseInt(r.meal_count ?? "0"), 0);
    const totalAbsent = records.reduce((sum, r) => sum + parseInt(r.absent_count ?? "0"), 0);
    const totalStudents = records.reduce((sum, r) => sum + parseInt(r.class_size ?? "0"), 0);

    res.json({
      date: today,
      records: records.map((r) => ({
        className: r.class_name,
        classSize: parseInt(r.class_size),
        absentCount: parseInt(r.absent_count),
        presentCount: parseInt(r.present_count),
        mealCount: parseInt(r.meal_count),
        teacherName: r.teacher_name,
      })),
      summary: {
        totalPortions,
        totalAbsent,
        totalStudents,
        classesReported: records.length,
      },
    });
  } catch (err) {
    logger.error({ err }, "Error fetching canteen report");
    res.status(500).json({ error: "Failed to fetch canteen report" });
  }
});

// POST /api/tasks/substitution — handle sick teacher
tasksRouter.post("/substitution", async (req, res) => {
  try {
    const { text } = req.body as { text: string };
    if (!text) return res.status(400).json({ error: "text is required" });

    const dayOfWeek = new Date().getDay() || 7;

    // Parse sick teacher name using AI
    let sickTeacherName = await parseSickTeacherFromText(text);
    if (!sickTeacherName) {
      return res.status(400).json({ error: "Не удалось определить имя больного учителя" });
    }

    // Get today's schedule
    const schedule = await db
      .select()
      .from(scheduleTable)
      .where(eq(scheduleTable.dayOfWeek, dayOfWeek));

    const plan = await findSubstitute(sickTeacherName, dayOfWeek, schedule);

    // Look up substitute teacher using smart multi-word matching
    const substituteRow = await lookupTeacherByName(plan.substituteTeacher);
    const substituteTelegramId = substituteRow?.telegramUserId ?? null;
    const substituteRegistered = !!substituteRow;

    const [task] = await db.insert(tasksTable).values({
      title: `Замена: ${plan.sickTeacher}`,
      description: plan.summary,
      assigneeName: plan.substituteTeacher,
      assigneeTelegramId: substituteTelegramId,
      priority: "high",
      status: "open",
      sourceText: text,
    }).returning();

    // Update schedule DB to mark substitution
    for (const lesson of plan.lessons) {
      await db.execute(sql`
        UPDATE schedule_entries
        SET teacher_name = ${plan.substituteTeacher},
            is_substitution = 'true',
            substitute_for = ${plan.sickTeacher},
            updated_at = NOW()
        WHERE day_of_week = ${lesson.dayOfWeek}
          AND lesson_number = ${lesson.lessonNumber}
          AND class_name = ${lesson.className}
      `);
    }

    // Send Telegram notification to substitute teacher (if registered in bot)
    if (substituteTelegramId) {
      const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"]!;
      const notifyRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: substituteTelegramId,
          text: plan.notificationText,
          parse_mode: "HTML",
        }),
      });
      const notifyData = await notifyRes.json() as { ok: boolean; description?: string };
      if (!notifyData.ok) {
        logger.warn({ notifyData, substituteTelegramId }, "Telegram notification failed");
      }
    }

    res.json({
      plan,
      task,
      notificationSent: !!substituteTelegramId,
      substituteRegistered,
      substituteTeacherName: plan.substituteTeacher,
    });
  } catch (err) {
    logger.error({ err }, "Error processing substitution");
    res.status(500).json({ error: "Failed to process substitution" });
  }
});

// GET /api/tasks/canteen-report-daily — full daily report with per-class breakdown
tasksRouter.get("/canteen-report-daily", async (_req, res) => {
  try {
    const { generateDailyCanteenReport } = await import("../../bot/canteen-report.js");
    const report = await generateDailyCanteenReport();
    res.json(report);
  } catch (err) {
    logger.error({ err }, "Error generating daily canteen report");
    res.status(500).json({ error: "Failed to generate report" });
  }
});

// POST /api/tasks/canteen-report-daily — manually trigger + send to canteen manager
tasksRouter.post("/canteen-report-daily", async (_req, res) => {
  try {
    const { generateDailyCanteenReport, sendToCanteenManager } = await import("../../bot/canteen-report.js");
    const report = await generateDailyCanteenReport();
    await sendToCanteenManager(report);
    res.json({ ok: true, report });
  } catch (err) {
    logger.error({ err }, "Error dispatching daily canteen report");
    res.status(500).json({ error: "Failed to dispatch report" });
  }
});

// GET /api/tasks/canteen-audit — return latest finalized audit (from memory cache)
tasksRouter.get("/canteen-audit", async (_req, res) => {
  try {
    const { getLatestAudit, generateDailyCanteenReport } = await import("../../bot/canteen-report.js");
    const cached = getLatestAudit();
    if (cached) {
      res.json(cached);
      return;
    }
    // No audit yet — return live DB data as partial snapshot
    const report = await generateDailyCanteenReport();
    const today = new Date().toISOString().slice(0, 10);
    res.json({
      timestamp: new Date().toISOString(),
      reportDate: today,
      cutoffTime: null,
      summary: {
        total_portions: report.summary.totalPortions,
        total_absent: report.summary.totalAbsent,
      },
      classes: report.classes.map((c) => ({
        className: c.className,
        presentCount: c.presentCount,
        absentCount: c.absentCount,
        teacherName: c.teacherName,
        sourceMessage: null,
      })),
      status: "PARTIAL",
      recipient: "Canteen_Manager",
      executiveTable: [
        { parameter: "Всего порций на сегодня", value: String(report.summary.totalPortions) },
        { parameter: "Всего отсутствующих", value: String(report.summary.totalAbsent) },
        { parameter: "Классов подало отчёт", value: String(report.summary.classesReported) },
        { parameter: "Статус отправки", value: "🟡 Ожидает 09:00" },
        { parameter: "Время фиксации", value: "Ещё не закрыто" },
      ],
    });
  } catch (err) {
    logger.error({ err }, "Error fetching canteen audit");
    res.status(500).json({ error: "Failed" });
  }
});

// POST /api/tasks/canteen-finalize — manually trigger the 09:00 audit (admin/demo)
tasksRouter.post("/canteen-finalize", async (_req, res) => {
  try {
    const { finalizeCanteenAudit } = await import("../../bot/canteen-report.js");
    const audit = await finalizeCanteenAudit();
    res.json(audit);
  } catch (err) {
    logger.error({ err }, "Error finalizing canteen audit");
    res.status(500).json({ error: "Failed to finalize audit" });
  }
});

// POST /api/tasks/policy-query — RAG policy assistant
tasksRouter.post("/policy-query", async (req, res) => {
  try {
    const { question } = req.body as { question: string };
    if (!question) return res.status(400).json({ error: "question is required" });
    const answer = await answerPolicyQuestion(question);
    res.json({ question, answer });
  } catch (err) {
    logger.error({ err }, "Error answering policy question");
    res.status(500).json({ error: "Failed to answer question" });
  }
});

// ─── ERP Timeline Endpoints ────────────────────────────────────────────────────

// GET /api/tasks/erp-timeline?name=...&role=teacher|handyman|admin&day=1-7
tasksRouter.get("/erp-timeline", async (req, res) => {
  try {
    const {
      buildTeacherTimeline,
      buildHandymanTimeline,
      buildAdminTimeline,
      isYoungTeacher,
      BELL_SCHEDULE,
    } = await import("../../bot/erp-scheduler.js");
    const { TEACHERS } = await import("../../bot/school_data.js");

    const name = (req.query["name"] as string) ?? "";
    const role = (req.query["role"] as string) ?? "teacher";
    const dayOfWeek = req.query["day"]
      ? parseInt(req.query["day"] as string)
      : new Date().getDay() || 7;
    const date = new Date().toISOString().slice(0, 10);

    if (role === "handyman" || role === "cleaner") {
      // Get pending repair tasks
      const repairs = await db
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.assigneeName, name || "Слесарь"))
        .orderBy(desc(tasksTable.createdAt))
        .limit(6);

      const timeline = buildHandymanTimeline(
        name || "Слесарь",
        dayOfWeek,
        repairs.filter((t) => t.status === "open"),
        date,
      );
      return res.json(timeline);
    }

    if (role === "admin") {
      const adminRole = (name === "Директор") ? "Директор" : "Завуч";

      // Find young teachers with lessons today
      const youngLessons = await db
        .select()
        .from(scheduleTable)
        .where(eq(scheduleTable.dayOfWeek, dayOfWeek))
        .limit(50);

      const observations = youngLessons
        .filter((l) => isYoungTeacher(l.teacherName))
        .slice(0, 3)
        .map((l) => {
          const bell = BELL_SCHEDULE.find((b) => b.lesson === l.lessonNumber);
          return {
            teacherName: l.teacherName,
            subject: l.subjectName,
            className: l.className,
            lessonNumber: l.lessonNumber,
            startTime: bell?.start ?? "09:00",
            endTime: bell?.end ?? "09:45",
          };
        });

      const timeline = buildAdminTimeline(adminRole as "Завуч" | "Директор", adminRole as "Завуч" | "Директор", dayOfWeek, observations, date);
      return res.json(timeline);
    }

    // Default: teacher
    const teacher = TEACHERS.find((t) => t.name === name || t.name.includes(name));
    const subjects = teacher?.subjects ?? [];

    const lessons = await db
      .select()
      .from(scheduleTable)
      .where(
        eq(scheduleTable.dayOfWeek, dayOfWeek)
      )
      .then((rows) => rows.filter((r) => r.teacherName === name || r.teacherName.includes(name)));

    const timeline = buildTeacherTimeline(name, subjects, dayOfWeek, lessons, date);
    res.json(timeline);
  } catch (err) {
    logger.error({ err }, "Error building ERP timeline");
    res.status(500).json({ error: "Failed to build ERP timeline" });
  }
});

// GET /api/tasks/erp-grid?day=1-7 — full school grid (all staff)
tasksRouter.get("/erp-grid", async (req, res) => {
  try {
    const {
      buildTeacherTimeline,
      buildHandymanTimeline,
      buildAdminTimeline,
      isYoungTeacher,
      BELL_SCHEDULE,
    } = await import("../../bot/erp-scheduler.js");
    const { TEACHERS, ADMIN_STAFF } = await import("../../bot/school_data.js");

    const dayOfWeek = req.query["day"]
      ? parseInt(req.query["day"] as string)
      : new Date().getDay() || 7;
    const date = new Date().toISOString().slice(0, 10);

    const allLessons = await db
      .select()
      .from(scheduleTable)
      .where(eq(scheduleTable.dayOfWeek, dayOfWeek));

    const repairs = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.status, "open"))
      .then((rows) => rows.filter((r) => r.assigneeName === "Слесарь" || r.assigneeName === "Завхоз"));

    const youngLessons = allLessons.filter((l) => isYoungTeacher(l.teacherName));

    // Build teacher timelines (top 10 by load)
    const teacherTimelines = TEACHERS.slice(0, 10).map((t) => {
      const lessons = allLessons.filter((l) => l.teacherName === t.name);
      return buildTeacherTimeline(t.name, t.subjects, dayOfWeek, lessons, date);
    });

    // Build handyman timeline
    const handymanTimeline = buildHandymanTimeline("Слесарь", dayOfWeek, repairs, date);

    // Build admin timelines
    const observations = youngLessons.slice(0, 3).map((l) => {
      const bell = BELL_SCHEDULE.find((b) => b.lesson === l.lessonNumber);
      return {
        teacherName: l.teacherName,
        subject: l.subjectName,
        className: l.className,
        lessonNumber: l.lessonNumber,
        startTime: bell?.start ?? "09:00",
        endTime: bell?.end ?? "09:45",
      };
    });
    const zavuchTimeline = buildAdminTimeline("Завуч", "Завуч", dayOfWeek, observations, date);
    const dirTimeline = buildAdminTimeline("Директор", "Директор", dayOfWeek, [], date);

    res.json({
      date,
      dayOfWeek,
      timelines: [...teacherTimelines, handymanTimeline, zavuchTimeline, dirTimeline],
      summary: {
        totalStaff: teacherTimelines.length + 3,
        overloaded: [...teacherTimelines, handymanTimeline].filter((t) => t.heatLevel === "red").length,
        critical: [...teacherTimelines].filter((t) => t.conflicts.length > 0).length,
      },
    });
  } catch (err) {
    logger.error({ err }, "Error building ERP grid");
    res.status(500).json({ error: "Failed to build ERP grid" });
  }
});

// GET /api/tasks/schedule — get today's or specific day schedule
tasksRouter.get("/schedule", async (req, res) => {
  try {
    const dayOfWeek = req.query["day"]
      ? parseInt(req.query["day"] as string)
      : new Date().getDay() || 7;
    const entries = await db
      .select()
      .from(scheduleTable)
      .where(eq(scheduleTable.dayOfWeek, dayOfWeek))
      .orderBy(scheduleTable.lessonNumber, scheduleTable.className);
    res.json({ entries, dayOfWeek });
  } catch (err) {
    logger.error({ err }, "Error fetching schedule");
    res.status(500).json({ error: "Failed to fetch schedule" });
  }
});

// GET /api/tasks/schedule/teacher?name= — full week schedule for one teacher
tasksRouter.get("/schedule/teacher", async (req, res) => {
  const name = (req.query["name"] as string | undefined)?.trim();
  if (!name) { res.status(400).json({ error: "name required" }); return; }
  try {
    const entries = await db
      .select()
      .from(scheduleTable)
      .where(eq(scheduleTable.teacherName, name))
      .orderBy(asc(scheduleTable.dayOfWeek), asc(scheduleTable.lessonNumber));
    res.json({ entries });
  } catch (err) {
    logger.error({ err }, "Error fetching teacher schedule");
    res.status(500).json({ error: "Failed" });
  }
});

// POST /api/tasks/schedule — add a new slot (admin only)
tasksRouter.post("/schedule", async (req, res) => {
  const parse = insertScheduleSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid data", issues: parse.error.issues });
    return;
  }
  try {
    const [created] = await db.insert(scheduleTable).values(parse.data).returning();
    res.status(201).json({ entry: created });
  } catch (err) {
    logger.error({ err }, "Error creating schedule entry");
    res.status(500).json({ error: "Failed to create" });
  }
});

// PUT /api/tasks/schedule/:id — update a slot
tasksRouter.put("/schedule/:id", async (req, res) => {
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parse = insertScheduleSchema.partial().safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid data", issues: parse.error.issues });
    return;
  }
  try {
    const [updated] = await db
      .update(scheduleTable)
      .set({ ...parse.data, updatedAt: new Date() })
      .where(eq(scheduleTable.id, id))
      .returning();
    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ entry: updated });
  } catch (err) {
    logger.error({ err }, "Error updating schedule entry");
    res.status(500).json({ error: "Failed to update" });
  }
});

// DELETE /api/tasks/schedule/:id — remove a slot
tasksRouter.delete("/schedule/:id", async (req, res) => {
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [deleted] = await db
      .delete(scheduleTable)
      .where(eq(scheduleTable.id, id))
      .returning();
    if (!deleted) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ ok: true, deleted });
  } catch (err) {
    logger.error({ err }, "Error deleting schedule entry");
    res.status(500).json({ error: "Failed to delete" });
  }
});

async function sendTaskNotification(telegramId: string, task: { title: string; description: string; priority: string }) {
  const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"];
  if (!BOT_TOKEN) return;

  const priorityEmoji = task.priority === "high" ? "🔴" : task.priority === "medium" ? "🟡" : "🟢";
  const text =
    `📋 <b>Новая задача от директора</b>\n\n` +
    `${priorityEmoji} <b>${task.title}</b>\n\n` +
    `${task.description ? `${task.description}\n\n` : ""}` +
    `<i>Ответьте «Принял» или «Подтверждаю» чтобы подтвердить принятие задачи.</i>`;

  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: telegramId, text, parse_mode: "HTML" }),
  });
}

// GET /api/tasks/lentas?day= — return lenta definitions (filtered by day if provided)
tasksRouter.get("/lentas", (req, res) => {
  const day = req.query["day"] ? parseInt(req.query["day"] as string) : null;
  const lentas = day ? LENTAS.filter((l) => l.dayOfWeek === day) : LENTAS;
  res.json({ lentas });
});

// POST /api/tasks/lentas/validate — check if a proposed slot change conflicts with a lenta
tasksRouter.post("/lentas/validate", (req, res) => {
  const { teacherName, lessonNumber, dayOfWeek } = req.body as {
    teacherName: string;
    lessonNumber: number;
    dayOfWeek: number;
  };
  if (!teacherName || !lessonNumber || !dayOfWeek) {
    res.status(400).json({ error: "teacherName, lessonNumber, dayOfWeek required" });
    return;
  }
  const result = validateLentaConflict(teacherName, lessonNumber, dayOfWeek);
  res.json(result);
});

// GET /api/tasks/heatmap?day= — school-wide teacher load heatmap
tasksRouter.get("/heatmap", async (req, res) => {
  const day = req.query["day"] ? parseInt(req.query["day"] as string) : new Date().getDay() || 1;
  try {
    const scheduleEntries = await db
      .select()
      .from(scheduleTable)
      .where(eq(scheduleTable.dayOfWeek, day));

    // Build teacher × lesson matrix
    const teacherLessons = new Map<string, Set<number>>();
    for (const entry of scheduleEntries) {
      if (!teacherLessons.has(entry.teacherName)) {
        teacherLessons.set(entry.teacherName, new Set());
      }
      teacherLessons.get(entry.teacherName)!.add(entry.lessonNumber);
    }

    const rows = Array.from(teacherLessons.entries()).map(([name, lessonNums]) => {
      const lessons = BELL_SCHEDULE.map((b) => ({
        lessonNumber: b.lesson,
        startTime: b.start,
        endTime: b.end,
        hasLesson: lessonNums.has(b.lesson),
        isLentaSlot: LENTAS.some((l) =>
          l.dayOfWeek === day &&
          l.lessonNumber === b.lesson &&
          l.groups.some((g) => g.teacherName === name || name.includes(g.teacherName.split(" ")[0]!))
        ),
      }));
      const lessonCount = lessonNums.size;
      const heat = lessonCount >= 6 ? "red" : lessonCount >= 4 ? "yellow" : "green";
      return { teacherName: name, lessons, lessonCount, heat };
    }).sort((a, b) => b.lessonCount - a.lessonCount);

    res.json({ day, rows });
  } catch (err) {
    logger.error({ err }, "Heatmap error");
    res.status(500).json({ error: "Failed" });
  }
});

// POST /api/tasks/generate-order — generate official school order via RAG
tasksRouter.post("/generate-order", async (req, res) => {
  const { input } = req.body as { input?: string };
  if (!input?.trim()) {
    res.status(400).json({ error: "input required" });
    return;
  }

  const today = new Date().toLocaleDateString("ru", { day: "numeric", month: "long", year: "numeric" });

  const prompt = `Ты — юрист-секретарь казахстанской школы. Составь официальный приказ по образованию на основании нормативных документов.

НОРМАТИВНАЯ БАЗА:
${ORDERS_CONTEXT}

ЗАДАНИЕ ДИРЕКТОРА: "${input}"

Составь официальный приказ в следующей структуре:
ПРИКАЗ №___
от ${today} г.

Школа Aqbobek

«[КРАТКОЕ НАИМЕНОВАНИЕ]»

На основании: [ссылка на приказы №76, №110 или №130 РК — только релевантные]

ПРИКАЗЫВАЮ:
1. [Первый пункт]
2. [Второй пункт если нужен]
...
N. Контроль за исполнением настоящего приказа возложить на [должность].

Директор школы: _______________ / _______________

Приказ составлен автоматически системой «Цифровой Завуч».

Пиши официальным деловым языком на русском. Заполни все поля конкретно. Не добавляй пояснений вне текста приказа.`;

  try {
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 1500 },
    });
    const orderText = result.text ?? "";
    res.json({ orderText });
  } catch (err) {
    logger.error({ err }, "generate-order error");
    res.status(500).json({ error: "AI generation failed" });
  }
});

export default tasksRouter;
