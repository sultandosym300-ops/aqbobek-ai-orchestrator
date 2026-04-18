export interface TeacherRecord {
  name: string;
  subjects: string[];
  classes: string[];
}

export const CLASS_SIZES: Record<string, number> = {
  "7A": 15,
  "7B": 9,
  "7C": 14,
  "8A": 20,
  "8B": 20,
  "8C": 22,
  "8Д": 16,
  "9A": 23,
  "9B": 19,
  "10A": 20,
  "10B": 19,
  "11A": 26,
  "11B": 24,
};

export const TEACHERS: TeacherRecord[] = [
  { name: "Нажмадинов Марат", subjects: ["алгебра", "геометрия", "ҰБТ", "мат.сау"], classes: ["8Д", "11B"] },
  { name: "Есалина Айзада", subjects: ["алгебра", "геометрия", "ҰБТ", "мат.сау"], classes: ["8C", "11A"] },
  { name: "Даулетбаева Сая", subjects: ["алгебра", "геометрия", "ҰБТ", "мат.сау"], classes: ["10A", "10B"] },
  { name: "Жоламан Мейрамбек", subjects: ["алгебра", "геометрия", "ҰБТ", "мат.сау"], classes: ["8A", "9A", "9B", "10A", "10B"] },
  { name: "Арыстанғалиқызы Ақмарал", subjects: ["алгебра", "геометрия"], classes: ["7A", "7C", "8B", "10A", "10B"] },
  { name: "Сулейманов Бегдулла", subjects: ["физика", "ҰБТ"], classes: ["8C", "8Д", "9B", "10A", "10B", "11A", "11B"] },
  { name: "Сунгариева Айгерим Бисенбаевна", subjects: ["физика"], classes: ["7A", "7B", "7C", "8A", "8B", "9A"] },
  { name: "Ахметова Индира", subjects: ["информатика", "ҰБТ", "программалау"], classes: ["8A", "8B", "8C", "8Д", "9A", "9B", "10A", "11A", "11B"] },
  { name: "Сапар Елжан Шакизадаұлы", subjects: ["информатика"], classes: ["7A", "7B", "7C"] },
  { name: "Балтабай Жанболат Бекболатұлы", subjects: ["қазақстан тарихы", "дүниежүзі тарихы"], classes: ["11A", "11B", "10A", "10B"] },
  { name: "Қангерей Қанат", subjects: ["қазақстан тарихы", "дүниежүзі тарихы", "құқық негіздері"], classes: ["7A", "7B", "7C", "9A", "9B", "10A", "11A"] },
  { name: "Ақырап Ақерке", subjects: ["IELTS", "ағылшын тілі"], classes: ["8C", "9A", "9B", "11A", "11B"] },
  { name: "Таңатар Мадина", subjects: ["IELTS", "ағылшын тілі"], classes: ["8A", "8B", "10A", "10B"] },
  { name: "Қайыржанова Аружан", subjects: ["ағылшын тілі", "қытай тілі"], classes: ["7A", "7B", "7C", "8Д"] },
  { name: "Халелова Анель", subjects: ["қазақ тілі", "қазақ әдебиеті"], classes: ["7A", "7B", "7C", "8A", "8B", "8C", "8Д", "9A", "9B", "10A", "10B", "11A", "11B"] },
  { name: "Бактыгулов Аманжол", subjects: ["қазақ тілі", "қазақ әдебиеті", "Абайтану"], classes: ["8Д", "10A", "10B", "11A", "8A"] },
  { name: "Утенова Куралай", subjects: ["қазақ тілі", "қазақ әдебиеті"], classes: ["7A", "7B", "7C", "11B", "8B", "8C"] },
  { name: "Жомартова Айым Кайратқызы", subjects: ["қазақ тілі", "қазақ әдебиеті"], classes: ["8A", "8B", "8C", "9A", "9B"] },
  { name: "Матигулова Гульсара Бактыбергеновна", subjects: ["орыс тілі мен әдебиеті"], classes: ["8C", "8Д", "9A", "9B", "10A", "10B", "11A", "11B"] },
  { name: "Гореева Альфия Махмудовна", subjects: ["орыс тілі мен әдебиеті"], classes: ["7A", "7B", "7C", "8A", "8B"] },
  { name: "Жадырасын Ернұр", subjects: ["география"], classes: ["7A", "7B", "7C", "9A", "9B", "10A", "11A", "11B"] },
  { name: "Ерлан Қуанович", subjects: ["география"], classes: ["8A", "8B", "8C", "8Д", "10A", "10B"] },
  { name: "Касимов Ерлан", subjects: ["география"], classes: ["7C", "8A", "8B"] },
  { name: "Караева Аружан", subjects: ["биология"], classes: ["8A", "8B", "9A", "9B", "11A", "11B"] },
  { name: "Қайырқұлов Нұрсұлтан Амангелдіұлы", subjects: ["биология"], classes: ["7A", "7B", "8C", "8Д", "10A"] },
  { name: "Шарафадинова Айжан Мырзабекқызы", subjects: ["биология"], classes: ["7C"] },
  { name: "Аділов Тлепберген Бекболұлы", subjects: ["дене тәрбиесі"], classes: ["8A", "8C", "8Д", "9A", "9B", "10A", "10B", "11A", "11B"] },
  { name: "Қарабай Айбат Нұрлыбайұлы", subjects: ["дене тәрбиесі"], classes: ["7A", "7B", "7C", "8B"] },
  { name: "Назаров Дастан", subjects: ["химия", "ҰБТ"], classes: ["9A", "9B", "10A", "10B", "11A", "11B"] },
  { name: "Аманғазы Сәнім", subjects: ["химия"], classes: ["7A", "7B", "7C", "8A", "8B", "8C", "8Д"] },
  { name: "Қойшан Ырысжан Асқарбекқызы", subjects: ["көркем еңбек"], classes: ["7A", "7B", "7C", "8A", "8B", "8C", "8Д", "9A", "9B"] },
  { name: "Қазиев Нұртлеу", subjects: ["көркем еңбек"], classes: ["7A", "7B", "7C", "8A", "8B", "8C", "8Д", "9A", "9B"] },
  { name: "Сарқытбаев Н.", subjects: ["АӘД"], classes: ["10A", "10B", "11A", "11B"] },
  { name: "Иван Оралсын", subjects: ["қазақстан тарихы", "дүниежүзі тарихы", "құқық негіздері"], classes: ["8A", "8B", "8C", "8Д", "10A", "10B"] },
  { name: "Байдирахманова Б.С.", subjects: ["алгебра", "геометрия"], classes: ["7C"] },
  { name: "Жаулбаев А.З.", subjects: ["профориентация"], classes: ["11A", "11B"] },
  { name: "Душманова А.Қ.", subjects: ["психология"], classes: ["10A", "10B", "11A", "11B"] },
];

