import { db } from "@workspace/db";
import { botMessagesTable, registeredTeachersTable, attendanceRecordsTable, tasksTable } from "@workspace/db";
import { eq, sql, desc, and } from "drizzle-orm";
import { classifyAndRespond } from "./gemini.js";
import { parseNutritionMessage } from "./gemini-tasks.js";
import { findTeachersByLastName, findAdminByName, getClassSize, parseDelta, TEACHERS, CLASS_SIZES, detectMaintenance, getMaintenanceETA } from "./school_data.js";
import { logger } from "../lib/logger.js";

// ─── Confirmation phrases (case-insensitive, partial match) ─────────────────
const CONFIRMATION_PHRASES = [
  "подтверждаю", "подтверждено", "принял", "принято",
  "сделаю", "сделаю всё", "выполню", "выполнено",
  "окей", "окэй", "ок", "хорошо", "понял", "понято",
  "договорились", "буду", "готово", "сделано",
];

function isConfirmation(text: string): boolean {
  const lower = text.trim().toLowerCase().replace(/[!.]/g, "");
  return CONFIRMATION_PHRASES.some((p) => lower === p || lower.startsWith(p + " ") || lower.endsWith(" " + p));
}

const TELEGRAM_TOKEN = process.env["TELEGRAM_BOT_TOKEN"];
const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;

// In-memory session state per chat (temporary, survives restarts via DB)
const pendingRegistration = new Map<string, { candidates: typeof TEACHERS; step: "confirm_teacher" | "select_class" }>();

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
    chat: { id: number };
    text?: string;
  };
}

async function sendMessage(chatId: number, text: string, keyboard?: object): Promise<void> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
  };
  if (keyboard) body["reply_markup"] = keyboard;

  const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    logger.error({ err, chatId }, "Failed to send Telegram message");
  }
}

function inlineKeyboard(buttons: { text: string; callback_data: string }[][]) {
  return { inline_keyboard: buttons };
}

async function getRegisteredTeacher(telegramUserId: string) {
  const rows = await db
    .select()
    .from(registeredTeachersTable)
    .where(eq(registeredTeachersTable.telegramUserId, telegramUserId))
    .limit(1);
  return rows[0] ?? null;
}

