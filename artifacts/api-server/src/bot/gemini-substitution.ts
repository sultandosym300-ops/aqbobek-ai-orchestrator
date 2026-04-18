import { ai } from "@workspace/integrations-gemini-ai";
import { TEACHERS, CLASS_SIZES } from "./school_data.js";
import { MAX_LESSONS_PER_DAY } from "./erp-scheduler.js";

export interface SubstitutionPlan {
  sickTeacher: string;
  substituteTeacher: string;
  isAdminFallback: boolean;    // true = no teacher found, завуч/admin assigned
  exceededLoadWarning: boolean; // true = all candidates were near max load
  lessons: Array<{
    className: string;
    lessonNumber: number;
    subjectName: string;
    dayOfWeek: number;
  }>;
  notificationText: string;
  summary: string;
}

export async function findSubstitute(
  sickTeacherQuery: string,
  dayOfWeek: number,
  scheduleEntries: Array<{ className: string; lessonNumber: number; subjectName: string; teacherName: string; dayOfWeek: number }>
): Promise<SubstitutionPlan> {
  // Find the sick teacher
  const q = sickTeacherQuery.toLowerCase();
  const sickTeacher = TEACHERS.find((t) => {
    const nameLower = t.name.toLowerCase();
    const words = nameLower.split(/\s+/);
    return words.some((w) => w.startsWith(q.slice(0, 4)) || q.includes(w));
  });

  const sickName = sickTeacher?.name ?? sickTeacherQuery;

  // Find this teacher's lessons today
  const sickLessons = scheduleEntries.filter(
    (e) => e.teacherName === sickName && e.dayOfWeek === dayOfWeek
  );

  // Count lessons per teacher today (load map)
  const lessonLoadMap = new Map<string, number>();
  for (const entry of scheduleEntries.filter((e) => e.dayOfWeek === dayOfWeek)) {
    lessonLoadMap.set(entry.teacherName, (lessonLoadMap.get(entry.teacherName) ?? 0) + 1);
  }

  // Find which lesson numbers the sick teacher was supposed to cover
  const sickLessonNumbers = new Set(sickLessons.map((l) => l.lessonNumber));

  // For each candidate: check if they have a FREE window at the needed lesson slots
  const sickSubjects = sickTeacher?.subjects ?? [];

  const scoredCandidates = TEACHERS
    .filter((t) => t.name !== sickName)
    .map((t) => {
      const loadToday = lessonLoadMap.get(t.name) ?? 0;
      const subjectMatch = t.subjects.some((s) => sickSubjects.some((ss) => s === ss));
      const wouldExceedLimit = loadToday >= MAX_LESSONS_PER_DAY;

      // Check if the teacher is free during each sick lesson slot
      const teacherBusySlots = new Set(
        scheduleEntries
          .filter((e) => e.dayOfWeek === dayOfWeek && e.teacherName === t.name)
          .map((e) => e.lessonNumber)
      );
      const hasWindowForAllSlots = sickLessonNumbers.size === 0 ||
        [...sickLessonNumbers].every((n) => !teacherBusySlots.has(n));

      return { teacher: t, loadToday, subjectMatch, hasWindowForAllSlots, wouldExceedLimit };
    })
    .filter((c) => c.hasWindowForAllSlots && !c.wouldExceedLimit)
    .sort((a, b) => {
      // Priority: 1) subject match, 2) lower load
      if (a.subjectMatch && !b.subjectMatch) return -1;
      if (!a.subjectMatch && b.subjectMatch) return 1;
      return a.loadToday - b.loadToday;
    });

  // Check if everyone near limit (for warning)
  const allNearLimit = TEACHERS
    .filter((t) => t.name !== sickName)
    .every((t) => (lessonLoadMap.get(t.name) ?? 0) >= MAX_LESSONS_PER_DAY - 1);

  const substitute = scoredCandidates[0]?.teacher;
  const isAdminFallback = !substitute;

  // Завуч is last resort: cancel their paperwork and assign them
  const substituteName = substitute?.name ?? "Завуч";

  const dayNames = ["", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  const dayName = dayNames[dayOfWeek] ?? "Сегодня";

  const lessonsText = sickLessons.length > 0
    ? sickLessons.map((l) => `${l.lessonNumber}-й урок, класс ${l.className} (${l.subjectName})`).join("; ")
    : "уроки не найдены в расписании";

  // Urgent notification — key hackathon feature: "через 15 минут"
  const firstLesson = sickLessons[0];
  const urgencyLine = firstLesson
    ? `⚠️ <b>СРОЧНО: через 15 минут вы ведёте урок в ${firstLesson.className}, каб. ???</b>\n\n`
    : "";

  const adminFallbackNote = isAdminFallback
    ? `\n\n📌 <i>Все учителя заняты или превысили норму нагрузки (${MAX_LESSONS_PER_DAY} уроков). Вы как завуч подключены в качестве последнего резерва. Ваши плановые задачи (документы) отменены на это время.</i>`
    : "";

  const notificationText = sickLessons.length > 0
    ? `${urgencyLine}📋 <b>Замена на ${dayName.toLowerCase()}:</b>\n\n${sickLessons.map((l) => `• Урок ${l.lessonNumber} — класс ${l.className} (${l.subjectName})`).join("\n")}\n\nПричина: ${sickName} заболел(а).${adminFallbackNote}\n\n<i>Ответьте «Принял» для подтверждения.</i>`
    : `⚡ ${substituteName}, вас экстренно назначили на замену ${sickName} на ${dayName.toLowerCase()}. Уточните уроки у администрации.${adminFallbackNote}`;

  const summary = isAdminFallback
    ? `⚠️ Свободных учителей нет — замену взял Завуч. Уроки: ${lessonsText}.`
    : `Учитель ${sickName} заменён на ${substituteName}. Уроки: ${lessonsText}.`;

  return {
    sickTeacher: sickName,
    substituteTeacher: substituteName,
    isAdminFallback,
    exceededLoadWarning: allNearLimit,
    lessons: sickLessons,
    notificationText,
    summary,
  };
}

export async function parseSickTeacherFromText(text: string): Promise<string | null> {
  const teacherNames = TEACHERS.map((t) => t.name).join(", ");

  const prompt = `Определи имя больного учителя из сообщения директора.

Список учителей: ${teacherNames}

Сообщение: "${text}"

Найди имя учителя который болеет или отсутствует. Верни ТОЛЬКО имя учителя точно как в списке, или "null" если не найдено.`;

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { maxOutputTokens: 50 },
  });

  const name = (result.text ?? "null").trim();
  return name === "null" ? null : name;
}