/**
 * Find teachers by full name, last name, or partial name match (fuzzy).
 * Supports: "Ахметова", "Ахметова Индира", "Индира Ахметова"
 */
export function findTeachersByLastName(query: string): TeacherRecord[] {
  const q = query.trim().toLowerCase();
  const queryWords = q.split(/\s+/).filter(Boolean);

  return TEACHERS.filter((t) => {
    const nameLower = t.name.toLowerCase();
    const nameWords = nameLower.split(/\s+/);

    // Exact full name match (highest confidence)
    if (nameLower === q) return true;

    // All query words appear in the teacher's name words
    if (queryWords.length > 1) {
      const allMatch = queryWords.every((qw) =>
        nameWords.some((nw) => nw.startsWith(qw) || qw.startsWith(nw.slice(0, 4)))
      );
      if (allMatch) return true;
    }

    // Single word — match any word in name by prefix (4-char fuzzy)
    return nameWords.some((nw) => nw.startsWith(q) || q.startsWith(nw.slice(0, 4)));
  });
}

// ─── Admin Staff & Maintenance ───────────────────────────────────────────────

export interface AdminStaffRecord {
  name: string;
  role: string;
  /** Aliases / keywords users might type to find this staff member */
  aliases?: string[];
  /** Telegram chat IDs to try in order (can be registered via bot or env) */
  envChatIdKey?: string;
}

export const ADMIN_STAFF: AdminStaffRecord[] = [
  { name: "Директор",  role: "Директор школы",          aliases: ["директор", "director"],                          envChatIdKey: "TELEGRAM_ADMIN_CHAT_ID" },
  { name: "Завуч",     role: "Заместитель директора",    aliases: ["завуч", "замдиректора", "зам директора"],        envChatIdKey: "TELEGRAM_ADMIN_CHAT_ID" },
  { name: "Завхоз",    role: "Заведующий хозяйством",    aliases: ["завхоз", "хозяйство", "завед"],                  envChatIdKey: "TELEGRAM_ADMIN_CHAT_ID" },
  { name: "Слесарь",   role: "Слесарь-сантехник",        aliases: ["слесарь", "сантехник", "слесар"],                envChatIdKey: "TELEGRAM_ADMIN_CHAT_ID" },
];

/**
 * Find an admin staff record by role keyword or name.
 * Завхоз types "Завхоз" → returns the record.
 */