export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  const message = update.message;
  if (!message || !message.text) return;

  const chatId = message.chat.id;
  const from = update.message?.from;
  const telegramUserId = String(from?.id ?? chatId);
  const text = message.text.trim();

  // === /start ===
  if (text === "/start") {
    const teacher = await getRegisteredTeacher(telegramUserId);
    if (teacher) {
      const classInfo = teacher.activeClass
        ? ` Ваш класс: <b>${teacher.activeClass}</b> (${getClassSize(teacher.activeClass)} уч.)`
        : "";
      await sendMessage(
        chatId,
        `👋 С возвращением, <b>${teacher.teacherName}</b>!${classInfo}\n\nПишите ваши отчёты — я всё запишу. Используйте /help для справки или /профиль чтобы сменить класс.`
      );
    } else {
      await sendMessage(
        chatId,
        "👋 <b>Цифровой завуч</b> — AI-помощник школы.\n\n" +
        "Для начала работы введите:\n" +
        "• <b>Учителя</b> — фамилию: <i>Ахметова</i>\n" +
        "• <b>Завхоз</b> — напишите: <i>Завхоз</i>\n" +
        "• <b>Слесарь</b> — напишите: <i>Слесарь</i>\n" +
        "• <b>Завуч/Директор</b> — напишите свою должность"
      );
    }
    return;
  }

  // === /профиль — сменить класс ===
  if (text === "/профиль" || text === "/profile") {
    const teacher = await getRegisteredTeacher(telegramUserId);
    if (!teacher) {
      await sendMessage(chatId, "Вы ещё не зарегистрированы. Введите вашу <b>фамилию</b>.");
      return;
    }
    const teacherRecord = TEACHERS.find((t) => t.name === teacher.teacherName);
    if (!teacherRecord || teacherRecord.classes.length <= 1) {
      await sendMessage(
        chatId,
        `<b>${teacher.teacherName}</b>\nКласс: ${teacher.activeClass ?? "—"}\n\nУ вас только один класс — переключать нечего.`
      );
      return;
    }
    const buttons = teacherRecord.classes.map((c) => [
      { text: `${c} (${getClassSize(c)} уч.)`, callback_data: `setclass:${c}` },
    ]);
    await sendMessage(
      chatId,
      `<b>${teacher.teacherName}</b>\nТекущий класс: <b>${teacher.activeClass ?? "не выбран"}</b>\n\nВыберите класс для отчётов по питанию:`,
      inlineKeyboard(buttons)
    );
    return;
  }

  // === /help ===
  if (text === "/help") {
    const caller = await getRegisteredTeacher(telegramUserId);
    const isAdmin = caller && ["Директор", "Завуч", "Завхоз", "Слесарь"].includes(caller.teacherName);
    if (isAdmin && (caller.teacherName === "Директор" || caller.teacherName === "Завуч")) {
      await sendMessage(
        chatId,
        `📋 <b>Команды директора / завуча:</b>\n\n` +
        `/статус — открытые задачи и инциденты\n` +
        `/задача — создать задачу вручную\n\n` +
        `<b>Голосовые поручения:</b>\n` +
        `Просто напишите: «Ахметовой сдать отчёт до пятницы» — AI создаст задачу и уведомит исполнителя.\n\n` +
        `<b>Примеры:</b>\n` +
        `• «Слесарю починить кран в 211 кабинете»\n` +
        `• «Халелова и Матигулова — методическое собрание в среду в 15:00»\n` +
        `• «Все классные руководители сдают отчёты до понедельника»`
      );
    } else {
      await sendMessage(
        chatId,
        "📋 <b>Команды:</b>\n\n" +
          "/start — начало работы\n" +
          "/профиль — сменить активный класс\n\n" +
          "<b>Отчёт по питанию:</b>\n" +
          "«минус 2» или «-2» — вычтет 2 из общего числа и запишет, сколько сегодня обедает\n" +
          "«плюс 1» — добавит 1 ученика\n\n" +
          "<b>Инцидент:</b>\nОпишите произошедшее — AI зафиксирует и ответит\n\n" +
          "<b>Любой вопрос:</b>\nПросто напишите — отвечу на русском языке"
      );
    }
    return;
  }

  // === Callback queries (button presses) ===
  // Note: callback_query is a separate update type — handled via webhook
  
  // === Check if teacher is registered ===
  const registeredTeacher = await getRegisteredTeacher(telegramUserId);

  // === ADMIN MODES (Директор / Завуч / Завхоз / Слесарь) ===
  const DIRECTOR_ROLES = ["Директор", "Завуч"];
  const WORKER_ROLES   = ["Завхоз", "Слесарь"];
  const isDirectorMode = registeredTeacher && DIRECTOR_ROLES.includes(registeredTeacher.teacherName);
  const isWorkerMode   = registeredTeacher && WORKER_ROLES.includes(registeredTeacher.teacherName);

  if (isDirectorMode) {
    const roleName = registeredTeacher.teacherName;

    // /статус — summary of open tasks and incidents
    if (text === "/статус" || text.toLowerCase() === "статус") {
      const openTasks = await db
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.status, "open"))
        .orderBy(sql`CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`, desc(tasksTable.createdAt))
        .limit(10);

      const inProgress = await db
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.status, "in_progress"))
        .then((r) => r.length);

      const high = openTasks.filter((t) => t.priority === "high");
      const medium = openTasks.filter((t) => t.priority !== "high");

      let msg = `📊 <b>Статус школы — ${new Date().toLocaleDateString("ru", { day: "numeric", month: "long" })}</b>\n\n`;
      msg += `🔴 Срочных: <b>${high.length}</b>  🟡 Обычных: <b>${medium.length}</b>  🔄 В работе: <b>${inProgress}</b>\n\n`;

      if (high.length > 0) {
        msg += `<b>⚠️ Срочные задачи:</b>\n`;
        high.slice(0, 5).forEach((t) => {
          msg += `• ${t.assigneeName}: ${t.title}\n`;
        });
        msg += "\n";
      }

      if (medium.length > 0) {
        msg += `<b>📋 Остальные задачи:</b>\n`;
        medium.slice(0, 5).forEach((t) => {
          msg += `• ${t.assigneeName}: ${t.title}\n`;
        });
      }

      if (openTasks.length === 0) msg += "✅ Все задачи выполнены. Инцидентов нет.";

      await sendMessage(chatId, msg);
      return;
    }

    // Any regular text → voice-to-task creation
    try {
      const { parseTasksFromText } = await import("./gemini-tasks.js");
      const parsedTasks = await parseTasksFromText(text);

      if (parsedTasks.length === 0) {
        await sendMessage(chatId,
          `❓ Не удалось извлечь задачи из вашего сообщения.\n\n` +
          `<i>Попробуйте: «Ахметовой сдать отчёт до пятницы» или /статус для просмотра задач.</i>`
        );
        return;
      }

      const created: string[] = [];
      for (const pt of parsedTasks) {
        // Find assignee Telegram ID
        const allRegistered = await db.select().from(registeredTeachersTable);
        const target = allRegistered.find((r) =>
          pt.assigneeName && (r.teacherName === pt.assigneeName || r.teacherName.includes(pt.assigneeName.split(" ")[0]!))
        );
        const assigneeTelegramId = target?.telegramUserId ?? null;

        const [saved] = await db.insert(tasksTable).values({
          title: pt.title,
          description: pt.description,
          assigneeName: pt.assigneeName,
          assigneeTelegramId,
          priority: pt.priority,
          status: "open",
          dueDate: pt.dueDate ?? undefined,
          sourceText: text,
          createdBy: roleName,
        }).returning();

        // Notify assignee
        if (assigneeTelegramId) {
          const prio = pt.priority === "high" ? "🔴" : pt.priority === "medium" ? "🟡" : "🟢";
          const notifyText =
            `📋 <b>Новая задача от ${roleName}а</b>\n\n` +
            `${prio} <b>${pt.title}</b>\n\n` +
            `${pt.description ? `${pt.description}\n\n` : ""}` +
            `${pt.dueDate ? `📅 Срок: ${pt.dueDate}\n\n` : ""}` +
            `<i>Ответьте «Принял» для подтверждения.</i>`;
          await sendMessage(Number(assigneeTelegramId), notifyText);
        }

        const notified = assigneeTelegramId ? " ✉️" : "";
        created.push(`• <b>${pt.assigneeName}</b>: ${pt.title}${notified}`);
      }

      const summary =
        `✅ <b>Создано ${parsedTasks.length} задач${parsedTasks.length === 1 ? "а" : ""}:</b>\n\n` +
        created.join("\n") +
        `\n\n✉️ — исполнитель уведомлён в Telegram`;

      await sendMessage(chatId, summary);
    } catch (err) {
      logger.error({ err }, "Director voice-to-task error");
      await sendMessage(chatId, "⚠️ Ошибка при обработке поручения. Попробуйте снова.");
    }
    return;
  }

  if (isWorkerMode) {
    const roleName = registeredTeacher.teacherName;

    // /статус — show worker's own pending tasks
    if (text === "/статус" || text.toLowerCase() === "статус") {
      const myTasks = await db
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.assigneeName, roleName))
        .orderBy(sql`CASE status WHEN 'open' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END`, desc(tasksTable.createdAt))
        .limit(8);

      const open = myTasks.filter((t) => t.status === "open" || t.status === "in_progress");

      if (open.length === 0) {
        await sendMessage(chatId, `✅ <b>${roleName}</b>, у вас нет активных задач.`);
      } else {
        let msg = `📋 <b>Ваши задачи (${roleName}):</b>\n\n`;
        open.forEach((t) => {
          const prio = t.priority === "high" ? "🔴" : t.priority === "medium" ? "🟡" : "🟢";
          const status = t.status === "in_progress" ? " 🔄" : "";
          msg += `${prio}${status} ${t.title}\n`;
          if (t.description) msg += `   <i>${t.description.slice(0, 80)}</i>\n`;
          msg += "\n";
        });
        msg += `<i>Ответьте «Принял» на задачу чтобы взять её в работу.</i>`;
        await sendMessage(chatId, msg);
      }
      return;
    }

    // Workers fall through to normal incident/general flow below
  }

  if (!registeredTeacher) {
    // === Registration flow ===
    const pending = pendingRegistration.get(telegramUserId);

    if (pending?.step === "confirm_teacher") {
      // User selects which teacher they are by number
      const num = parseInt(text) - 1;
      if (isNaN(num) || num < 0 || num >= pending.candidates.length) {
        await sendMessage(chatId, "Введите номер из списка.");
        return;
      }
      const selected = pending.candidates[num]!;
      if (selected.classes.length === 0) {
        // Register without a class
        await db.insert(registeredTeachersTable).values({
          telegramUserId,
          telegramUsername: from?.username ?? null,
          teacherName: selected.name,
          activeClass: null,
        });
        pendingRegistration.delete(telegramUserId);
        await sendMessage(chatId, `✅ Вы зарегистрированы как <b>${selected.name}</b>.\n\nТеперь можете писать отчёты и задавать вопросы!`);
      } else if (selected.classes.length === 1) {
        const cls = selected.classes[0]!;
        await db.insert(registeredTeachersTable).values({
          telegramUserId,
          telegramUsername: from?.username ?? null,
          teacherName: selected.name,
          activeClass: cls,
        });
        pendingRegistration.delete(telegramUserId);
        await sendMessage(
          chatId,
          `✅ Вы зарегистрированы как <b>${selected.name}</b>.\nКласс: <b>${cls}</b> — всего <b>${getClassSize(cls)}</b> учеников.\n\nТеперь можете писать отчёты!`
        );
      } else {
        // Ask to choose class
        pendingRegistration.set(telegramUserId, { candidates: [selected], step: "select_class" });
        const classList = selected.classes.map((c, i) => `${i + 1}. ${c} — ${getClassSize(c)} уч.`).join("\n");
        await sendMessage(
          chatId,
          `Вы ведёте несколько классов. Выберите основной класс для отчётов по питанию (введите номер):\n\n${classList}`
        );
      }
      return;
    }

    if (pending?.step === "select_class") {
      const teacher = pending.candidates[0]!;
      const num = parseInt(text) - 1;
      if (isNaN(num) || num < 0 || num >= teacher.classes.length) {
        await sendMessage(chatId, "Введите номер из списка.");
        return;
      }
      const cls = teacher.classes[num]!;
      await db.insert(registeredTeachersTable).values({
        telegramUserId,
        telegramUsername: from?.username ?? null,
        teacherName: teacher.name,
        activeClass: cls,
      });
      pendingRegistration.delete(telegramUserId);
      await sendMessage(
        chatId,
        `✅ Зарегистрированы как <b>${teacher.name}</b>.\nОсновной класс: <b>${cls}</b> — <b>${getClassSize(cls)}</b> учеников.\n\nМожно начинать работу! Для смены класса: /профиль`
      );
      return;
    }

    // First message — check admin staff first (Завхоз, Слесарь, Завуч, Директор)
    const adminMatch = findAdminByName(text);
    if (adminMatch) {
      await db.insert(registeredTeachersTable).values({
        telegramUserId,
        telegramUsername: from?.username ?? null,
        teacherName: adminMatch.name,
        activeClass: null,
      }).onConflictDoUpdate({
        target: registeredTeachersTable.telegramUserId,
        set: { teacherName: adminMatch.name, telegramUsername: from?.username ?? null },
      });
      await sendMessage(
        chatId,
        `✅ Вы зарегистрированы как <b>${adminMatch.name}</b> (${adminMatch.role}).\n\nТеперь вы будете получать уведомления о задачах и инцидентах.\n\nОтвечайте «Принял» на задачи, чтобы подтвердить их принятие.`
      );
      return;
    }

    // Then try teacher name / last name
    const matches = findTeachersByLastName(text);
    if (matches.length === 0) {
      await sendMessage(
        chatId,
        `Не нашёл «<b>${text}</b>» в базе школы.\n\nЕсли вы административный персонал, введите свою должность:\n• <b>Завхоз</b>\n• <b>Слесарь</b>\n• <b>Завуч</b>\n• <b>Директор</b>\n\nДля учителей — введите фамилию: <i>Ахметова</i>`
      );
      return;
    }

    if (matches.length === 1) {
      const teacher = matches[0]!;
      if (teacher.classes.length === 0) {
        await db.insert(registeredTeachersTable).values({
          telegramUserId,
          telegramUsername: from?.username ?? null,
          teacherName: teacher.name,
          activeClass: null,
        });
        await sendMessage(chatId, `✅ Вы зарегистрированы как <b>${teacher.name}</b>. Можно начинать работу!`);
      } else if (teacher.classes.length === 1) {
        const cls = teacher.classes[0]!;
        await db.insert(registeredTeachersTable).values({
          telegramUserId,
          telegramUsername: from?.username ?? null,
          teacherName: teacher.name,
          activeClass: cls,
        });
        await sendMessage(
          chatId,
          `✅ Вы зарегистрированы как <b>${teacher.name}</b>.\nКласс: <b>${cls}</b> — всего <b>${getClassSize(cls)}</b> учеников.\n\nМожно начинать работу!`
        );
      } else {
        pendingRegistration.set(telegramUserId, { candidates: [teacher], step: "select_class" });
        const classList = teacher.classes.map((c, i) => `${i + 1}. ${c} — ${getClassSize(c)} уч.`).join("\n");
        await sendMessage(
          chatId,
          `Найден: <b>${teacher.name}</b>.\nПредметы: ${teacher.subjects.join(", ")}\n\nВы ведёте несколько классов. Выберите основной класс для отчётов по питанию (введите номер):\n\n${classList}`
        );
      }
      return;
    }

    // Multiple matches
    pendingRegistration.set(telegramUserId, { candidates: matches, step: "confirm_teacher" });
    const list = matches.map((t, i) => `${i + 1}. <b>${t.name}</b> — ${t.subjects.slice(0, 2).join(", ")}`).join("\n");
    await sendMessage(chatId, `Найдено несколько совпадений. Выберите вас (введите номер):\n\n${list}`);
    return;
  }

  // === Teacher is registered — handle their message ===
  const teacherName = registeredTeacher.teacherName;
  const activeClass = registeredTeacher.activeClass;
  const classSize = activeClass ? getClassSize(activeClass) : 0;

  // === CONFIRMATION INTENT — must check before nutrition/AI ===
  if (isConfirmation(text)) {
    const handled = await handleConfirmation(telegramUserId, teacherName, chatId);
    if (handled) return;
    // No pending task — fall through to normal AI processing
  }

  // Check for nutrition attendance command — simple first ("минус 2", "все на месте", etc.)
  const simpleDelta = parseDelta(text);
  
  // Also try AI-parsed complex nutrition messages ("1А - 25 детей, 2 болеют")
  let nutritionData: { targetClass: string; classSize: number; absentCount: number; presentCount: number; mealCount: number } | null = null;

  if (simpleDelta !== null && activeClass) {
    const presentCount = classSize - simpleDelta;
    nutritionData = {
      targetClass: activeClass,
      classSize,
      absentCount: simpleDelta,
      presentCount,
      mealCount: presentCount,
    };
  } else if (text.match(/[А-Я]\s*[-—]\s*\d+/i) || text.match(/\d+\s*(детей|учеников|ученик)/i)) {
    // Looks like a complex nutrition message — try AI parsing
    try {
      const parsed = await parseNutritionMessage(text);
      if (parsed && parsed.mealCount !== null) {
        const targetClass = parsed.className ?? activeClass ?? "";
        const parsedClassSize = parsed.totalStudents ?? (targetClass ? getClassSize(targetClass) : classSize);
        const parsedAbsent = parsed.absentCount ?? 0;
        const parsedPresent = parsed.presentCount ?? (parsedClassSize - parsedAbsent);
        const parsedMeals = parsed.mealCount ?? parsedPresent;
        if (targetClass) {
          nutritionData = {
            targetClass,
            classSize: parsedClassSize,
            absentCount: parsedAbsent,
            presentCount: parsedPresent,
            mealCount: parsedMeals,
          };
        }
      }
    } catch (err) {
      logger.warn({ err }, "AI nutrition parse failed, falling through");
    }
  }

  if (nutritionData) {
    const { targetClass, absentCount: absent, presentCount: present, mealCount: meals, classSize: sz } = nutritionData;
    const absentDisplay =
      absent === 0 ? "все на месте" : absent === 1 ? "1 отсутствует" : `${absent} отсутствуют`;

    const responseText =
      `✅ Данные по <b>${targetClass}</b> приняты: ` +
      `<b>${present} ученик${present === 1 ? "" : present < 5 ? "а" : "ов"}</b> из ${sz}\n` +
      `Порций для столовой: <b>${meals}</b> (${absentDisplay})`;

    const today = new Date().toISOString().slice(0, 10);

    await db.insert(botMessagesTable).values({
      telegramUserId,
      telegramUsername: from?.username ?? null,
      firstName: from?.first_name ?? null,
      lastName: from?.last_name ?? null,
      chatId: String(chatId),
      messageText: text,
      messageType: "nutrition",
      aiResponse: responseText,
      teacherName,
      activeClass: targetClass,
    });

    // Upsert attendance record for today + class with meal count
    await db.execute(sql`
      INSERT INTO attendance_records (report_date, class_name, class_size, absent_count, present_count, meal_count, teacher_name, telegram_user_id, raw_message, created_at, updated_at)
      VALUES (${today}, ${targetClass}, ${sz}, ${absent}, ${present}, ${meals}, ${teacherName}, ${telegramUserId}, ${text}, NOW(), NOW())
      ON CONFLICT (report_date, class_name)
      DO UPDATE SET
        absent_count = ${absent},
        present_count = ${present},
        meal_count = ${meals},
        teacher_name = ${teacherName},
        raw_message = ${text},
        updated_at = NOW()
    `);

    await sendMessage(chatId, responseText);
    return;
  }

  // General/incident/maintenance — send to Gemini AI with teacher context
  try {
    const contextualMessage = activeClass
      ? `[Учитель: ${teacherName}, класс: ${activeClass}, учеников: ${classSize}]\n${text}`
      : `[Учитель: ${teacherName}]\n${text}`;

    const { response, messageType } = await classifyAndRespond(contextualMessage, teacherName, activeClass, classSize);

    await db.insert(botMessagesTable).values({
      telegramUserId,
      telegramUsername: from?.username ?? null,
      firstName: from?.first_name ?? null,
      lastName: from?.last_name ?? null,
      chatId: String(chatId),
      messageText: text,
      messageType,
      aiResponse: response,
      teacherName,
      activeClass,
    });

    // === MAINTENANCE AUTO-DISPATCH ===
    if (messageType === "maintenance") {
      await handleMaintenanceDispatch(text, teacherName, chatId);
    }

    // === INCIDENT AUTO-TASK CREATION ===
    if (messageType === "incident") {
      await handleIncidentDispatch(text, teacherName, activeClass, chatId);
    }

    await sendMessage(chatId, response);
  } catch (err) {
    logger.error({ err }, "Error handling message");
    await sendMessage(chatId, "⚠️ Произошла ошибка при обработке. Попробуйте снова.");
  }
}

