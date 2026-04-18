import { ai } from "@workspace/integrations-gemini-ai";
import { STAFF_LIST } from "../data/orders.js";

export interface ParsedTask {
  title: string;
  description: string;
  assigneeName: string;
  priority: "high" | "medium" | "low";
  dueDate?: string;
}

export async function parseTasksFromText(
  directorText: string
): Promise<ParsedTask[]> {
  const staffNames = STAFF_LIST.map((s) => `${s.name} (${s.role})`).join(", ");

  const prompt = `Ты — AI-помощник директора школы. Разбери голосовую команду директора на отдельные задачи.

Список сотрудников школы:
${staffNames}

Команда директора: "${directorText}"

Выдай JSON-массив задач. Для каждой задачи определи:
- title: краткое название задачи (до 60 символов)
- description: полное описание что нужно сделать
- assigneeName: имя исполнителя из списка сотрудников (найди наиболее подходящего по имени/фамилии/должности)
- priority: приоритет "high" (срочно), "medium" (обычный), "low" (не срочно)
- dueDate: срок выполнения если упомянут (формат YYYY-MM-DD), иначе null

Если несколько задач — создай несколько объектов. 
Если имя не распознано — используй "Не указан".
Отвечай ТОЛЬКО чистым JSON-массивом, без markdown, без пояснений.

Пример ответа: [{"title":"Подготовить актовый зал","description":"Подготовить актовый зал к хакатону","assigneeName":"Айгерим Сунгариева","priority":"medium","dueDate":null}]`;

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { maxOutputTokens: 1024 },
  });

  const text = (result.text ?? "[]").trim();
  const clean = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

  try {
    const parsed = JSON.parse(clean);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [{
      title: directorText.slice(0, 60),
      description: directorText,
      assigneeName: "Не указан",
      priority: "medium",
    }];
  }
}

export interface NutritionData {
  className: string | null;
  totalStudents: number | null;
  absentCount: number | null;
  presentCount: number | null;
  mealCount: number | null;
}

export async function parseNutritionMessage(text: string): Promise<NutritionData | null> {
  const prompt = `Разбери сообщение учителя об отчёте питания. Извлеки данные.

Сообщение: "${text}"

Выдай JSON с полями:
- className: название класса (например "1А", "2Б") или null
- totalStudents: общее число учеников в классе или null
- absentCount: количество отсутствующих или null (если "все на месте" = 0)
- presentCount: количество присутствующих или null
- mealCount: количество порций для столовой (= totalStudents - absentCount) или null

Если это НЕ отчёт питания, верни null.
Отвечай ТОЛЬКО JSON, без markdown.

Примеры:
"1А - 25 детей, 2 болеют" → {"className":"1А","totalStudents":25,"absentCount":2,"presentCount":23,"mealCount":23}
"9А все на месте, 23 ученика" → {"className":"9А","totalStudents":23,"absentCount":0,"presentCount":23,"mealCount":23}
"минус 2" → {"className":null,"totalStudents":null,"absentCount":2,"presentCount":null,"mealCount":null}`;

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { maxOutputTokens: 256 },
  });

  const raw = (result.text ?? "null").trim().replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  if (raw === "null") return null;
  try {
    return JSON.parse(raw) as NutritionData;
  } catch {
    return null;
  }
}