export function findAdminByName(query: string): AdminStaffRecord | null {
  const q = query.trim().toLowerCase();
  return ADMIN_STAFF.find((a) => {
    if (a.name.toLowerCase() === q) return true;
    if (a.role.toLowerCase().includes(q)) return true;
    return a.aliases?.some((alias) => q.includes(alias) || alias.includes(q));
  }) ?? null;
}

export type MaintenanceCategory = "plumbing" | "furniture" | "electrical" | "general";

const MAINTENANCE_KEYWORDS: { keywords: string[]; category: MaintenanceCategory; assignee: string; label: string }[] = [
  {
    keywords: ["кран", "течет", "течёт", "труба", "вода", "канализация", "унитаз", "умывальник", "сантехник", "протечка", "затопило", "батарея", "отопление"],
    category: "plumbing",
    assignee: "Слесарь",
    label: "Сантехника",
  },
  {
    keywords: ["стол", "стул", "парта", "дверь", "замок", "окно", "мебель", "шкаф", "доска", "полка", "вешалка", "сломан", "сломалась", "сломался", "треснул", "упал"],
    category: "furniture",
    assignee: "Завхоз",
    label: "Мебель/оборудование",
  },
  {
    keywords: ["свет", "лампочка", "розетка", "проектор", "компьютер", "интернет", "wifi", "экран", "электричество", "не работает", "не включается", "сгорел"],
    category: "electrical",
    assignee: "Завхоз",
    label: "Электрика/техника",
  },
];

export interface MaintenanceDetection {
  isMaintenanceReport: boolean;
  category: MaintenanceCategory;
  assignee: string;
  categoryLabel: string;
}

export function detectMaintenance(text: string): MaintenanceDetection {
  const lower = text.toLowerCase();
  for (const rule of MAINTENANCE_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return { isMaintenanceReport: true, category: rule.category, assignee: rule.assignee, categoryLabel: rule.label };
    }
  }
  return { isMaintenanceReport: false, category: "general", assignee: "Завхоз", categoryLabel: "Прочее" };
}

/** Returns next available slot ETA as a human-readable string like "11:30" */
export function getMaintenanceETA(offsetMinutes = 0): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() + 15 + offsetMinutes);
  const mins = now.getMinutes();
  const rounded = mins < 30 ? 30 : 0;
  if (rounded === 0) now.setHours(now.getHours() + 1);
  now.setMinutes(rounded);
  now.setSeconds(0);
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

/**
 * Find exact teacher record by full canonical name from TEACHERS list.
 */
export function findTeacherByExactName(name: string): TeacherRecord | undefined {
  const n = name.trim().toLowerCase();
  return TEACHERS.find((t) => t.name.toLowerCase() === n);
}

/**
 * Get total student count for a class
 */
export function getClassSize(className: string): number {
  return CLASS_SIZES[className] ?? 0;
}

/**
 * Parse a delta command like "минус 2", "-2", "2 не пришло", "все на месте" etc.
 * Returns the number of ABSENT students (0 = all present) or null if not a nutrition command.
 */
export function parseDelta(text: string): number | null {
  const t = text.trim().toLowerCase();

  // "все на месте" / "все пришли" / "все присутствуют" / "никто не отсутствует" / "жоқ жоқ"
  if (
    /все\s+(на\s+месте|здесь|пришли|присутству|пришл)/.test(t) ||
    /никто\s+не\s+отсутству/.test(t) ||
    /нет\s+отсутству/.test(t) ||
    /барлығы\s+бар/.test(t) ||
    /0\s*(?:отсутств|не пришл|жоқ)/.test(t)
  ) {
    return 0; // 0 absent = all present
  }

  // "минус N" or "- N"
  const minusMatch = t.match(/(?:минус|-)\s*(\d+)/);
  if (minusMatch) return parseInt(minusMatch[1] ?? "0");

  // "N нет" / "нет N"
  const netMatch = t.match(/(?:^|\s)(\d+)\s*нет\b/) ?? t.match(/\bнет\s+(\d+)/);
  if (netMatch) return parseInt(netMatch[1] ?? "0");

  // "N не пришло" / "N отсутствует" / "N болен" / "N дома"
  const absentMatch = t.match(/(\d+)\s*(?:не пришл|отсутству|болен|больн|дома|жоқ|кел[^ ]*\s*жоқ|пропуска)/);
  if (absentMatch) return parseInt(absentMatch[1] ?? "0");

  // "отсутствует N" / "нет N учеников"
  const absentFirst = t.match(/(?:отсутству[^ ]*|нет)\s+(\d+)/);
  if (absentFirst) return parseInt(absentFirst[1] ?? "0");

  // just a standalone number as first token (e.g. "2" meaning 2 absent)
  // only if very short message
  if (/^\d+$/.test(t) && t.length <= 2) return parseInt(t);

  return null;
}