// ─── Incident category labels ────────────────────────────────────────────────
const INCIDENT_CATEGORY_MAP: { keywords: string[]; label: string; assignee: string }[] = [
  {
    keywords: ["кран", "течет", "течёт", "труба", "вода", "затопило", "протечка", "сантехник"],
    label: "Сантехника", assignee: "Слесарь",
  },
  {
    keywords: ["стол", "стул", "парта", "шкаф", "дверь", "замок", "мебель", "сломал", "сломался", "сломалась"],
    label: "Мебель/оборудование", assignee: "Завхоз",
  },
  {
    keywords: ["лампочка", "розетка", "проектор", "свет", "электр"],
    label: "Электрика", assignee: "Завхоз",
  },
  {
    keywords: ["драка", "конфликт", "травм", "кровь", "скорая", "обморок", "пропал", "исчез", "угроза", "нож", "ЧП"],
    label: "Инцидент с учеником", assignee: "Завуч",
  },
];

function classifyIncident(text: string): { label: string; assignee: string } {
  const lower = text.toLowerCase();
  for (const cat of INCIDENT_CATEGORY_MAP) {
    if (cat.keywords.some((kw) => lower.includes(kw))) {
      return { label: cat.label, assignee: cat.assignee };
    }
  }
  return { label: "Происшествие", assignee: "Завуч" };
}

