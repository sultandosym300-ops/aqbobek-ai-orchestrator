import { db } from "@workspace/db";
import { attendanceRecordsTable, registeredTeachersTable, botMessagesTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { ai } from "@workspace/integrations-gemini-ai";
import { logger } from "../lib/logger.js";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ClassPortionRecord {
  className: string;
  classSize: number;
  presentCount: number;
  absentCount: number;
  mealCount: number;
  teacherName: string;
}

export interface DailyCanteenReport {
  generatedAt: string;
  reportDate: string;
  classes: ClassPortionRecord[];
  summary: {
    totalPortions: number;
    totalAbsent: number;
    totalStudents: number;
    classesReported: number;
    coveragePercent: number;
  };
  directorCard: string;
}

export interface CanteenAuditResult {
  timestamp: string;
  reportDate: string;
  cutoffTime: string;
  summary: {
    total_portions: number;
    total_absent: number;
  };
  classes: Array<{
    className: string;
    presentCount: number;
    absentCount: number;
    teacherName: string;
    sourceMessage: string;
  }>;
  status: "FINALIZED_AND_SENT" | "PARTIAL" | "NO_DATA";
  recipient: "Canteen_Manager";
  executiveTable: { parameter: string; value: string }[];
}

// ─── In-memory audit cache ───────────────────────────────────────────────────

let _latestAudit: CanteenAuditResult | null = null;

export function getLatestAudit(): CanteenAuditResult | null {
  return _latestAudit;
}

// ─── NLP: extract class data from a single message ───────────────────────────

interface ExtractedAttendance {
  className: string | null;
  presentCount: number | null;
  absentCount: number | null;
}

/**
 * Fast regex pre-parser — runs before calling Gemini to reduce API usage.
 * Returns null if no class name found (skip message entirely).
 */
function regexExtract(text: string): ExtractedAttendance | null {
  // Class name patterns: "1А", "5В", "10-класс", "3a", "7b"
  const classMatch = text.match(/\b(\d{1,2})\s*[-]?\s*([А-ЯA-Z][а-яa-z]?|[а-яa-z])\b/i);
  if (!classMatch) return null;

  const className = `${classMatch[1]}${classMatch[2]!.toUpperCase()}`;

  // Present: "25 детей", "28 из 30", "22 келеді", "келеді - 22", "приходят 25"
  const presentPatterns = [
    /(\d+)\s*(?:детей|детей|ребёнок|ребенок|учеников|ученик|человек|чел\.?|порций|порции|порц\.?|бала|bala)\b/i,
    /(?:приход[а-я]+|присутств[а-я]+|будет|есть|хватит)\s*[:\-–]?\s*(\d+)/i,
    /(\d+)\s*(?:из|из\s*\d+)\b/i,
    /(?:келеді|keledi|барады|bar)\s*[:\-–]?\s*(\d+)|(\d+)\s*(?:келеді|keledi)/i,
  ];
  let presentCount: number | null = null;
  for (const p of presentPatterns) {
    const m = text.match(p);
    if (m) {
      const v = parseInt(m[1] ?? m[2] ?? "");
      if (!isNaN(v) && v > 0 && v < 200) { presentCount = v; break; }
    }
  }

  // Absent: "3 болеют", "2 жоқ", "нет 4", "absent 2"
  const absentPatterns = [
    /(\d+)\s*(?:болеет|болеют|болен|больн[а-я]+|отсутств[а-я]+|жоқ|жок|нет|ауру|ауырады|sick|absent)/i,
    /(?:болеет|болеют|нет|отсутств[а-я]+|жоқ)\s*[:\-–]?\s*(\d+)/i,
  ];
  let absentCount: number | null = null;
  for (const p of absentPatterns) {
    const m = text.match(p);
    if (m) {
      const v = parseInt(m[1] ?? "");
      if (!isNaN(v) && v >= 0 && v < 100) { absentCount = v; break; }
    }
  }

  return { className, presentCount, absentCount };
}

/**
 * Gemini-powered NLP extractor for a batch of messages.
 * Returns one extraction per message.
 */
async function geminiExtractBatch(
  messages: Array<{ id: number; text: string; teacherName: string | null; activeClass: string | null }>
): Promise<Map<number, ExtractedAttendance>> {
  const result = new Map<number, ExtractedAttendance>();
  if (messages.length === 0) return result;

  const prompt = `Ты — парсер данных столовой казахстанской школы. 
Из каждого сообщения извлеки: класс, количество присутствующих (порций), количество отсутствующих.
Сообщения могут быть на русском, казахском, смешанные.

Примеры ввода:
"1А - 28 детей, 2 болеют" → {"className":"1А","present":28,"absent":2}
"5В: келеді 22, жоқ 3" → {"className":"5В","present":22,"absent":3}
"10-класс: 25 из 27, двое болеют" → {"className":"10А","present":25,"absent":2}

Верни JSON-массив с полями: id, className (string|null), present (int|null), absent (int|null).

Сообщения:
${messages.map((m) => `[${m.id}] ${m.activeClass ? `(класс учителя: ${m.activeClass}) ` : ""}${m.text}`).join("\n")}

Ответ ТОЛЬКО JSON-массив, без пояснений:`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 1000 },
    });

    const raw = (response.text ?? "").trim().replace(/^```json\n?|```$/g, "");
    const parsed = JSON.parse(raw) as Array<{ id: number; className: string | null; present: number | null; absent: number | null }>;

    for (const item of parsed) {
      result.set(item.id, {
        className: item.className,
        presentCount: item.present,
        absentCount: item.absent,
      });
    }
  } catch (err) {
    logger.warn({ err }, "Gemini batch extraction failed — falling back to regex only");
  }

  return result;
}

