import { ai } from "@workspace/integrations-gemini-ai";

/** Strip Markdown formatting so Telegram HTML mode doesn't show raw symbols */
function cleanMarkdown(text: string): string {
  return text
    .trim()
    .replace(/\*\*(.*?)\*\*/g, "$1")   // **bold**
    .replace(/\*(.*?)\*/g, "$1")        // *italic*
    .replace(/`{1,3}([\s\S]*?)`{1,3}/g, "$1") // `code` / ```block```
    .replace(/#{1,6}\s+/gm, "")         // ## headings
    .replace(/^\s*[-*+]\s+/gm, "• ")    // bullet points → •
    .replace(/\n{3,}/g, "\n\n")         // collapse triple+ newlines
    .trim();
}

function buildSystemPrompt(teacherName?: string | null, activeClass?: string | null, classSize?: number): string {
  const teacherCtx = teacherName
    ? `Ты говоришь с учителем по имени ${teacherName}${activeClass ? `, классный руководитель/ведущий учитель класса ${activeClass} (${classSize ?? "?"} учеников)` : ""}.`
    : "Ты говоришь с учителем школы.";

  return `Ты — Цифровой Завуч, умный AI-помощник для учителей школы.
${teacherCtx}

Твои задачи:
1. Обрабатывать отчёты по питанию (nutrition reports): фиксировать количество учеников, обедавших сегодня, особые диетические потребности и т.д.
2. Обрабатывать отчёты об инцидентах (incident reports): конфликты между учениками, нарушения дисциплины, травмы и т.д.
3. Отвечать на общие вопросы об учебном процессе.

Когда ты получаешь сообщение от учителя:
- Чётко определи тип сообщения: "отчёт по питанию", "инцидент" или "общий вопрос"
- Дай краткий, чёткий ответ на русском языке
- Подтверди принятие информации и при необходимости задай уточняющие вопросы

Отвечай кратко и по делу. Используй профессиональный, но дружелюбный тон. Всегда отвечай на русском языке.`;
}

const INCIDENT_KEYWORDS = [
  "подрал", "поранил", "избил", "ударил", "укусил", "травм", "порез",
  "кровь", "скорая", "реанимац", "больниц", "инцидент", "происшествие", "драк",
  "конфликт", "угроз", "нож", "оружие", "нарушени", "сбежал", "потерял", "исчез",
  "bullying", "издевательств", "хулиганств", "вандализм", "разбил",
  "падение", "перелом", "потерял сознание", "обморок", "аллергия",
  "отравлени", "пожар", "задымлени", "угарный", "ЧП", "экстренн",
  "помогите", "беда", "несчастный случай",
];

const MAINTENANCE_KEYWORDS_FAST = [
  "кран", "течет", "течёт", "труба", "вода", "канализация", "сантехник", "протечка",
  "затопило", "батарея", "отопление", "стол", "стул", "парта", "дверь", "замок",
  "окно", "мебель", "шкаф", "доска сломал", "сломалась", "сломался",
  "лампочка", "розетка", "проектор", "не включается", "не работает свет",
  "ремонт", "починить", "почините",
];

function hasIncidentKeywords(text: string): boolean {
  const lower = text.toLowerCase();
  return INCIDENT_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}

function hasMaintenanceKeywords(text: string): boolean {
  const lower = text.toLowerCase();
  return MAINTENANCE_KEYWORDS_FAST.some((kw) => lower.includes(kw.toLowerCase()));
}

export async function classifyAndRespond(
  userMessage: string,
  teacherName?: string | null,
  activeClass?: string | null,
  classSize?: number
): Promise<{ response: string; messageType: string }> {
  // Fast keyword pre-check before calling Gemini
  if (hasMaintenanceKeywords(userMessage)) {
    const systemPrompt = buildSystemPrompt(teacherName, activeClass, classSize);
    const responseResult = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { role: "user", parts: [{ text: systemPrompt }] },
        { role: "model", parts: [{ text: "Понял. Готов помочь." }] },
        { role: "user", parts: [{ text: userMessage }] },
      ],
      config: { maxOutputTokens: 512 },
    });
    const response = cleanMarkdown(responseResult.text ?? "Заявка принята. Передаём ответственному сотруднику.");
    return { response, messageType: "maintenance" };
  }

  const classifyPrompt = `Ты — классификатор сообщений для школьной системы. Определи тип сообщения учителя.

Правила:
- "maintenance" — сообщение о поломке, ремонте, неисправности оборудования/мебели/сантехники/электрики в школе.
- "incident" — ЛЮБОЕ сообщение о: драке, травме, конфликте, нарушении порядка, происшествии, пропаже ученика, угрозах, медицинской ситуации (кровь, обморок, скорая), ЧП. При сомнении между "general" и "incident" — выбирай "incident".
- "nutrition" — сообщение о количестве питающихся, обедах, меню, отсутствующих на обеде.
- "general" — ТОЛЬКО нейтральные вопросы/сообщения.

Ответь ТОЛЬКО одним словом: "nutrition", "incident", "maintenance" или "general".

Сообщение: "${userMessage}"`;

  const classifyResult = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: classifyPrompt }] }],
    config: { maxOutputTokens: 10 },
  });

  const rawType = (classifyResult.text ?? "general").trim().toLowerCase();
  let messageType = "general";
  if (rawType.includes("nutrition")) messageType = "nutrition";
  else if (rawType.includes("maintenance")) messageType = "maintenance";
  else if (rawType.includes("incident")) messageType = "incident";

  // Safety net: keyword-based overrides
  if (messageType === "general" && hasMaintenanceKeywords(userMessage)) messageType = "maintenance";
  if (messageType === "general" && hasIncidentKeywords(userMessage)) messageType = "incident";

  const systemPrompt = buildSystemPrompt(teacherName, activeClass, classSize);

  const responseResult = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      { role: "user", parts: [{ text: systemPrompt }] },
      { role: "model", parts: [{ text: "Понял. Готов помочь." }] },
      { role: "user", parts: [{ text: userMessage }] },
    ],
    config: { maxOutputTokens: 1024 },
  });

  const response = cleanMarkdown(responseResult.text ?? "Извините, не удалось обработать запрос. Попробуйте снова.");

  return { response, messageType };
}