// === INCIDENT AUTO-TASK CREATION ===
async function handleIncidentDispatch(
  text: string,
  reporterName: string,
  activeClass: string | null,
  reporterChatId: number
): Promise<void> {
  try {
    const { label, assignee } = classifyIncident(text);
    const classCtx = activeClass ? ` (класс ${activeClass})` : "";

    // Create high-priority task in DB
    const [task] = await db.insert(tasksTable).values({
      title: `Инцидент: ${label}`,
      description: `Сообщение от ${reporterName}${classCtx}: «${text.slice(0, 250)}»`,
      assigneeName: assignee,
      priority: "high",
      status: "open",
      sourceText: text,
      createdBy: "bot-auto",
    }).returning();

    // Find assignee's Telegram ID from registered_teachers
    const assigneeRow = await db
      .select()
      .from(registeredTeachersTable)
      .where(eq(registeredTeachersTable.teacherName, assignee))
      .limit(1);

    const assigneeTelegramId = assigneeRow[0]?.telegramUserId ?? null;

    // Update task with assigneeTelegramId if found
    if (assigneeTelegramId && task) {
      await db
        .update(tasksTable)
        .set({ assigneeTelegramId })
        .where(eq(tasksTable.id, task.id));
    }

    // === ERP: Inject repair into handyman's schedule ===
    let scheduleInjectionMsg = "";
    if (assignee === "Слесарь" || assignee === "Завхоз") {
      try {
        const { calcRepairInjectionTime, estimateRepairMinutes } = await import("./erp-scheduler.js");
        // Count pending repairs for this assignee to find next free slot
        const pendingCount = await db
          .select()
          .from(tasksTable)
          .where(and(eq(tasksTable.assigneeName, assignee), eq(tasksTable.status, "open")))
          .then((rows) => rows.length - 1); // -1 because we just inserted

        const estMins = estimateRepairMinutes(text);
        const injection = calcRepairInjectionTime(Math.max(0, pendingCount), new Date(), estMins);
        scheduleInjectionMsg = `\n📅 ${injection.message}`;
        logger.info({ injection, assignee }, "ERP repair slot injected");
      } catch (injErr) {
        logger.warn({ injErr }, "ERP injection failed (non-critical)");
      }
    }

    // Notify assignee with schedule time
    if (assigneeTelegramId) {
      const notifyText =
        `🚨 <b>Срочный инцидент!</b>\n\n` +
        `📋 Категория: <b>${label}</b>\n` +
        `👤 Сообщил: <b>${reporterName}</b>${classCtx}\n\n` +
        `💬 «${text.slice(0, 300)}»` +
        scheduleInjectionMsg +
        `\n\n<i>Ответьте «Принял» для подтверждения.</i>`;
      await sendMessage(Number(assigneeTelegramId), notifyText);
    }

    // Always notify admin chat
    const adminChatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
    if (adminChatId) {
      const adminText =
        `🚨 <b>ИНЦИДЕНТ зафиксирован</b>\n\n` +
        `📋 Тип: <b>${label}</b>\n` +
        `👤 Сообщил: <b>${reporterName}</b>${classCtx}\n` +
        `🔧 Назначено: <b>${assignee}</b>` +
        scheduleInjectionMsg + `\n\n` +
        `💬 «${text.slice(0, 300)}»`;
      await sendMessage(Number(adminChatId), adminText);
    }

    logger.info({ label, assignee, reporterName }, "Incident task created");
  } catch (err) {
    logger.error({ err }, "Incident dispatch error");
  }
}