// ─── Core: finalizeCanteenAudit() — runs at 09:00 ────────────────────────────

export async function finalizeCanteenAudit(): Promise<CanteenAuditResult> {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const cutoff = new Date(now);
  cutoff.setHours(9, 0, 0, 0);

  logger.info({ today, cutoff: cutoff.toISOString() }, "Starting canteen audit finalization");

  // 1. Fetch all bot messages received today before 09:00
  const todayStart = new Date(today + "T00:00:00.000Z");
  const messages = await db
    .select()
    .from(botMessagesTable)
    .where(
      and(
        gte(botMessagesTable.createdAt, todayStart),
        lte(botMessagesTable.createdAt, cutoff)
      )
    );

  // 2. Regex pre-filter — skip irrelevant messages quickly
  const candidates = messages
    .filter((m) => m.messageText && m.messageText.length > 3)
    .map((m) => ({
      id: m.id,
      text: m.messageText,
      teacherName: m.teacherName,
      activeClass: m.activeClass,
      createdAt: m.createdAt,
      regexResult: regexExtract(m.messageText),
    }))
    .filter((m) => m.regexResult !== null || m.activeClass !== null);

  // 3. Gemini NLP for messages that regex couldn't fully parse
  const needGemini = candidates.filter(
    (c) => !c.regexResult?.className || !c.regexResult?.presentCount
  );
  const geminiResults = await geminiExtractBatch(needGemini);

  // 4. Merge regex + gemini results
  type RichRecord = {
    className: string;
    presentCount: number;
    absentCount: number;
    teacherName: string;
    sourceMessage: string;
    ts: Date;
  };
  const extracted: RichRecord[] = [];

  for (const c of candidates) {
    const gemini = geminiResults.get(c.id);
    const className = c.regexResult?.className ?? gemini?.className ?? c.activeClass;
    const present = c.regexResult?.presentCount ?? gemini?.presentCount;
    const absent = c.regexResult?.absentCount ?? gemini?.absentCount ?? 0;

    if (!className || present === null || present === undefined) continue;

    extracted.push({
      className: className.trim().toUpperCase(),
      presentCount: present,
      absentCount: absent,
      teacherName: c.teacherName ?? "Неизвестно",
      sourceMessage: c.text.slice(0, 120),
      ts: c.createdAt,
    });
  }

  // 5. Deduplicate — keep the LATEST message per className
  const dedupMap = new Map<string, RichRecord>();
  for (const r of extracted) {
    const existing = dedupMap.get(r.className);
    if (!existing || r.ts > existing.ts) {
      dedupMap.set(r.className, r);
    }
  }

  const finalClasses = Array.from(dedupMap.values()).sort((a, b) =>
    a.className.localeCompare(b.className)
  );

  // 6. Also merge existing attendance_records (submitted via bot before 09:00)
  const dbRecords = await db
    .select()
    .from(attendanceRecordsTable)
    .where(eq(attendanceRecordsTable.reportDate, today));

  for (const r of dbRecords) {
    if (!dedupMap.has(r.className)) {
      finalClasses.push({
        className: r.className,
        presentCount: r.presentCount,
        absentCount: r.absentCount,
        teacherName: r.teacherName ?? "Неизвестно",
        sourceMessage: r.rawMessage ?? "из базы",
        ts: r.createdAt,
      });
    }
  }

  // 7. Upsert finalized data to attendance_records
  for (const cls of finalClasses) {
    try {
      await db
        .insert(attendanceRecordsTable)
        .values({
          reportDate: today,
          className: cls.className,
          classSize: cls.presentCount + cls.absentCount,
          presentCount: cls.presentCount,
          absentCount: cls.absentCount,
          mealCount: cls.presentCount,
          teacherName: cls.teacherName,
          rawMessage: cls.sourceMessage,
        })
        .onConflictDoUpdate({
          target: [attendanceRecordsTable.reportDate, attendanceRecordsTable.className],
          set: {
            presentCount: cls.presentCount,
            absentCount: cls.absentCount,
            mealCount: cls.presentCount,
            teacherName: cls.teacherName,
            rawMessage: cls.sourceMessage,
            updatedAt: new Date(),
          },
        });
    } catch (err) {
      logger.warn({ err, className: cls.className }, "Upsert failed for class");
    }
  }

  // 8. Calculate totals (CalculateFinalTotal)
  const total_portions = finalClasses.reduce((s, c) => s + c.presentCount, 0);
  const total_absent = finalClasses.reduce((s, c) => s + c.absentCount, 0);

  const status: CanteenAuditResult["status"] =
    finalClasses.length === 0 ? "NO_DATA" : "FINALIZED_AND_SENT";

  const dateLabel = now.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });

  const audit: CanteenAuditResult = {
    timestamp: `${today} 09:00:00`,
    reportDate: today,
    cutoffTime: cutoff.toISOString(),
    summary: { total_portions, total_absent },
    classes: finalClasses.map((c) => ({
      className: c.className,
      presentCount: c.presentCount,
      absentCount: c.absentCount,
      teacherName: c.teacherName,
      sourceMessage: c.sourceMessage,
    })),
    status,
    recipient: "Canteen_Manager",
    executiveTable: [
      { parameter: "Всего порций на сегодня", value: String(total_portions) },
      { parameter: "Всего отсутствующих", value: String(total_absent) },
      { parameter: "Классов подало отчёт", value: String(finalClasses.length) },
      { parameter: "Статус отправки", value: status === "FINALIZED_AND_SENT" ? "✅ Отправлено завстоловой" : "⚠️ Нет данных" },
      { parameter: "Время фиксации", value: `${today} 09:00` },
    ],
  };

  _latestAudit = audit;

  // 9. Send to canteen manager via Telegram
  await sendAuditToCanteenManager(audit, dateLabel);

  logger.info({ total_portions, total_absent, classes: finalClasses.length }, "Canteen audit finalized");
  return audit;
}