// === CONFIRMATION HANDLER ===
async function handleConfirmation(
  telegramUserId: string,
  teacherName: string,
  chatId: number,
): Promise<boolean> {
  try {
    // Find most recent open task assigned to this teacher via Telegram ID
    const rows = await db
      .select()
      .from(tasksTable)
      .where(
        and(
          eq(tasksTable.assigneeTelegramId, telegramUserId),
          eq(tasksTable.status, "open"),
        )
      )
      .orderBy(desc(tasksTable.createdAt))
      .limit(1);

    const task = rows[0];
    if (!task) return false; // No pending task — let normal flow handle it

    // Update task status to in_progress
    await db
      .update(tasksTable)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(eq(tasksTable.id, task.id));

    // Structured confirmation response to teacher
    const confirmText =
      `✅ <b>Статус изменён</b>\n\n` +
      `📋 Задача: <b>${task.title}</b>\n` +
      `👤 Исполнитель: <b>${task.assigneeName}</b>\n` +
      `🔄 Статус: <b>В работе</b>\n\n` +
      `${task.description ? `📝 ${task.description}\n\n` : ""}` +
      `Директор уведомлён. Спасибо за подтверждение!`;

    await sendMessage(chatId, confirmText);

    // Notify admin/director
    const adminChatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
    if (adminChatId) {
      const adminText =
        `✅ <b>Задача подтверждена исполнителем</b>\n\n` +
        `📋 Задача: <b>${task.title}</b>\n` +
        `👤 Исполнитель: <b>${task.assigneeName}</b>\n` +
        `🔄 Статус: <b>В работе</b>\n\n` +
        `${task.description ? `📝 ${task.description}` : ""}`;
      await sendMessage(Number(adminChatId), adminText);
    }

    logger.info({ taskId: task.id, teacherName }, "Task confirmed by assignee");
    return true;
  } catch (err) {
    logger.error({ err }, "Confirmation handler error");
    return false;
  }
}