// ─── Send audit message to canteen manager ────────────────────────────────────

async function sendAuditToCanteenManager(audit: CanteenAuditResult, dateLabel: string): Promise<void> {
  const adminChatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
  const botToken = process.env["TELEGRAM_BOT_TOKEN"];
  if (!adminChatId || !botToken) {
    logger.warn("TELEGRAM_ADMIN_CHAT_ID not set — canteen audit notification skipped");
    return;
  }

  const { total_portions, total_absent } = audit.summary;

  const text =
    `🍽 <b>Аудит столовой — ${dateLabel}</b>\n\n` +
    `📊 Сводка на 09:00:\n` +
    `• Всего порций: <b>${total_portions}</b>\n` +
    `• Отсутствующих: <b>${total_absent}</b>\n` +
    `• Классов: <b>${audit.classes.length}</b>\n\n` +
    (audit.classes.length > 0
      ? audit.classes.map((c) => `• ${c.className}: ${c.presentCount} порц., отсутств. ${c.absentCount}`).join("\n") + "\n\n"
      : "") +
    `<i>Сводка на ${dateLabel}: Общее количество порций — ${total_portions}. Отсутствующих — ${total_absent}. Подробный отчет доступен в ERP-панели.</i>`;

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: adminChatId, text, parse_mode: "HTML" }),
    });
    logger.info({ total_portions, total_absent }, "Canteen audit sent to admin chat");
  } catch (err) {
    logger.error({ err }, "Failed to send canteen audit to admin chat");
  }
}

// ─── Core: generateDailyCanteenReport() — kept for compatibility ─────────────