// === MAINTENANCE AUTO-DISPATCH ===
async function handleMaintenanceDispatch(
  text: string,
  reporterName: string,
  reporterChatId: number
): Promise<void> {
  try {
    const detection = detectMaintenance(text);
    const eta = getMaintenanceETA();
    const assigneeName = detection.assignee;

    // Create task in DB
    await db.insert(tasksTable).values({
      title: `Ремонт: ${detection.categoryLabel}`,
      description: `Заявка от ${reporterName}: «${text.slice(0, 200)}»`,
      assigneeName,
      priority: "high",
      status: "open",
      sourceText: text,
      createdBy: "bot-auto",
    });

    // Try to notify via TELEGRAM_ADMIN_CHAT_ID (director's chat or admin group)
    const adminChatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
    if (adminChatId) {
      const notifyText =
        `🔧 <b>Новая заявка на ремонт</b>\n\n` +
        `📍 Категория: <b>${detection.categoryLabel}</b>\n` +
        `👤 Исполнитель: <b>${assigneeName}</b>\n` +
        `⏱ Ожидаемое время: <b>${eta}</b>\n\n` +
        `💬 Сообщение от ${reporterName}:\n«${text}»`;
      await sendMessage(Number(adminChatId), notifyText);
    }

    // Send confirmation back to reporter (after a short delay so it comes after AI response)
    setTimeout(async () => {
      await sendMessage(
        reporterChatId,
        `🔧 <b>Заявка зарегистрирована!</b>\n\n` +
        `Назначен: <b>${assigneeName}</b>\n` +
        `Тип: ${detection.categoryLabel}\n` +
        `⏱ Ориентировочное время: <b>${eta}</b>\n\n` +
        `Задача создана в системе директора. Специалист уведомлён.`
      );
    }, 500);
  } catch (err) {
    logger.error({ err }, "Maintenance dispatch error");
  }
}

// Handle callback queries (inline button presses)
export async function handleCallbackQuery(callbackQuery: {
  id: string;
  from: { id: number; username?: string };
  message?: { chat: { id: number } };
  data?: string;
}): Promise<void> {
  // ALWAYS answer the callback first — prevents infinite Telegram spinner
  await fetch(`${TELEGRAM_API}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQuery.id }),
  });

  const chatId = callbackQuery.message?.chat.id;
  const data = callbackQuery.data;
  if (!chatId || !data) return;

  const telegramUserId = String(callbackQuery.from.id);

  if (data.startsWith("setclass:")) {
    const cls = data.replace("setclass:", "");

    const result = await db
      .update(registeredTeachersTable)
      .set({ activeClass: cls, updatedAt: new Date() })
      .where(eq(registeredTeachersTable.telegramUserId, telegramUserId))
      .returning({ id: registeredTeachersTable.id, teacherName: registeredTeachersTable.teacherName });

    if (result.length === 0) {
      logger.warn({ telegramUserId, cls }, "setclass callback: teacher not found in DB");
      await sendMessage(chatId, `⚠️ Не удалось сменить класс — вы не зарегистрированы. Напишите фамилию для регистрации.`);
      return;
    }

    logger.info({ telegramUserId, cls, teacher: result[0]?.teacherName }, "Active class updated via /профиль");
    await sendMessage(
      chatId,
      `✅ Активный класс изменён на <b>${cls}</b> (${getClassSize(cls)} уч.)\n\nТеперь ваши отчёты по питанию будут записываться для этого класса.`
    );
  }
}

export async function setWebhook(webhookUrl: string): Promise<boolean> {
  const url = `${TELEGRAM_API}/setWebhook`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: webhookUrl }),
  });
  const data = (await res.json()) as { ok: boolean; description?: string };
  logger.info({ data }, "Set webhook result");
  return data.ok;
}

export async function deleteWebhook(): Promise<void> {
  await fetch(`${TELEGRAM_API}/deleteWebhook`, { method: "POST" });
}