export async function generateDailyCanteenReport(): Promise<DailyCanteenReport> {
  const today = new Date().toISOString().slice(0, 10);

  const rows = await db
    .select()
    .from(attendanceRecordsTable)
    .where(eq(attendanceRecordsTable.reportDate, today));

  const classes: ClassPortionRecord[] = rows.map((r) => ({
    className: r.className,
    classSize: r.classSize,
    presentCount: r.presentCount,
    absentCount: r.absentCount,
    mealCount: r.mealCount ?? r.presentCount,
    teacherName: r.teacherName ?? "Неизвестно",
  }));

  const totalPortions = classes.reduce((s, c) => s + c.mealCount, 0);
  const totalAbsent = classes.reduce((s, c) => s + c.absentCount, 0);
  const totalStudents = classes.reduce((s, c) => s + c.classSize, 0);
  const coveragePercent = totalStudents > 0
    ? Math.round((totalPortions / totalStudents) * 100)
    : 0;

  const directorCard =
    `📊 Ежедневный отчёт столовой — ${today}\n\n` +
    `✅ Всего порций: ${totalPortions}\n` +
    `❌ Отсутствуют: ${totalAbsent}\n` +
    `🏫 Классов сдали отчёт: ${classes.length}\n` +
    `📈 Охват питанием: ${coveragePercent}%\n\n` +
    classes
      .sort((a, b) => a.className.localeCompare(b.className))
      .map((c) => `• ${c.className}: ${c.mealCount} порц. (отсутств. ${c.absentCount})`)
      .join("\n");

  return {
    generatedAt: new Date().toISOString(),
    reportDate: today,
    classes,
    summary: { totalPortions, totalAbsent, totalStudents, classesReported: classes.length, coveragePercent },
    directorCard,
  };
}

export async function sendToCanteenManager(report: DailyCanteenReport): Promise<void> {
  logger.info({ totalPortions: report.summary.totalPortions }, "Sending report to canteen manager");
  const adminChatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
  const botToken = process.env["TELEGRAM_BOT_TOKEN"];
  if (adminChatId && botToken) {
    try {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: adminChatId, text: report.directorCard, parse_mode: "HTML" }),
      });
    } catch (err) {
      logger.error({ err }, "Failed to send canteen report to admin chat");
    }
  }
}

// ─── Morning Pinger: 08:30 — remind teachers who haven't sent data ────────────

async function checkMorningReports(): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.reportDate, today));
  const reportedClasses = new Set(rows.map((r) => r.className));

  const allRegistered = await db.select().from(registeredTeachersTable);
  const botToken = process.env["TELEGRAM_BOT_TOKEN"];
  if (!botToken) return;

  for (const reg of allRegistered) {
    if (!reg.activeClass || !reg.telegramUserId) continue;
    if (reportedClasses.has(reg.activeClass)) continue;

    const msg = `⏰ <b>До закрытия сбора — 30 минут!</b>\n\nНе вижу данных по классу <b>${reg.activeClass}</b>.\n\nНапишите сейчас, например:\n«28 из 30, 2 болеют»\n\nВ 09:00 приём данных будет закрыт автоматически 📝`;
    try {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: reg.telegramUserId, text: msg, parse_mode: "HTML" }),
      });
      logger.info({ teacher: reg.teacherName, class: reg.activeClass }, "08:30 report reminder sent");
    } catch (err) {
      logger.error({ err }, "Failed to send morning reminder");
    }
  }
}

// ─── Scheduler ─────────────────────────────────────────────────────────────────

let _auditDoneDate: string | null = null;

function msUntil(targetHour: number, targetMin = 0): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(targetHour, targetMin, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  return target.getTime() - now.getTime();
}

export function scheduleCanteenReport(): void {
  // 08:30 — 30-minute warning ping
  const runMorningPing = async () => {
    try {
      await checkMorningReports();
    } catch (err) {
      logger.error({ err }, "Morning pinger error");
    }
    setTimeout(runMorningPing, msUntil(8, 30));
  };
  setTimeout(runMorningPing, msUntil(8, 30));

  // 09:00 — FINALIZE: close data collection, NLP extraction, send to canteen manager
  const runAudit = async () => {
    const today = new Date().toISOString().slice(0, 10);
    if (_auditDoneDate === today) {
      logger.info("Canteen audit already done today — skipping");
      setTimeout(runAudit, msUntil(9, 0));
      return;
    }
    _auditDoneDate = today;
    try {
      await finalizeCanteenAudit();
    } catch (err) {
      logger.error({ err }, "Canteen audit error");
    }
    setTimeout(runAudit, msUntil(9, 0));
  };

  const delay = msUntil(9, 0);
  const humanDelay = `${Math.round(delay / 60000)} min`;
  logger.info({ nextRunIn: humanDelay }, "Canteen report scheduler armed");
  setTimeout(runAudit, delay);
}
