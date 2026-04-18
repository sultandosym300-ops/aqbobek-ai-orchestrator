/**
 * ERP Scheduler — Universal Staff Orchestration Engine
 * Generates full-day timelines for teachers, handymen, and admin staff.
 * Covers: Lessons · Windows · Duty · Meetings · Lunch · Repair · Observation · Paperwork
 */

// ─── Bell Schedule (Kazakhstan Standard, Aqbobek School) ─────────────────────

export interface BellSlot {
  lesson: number;
  start: string;
  end: string;
}

export interface BreakSlot {
  after: number; // after lesson N
  start: string;
  end: string;
  isLong: boolean;
}

export const BELL_SCHEDULE: BellSlot[] = [
  { lesson: 1, start: "08:00", end: "08:45" },
  { lesson: 2, start: "09:00", end: "09:45" },
  { lesson: 3, start: "10:00", end: "10:45" },
  { lesson: 4, start: "11:05", end: "11:50" },
  { lesson: 5, start: "12:00", end: "12:45" },
  { lesson: 6, start: "13:00", end: "13:45" },
  { lesson: 7, start: "14:00", end: "14:45" },
];

export const BREAK_SCHEDULE: BreakSlot[] = [
  { after: 1, start: "08:45", end: "09:00", isLong: false },
  { after: 2, start: "09:45", end: "10:00", isLong: false },
  { after: 3, start: "10:45", end: "11:05", isLong: true },   // Long break / lunch
  { after: 4, start: "11:50", end: "12:00", isLong: false },
  { after: 5, start: "12:45", end: "13:00", isLong: false },
  { after: 6, start: "13:45", end: "14:00", isLong: false },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export type SlotType =
  | "lesson"
  | "window"       // Free break: check notebooks
  | "duty"         // Floor duty during break
  | "meeting"      // Methodological / dept meeting
  | "lunch"        // Lunch break
  | "inspection"   // Handyman morning inspection
  | "repair"       // Injected repair task
  | "cleaning"     // Cleaner / handyman routine
  | "observation"  // Admin: lesson observation
  | "paperwork"    // Admin: low-priority desk work
  | "reception"    // Admin: parent reception
  | "free";        // Empty slot

export type HeatLevel = "green" | "yellow" | "red";

export interface ERPSlot {
  id: string;
  type: SlotType;
  startTime: string;  // "HH:MM"
  endTime: string;
  title: string;
  description?: string;
  location?: string;
  className?: string;
  subject?: string;
  isInjected?: boolean;   // Was this auto-injected by incident?
  priority: "low" | "normal" | "high" | "critical";
  canCancel?: boolean;    // Admin can mark as non-critical to free up slot
  conflictsWith?: string; // ID of conflicting slot
}

export interface ConflictWarning {
  slotId: string;
  message: string;
  severity: "warn" | "error";
}

export interface StaffTimeline {
  staffName: string;
  staffRole: string;
  date: string;
  dayOfWeek: number;
  slots: ERPSlot[];
  totalLoadMinutes: number;
  lessonMinutes: number;
  dutyMinutes: number;
  meetingMinutes: number;
  heatLevel: HeatLevel;
  conflicts: ConflictWarning[];
}

// ─── DB Lesson Row (minimal) ──────────────────────────────────────────────────

export interface LessonRow {
  lessonNumber: number;
  className: string;
  subjectName: string;
  roomNumber: string | null;
  isSubstitution?: string;
}

// ─── Repair Task (from tasks table) ──────────────────────────────────────────

export interface RepairTask {
  id: number;
  title: string;
  description: string | null;
  priority: string;
}

// ─── Lenta (Slot Group) System ────────────────────────────────────────────────
// "Лента" = одновременная блокировка N учителей + N кабинетов для уровневого обучения

export const MAX_LESSONS_PER_DAY = 6; // Казахстанская норма: не более 6 уроков в день

export interface LentaGroup {
  teacherName: string;
  room: string;
  level: string;        // Beginner / Pre-Intermediate / Intermediate / Upper
  classes: string[];    // Классы чьи ученики попадают в эту группу
}

export interface Lenta {
  id: string;
  name: string;
  subject: string;
  parallel: string;     // Например "3 параллель"
  dayOfWeek: number;
  lessonNumber: number;
  startTime: string;
  endTime: string;
  groups: LentaGroup[];
  color: string;
}

export const LENTAS: Lenta[] = [
  {
    id: "lenta-en-3par-tue",
    name: "Английский — 3 параллель",
    subject: "Ағылшын тілі",
    parallel: "3 параллель",
    dayOfWeek: 2,
    lessonNumber: 3,
    startTime: "10:00",
    endTime: "10:45",
    color: "#8b5cf6",
    groups: [
      { teacherName: "Жомартова Айжан Асылбековна",    room: "201", level: "Beginner",          classes: ["3А"] },
      { teacherName: "Шарафадинова Гулнора Хасановна", room: "203", level: "Pre-Intermediate",   classes: ["3В"] },
      { teacherName: "Касимов Нуркен Сейтахметович",   room: "205", level: "Intermediate",       classes: ["3С"] },
      { teacherName: "Байдирахманова Назгүл Ибрагимовна", room: "207", level: "Upper-Intermediate", classes: ["3А", "3В", "3С"] },
    ],
  },
  {
    id: "lenta-math-5par-wed",
    name: "Алгебра — 5 параллель",
    subject: "алгебра",
    parallel: "5 параллель",
    dayOfWeek: 3,
    lessonNumber: 4,
    startTime: "11:05",
    endTime: "11:50",
    color: "#0891b2",
    groups: [
      { teacherName: "Нажмадинов Марат Бекович",  room: "101", level: "Базовый",      classes: ["5А"] },
      { teacherName: "Жаулбаев Алмас Мухтарович", room: "103", level: "Продвинутый",  classes: ["5В", "5С"] },
    ],
  },
  {
    id: "lenta-kaz-8par-thu",
    name: "Қазақ тілі — 8 параллель",
    subject: "қазақ тілі",
    parallel: "8 параллель",
    dayOfWeek: 4,
    lessonNumber: 2,
    startTime: "09:00",
    endTime: "09:45",
    color: "#16a34a",
    groups: [
      { teacherName: "Жадырасын Мадина Ерланқызы", room: "301", level: "А1-A2", classes: ["8А"] },
      { teacherName: "Сапар Айдана Маратовна",     room: "302", level: "B1-B2", classes: ["8В", "8С"] },
    ],
  },
];

/** Returns the lenta that blocks this teacher at this lesson slot, or null */
export function getLentaConflict(teacherName: string, lessonNumber: number, dayOfWeek: number): Lenta | null {
  return LENTAS.find(
    (l) =>
      l.dayOfWeek === dayOfWeek &&
      l.lessonNumber === lessonNumber &&
      l.groups.some((g) => g.teacherName === teacherName || teacherName.includes(g.teacherName.split(" ")[0]!))
  ) ?? null;
}

/** Check if a proposed move conflicts with any lenta group blocking */
export function validateLentaConflict(
  teacherName: string,
  lessonNumber: number,
  dayOfWeek: number
): { conflict: boolean; lenta?: Lenta; reason?: string } {
  const lenta = getLentaConflict(teacherName, lessonNumber, dayOfWeek);
  if (lenta) {
    return {
      conflict: true,
      lenta,
      reason: `⛔ Лента "${lenta.name}" — слот заблокирован для ${lenta.groups.length} учителей и кабинетов одновременно. Нельзя изменить без перестройки всей ленты.`,
    };
  }
  return { conflict: false };
}

// ─── Duty Assignments (floor rotation by day) ────────────────────────────────

const DUTY_FLOORS = ["1 этаж — вход", "2 этаж — коридор", "3 этаж — рекреация"];

function getDutyFloor(dayOfWeek: number, breakAfter: number): string {
  return DUTY_FLOORS[(dayOfWeek + breakAfter) % DUTY_FLOORS.length]!;
}

// ─── Methodological meeting schedule ─────────────────────────────────────────

const DEPT_MEETINGS: Record<number, { dept: string; subjects: string[] }> = {
  1: { dept: "Математика и ИКТ", subjects: ["алгебра", "геометрия", "информатика", "физика"] },
  2: { dept: "Естественные науки", subjects: ["биология", "химия", "география"] },
  3: { dept: "Языки", subjects: ["қазақ тілі", "орыс тілі", "ағылшын тілі", "қытай тілі"] },
  4: { dept: "Гуманитарные науки", subjects: ["тарихы", "құқық", "психология"] },
  5: { dept: "Физкультура и искусство", subjects: ["дене тәрбиесі", "көркем еңбек", "АӘД"] },
};

function hasDeptMeeting(subjects: string[], dayOfWeek: number): boolean {
  const meeting = DEPT_MEETINGS[dayOfWeek];
  if (!meeting) return false;
  return subjects.some((s) =>
    meeting.subjects.some((ms) => s.toLowerCase().includes(ms) || ms.includes(s.toLowerCase()))
  );
}

// ─── Young Teachers (priority for admin observation) ─────────────────────────

const YOUNG_TEACHERS = [
  "Нажмадинов", "Сапар", "Қайырқұлов", "Жомартова", "Шарафадинова",
  "Байдирахманова", "Жаулбаев", "Касимов", "Жадырасын",
];

export function isYoungTeacher(name: string): boolean {
  return YOUNG_TEACHERS.some((yn) => name.includes(yn));
}

// ─── Minute helpers ───────────────────────────────────────────────────────────

function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function minsToTime(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function slotDuration(slot: ERPSlot): number {
  return timeToMins(slot.endTime) - timeToMins(slot.startTime);
}

function slotsOverlap(a: ERPSlot, b: ERPSlot): boolean {
  return timeToMins(a.startTime) < timeToMins(b.endTime) &&
         timeToMins(b.startTime) < timeToMins(a.endTime);
}

let _slotCounter = 0;
function mkId(prefix: string): string {
  return `${prefix}_${++_slotCounter}_${Date.now()}`;
}

// ─── Heat Level Calculator ────────────────────────────────────────────────────

export function calcHeatLevel(slots: ERPSlot[]): HeatLevel {
  const loadMins = slots
    .filter((s) => s.type !== "free" && s.type !== "lunch")
    .reduce((sum, s) => sum + slotDuration(s), 0);
  // CRITICAL RED: > 5h active load (300 min)
  // YELLOW: 3.5h-5h (210-300 min)
  if (loadMins >= 300) return "red";
  if (loadMins >= 210) return "yellow";
  return "green";
}

// ─── TEACHER TIMELINE BUILDER ─────────────────────────────────────────────────

export function buildTeacherTimeline(
  name: string,
  subjects: string[],
  dayOfWeek: number,
  lessons: LessonRow[],
  date: string,
): StaffTimeline {
  const slots: ERPSlot[] = [];
  const occupied = new Set<number>(); // lesson numbers occupied by actual lessons

  // 1. Add actual lessons
  for (const lesson of lessons) {
    const bell = BELL_SCHEDULE.find((b) => b.lesson === lesson.lessonNumber);
    if (!bell) continue;
    occupied.add(lesson.lessonNumber);
    slots.push({
      id: mkId("lesson"),
      type: "lesson",
      startTime: bell.start,
      endTime: bell.end,
      title: `${lesson.subjectName} — ${lesson.className}`,
      className: lesson.className,
      subject: lesson.subjectName,
      location: lesson.roomNumber ?? "?",
      priority: "normal",
      description: lesson.isSubstitution === "true" ? "⚡ Замена" : undefined,
    });
  }

  // 2. Assign duty during ONE break (if teacher has lessons, pick long break or first break)
  const firstBreak = BREAK_SCHEDULE.find((b) => !b.isLong) ?? BREAK_SCHEDULE[0]!;
  const longBreak = BREAK_SCHEDULE.find((b) => b.isLong)!;

  // Duty on the big break if teacher has a lesson before it (lesson 3)
  const hasMorningLessons = occupied.has(1) || occupied.has(2) || occupied.has(3);
  const hasAfternoonLessons = occupied.has(4) || occupied.has(5) || occupied.has(6);
  const dutyBreak = hasMorningLessons ? longBreak : (hasAfternoonLessons ? firstBreak : null);

  if (dutyBreak) {
    slots.push({
      id: mkId("duty"),
      type: "duty",
      startTime: dutyBreak.start,
      endTime: dutyBreak.end,
      title: `Дежурство — ${getDutyFloor(dayOfWeek, dutyBreak.after)}`,
      location: getDutyFloor(dayOfWeek, dutyBreak.after),
      priority: "normal",
      canCancel: false,
    });
  }

  // 3. Assign "window" slots in free breaks (not the duty break, not long break if duty)
  for (const brk of BREAK_SCHEDULE) {
    if (dutyBreak && brk.after === dutyBreak.after) continue;
    if (brk.isLong) {
      // Long break = lunch for teacher
      slots.push({
        id: mkId("lunch"),
        type: "lunch",
        startTime: brk.start,
        endTime: brk.end,
        title: "Обеденный перерыв",
        priority: "low",
      });
      continue;
    }
    // Check if teacher has lessons on both sides of this break
    const beforeLesson = occupied.has(brk.after);
    const afterLesson = occupied.has(brk.after + 1);
    if (beforeLesson && afterLesson) {
      slots.push({
        id: mkId("window"),
        type: "window",
        startTime: brk.start,
        endTime: brk.end,
        title: "Окно — проверка тетрадей",
        priority: "low",
        canCancel: true,
        description: "Свободная перемена",
      });
    }
  }

  // 4. Methodological meeting (dept-specific, at 14:50 after last lesson)
  if (hasDeptMeeting(subjects, dayOfWeek)) {
    const meetingDept = DEPT_MEETINGS[dayOfWeek]!;
    slots.push({
      id: mkId("meeting"),
      type: "meeting",
      startTime: "14:50",
      endTime: "15:35",
      title: `МО: ${meetingDept.dept}`,
      priority: "normal",
      location: "Учительская",
      description: `Методическое объединение — ${meetingDept.dept}`,
    });
  }

  // Calc load breakdown
  const lessonMins = slots.filter((s) => s.type === "lesson").reduce((acc, s) => acc + slotDuration(s), 0);
  const dutyMins = slots.filter((s) => s.type === "duty").reduce((acc, s) => acc + slotDuration(s), 0);
  const meetingMins = slots.filter((s) => s.type === "meeting").reduce((acc, s) => acc + slotDuration(s), 0);
  const totalLoad = lessonMins + dutyMins + meetingMins;

  return {
    staffName: name,
    staffRole: "Учитель",
    date,
    dayOfWeek,
    slots: slots.sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime)),
    totalLoadMinutes: totalLoad,
    lessonMinutes: lessonMins,
    dutyMinutes: dutyMins,
    meetingMinutes: meetingMins,
    heatLevel: calcHeatLevel(slots),
    conflicts: detectConflicts(slots),
  };
}

// ─── HANDYMAN TIMELINE BUILDER ────────────────────────────────────────────────

export function buildHandymanTimeline(
  name: string,
  dayOfWeek: number,
  pendingRepairs: RepairTask[],
  date: string,
): StaffTimeline {
  const slots: ERPSlot[] = [];

  // Morning inspection (07:30-08:15)
  slots.push({
    id: mkId("inspection"),
    type: "inspection",
    startTime: "07:30",
    endTime: "08:15",
    title: "Утренний обход — осмотр здания",
    location: "Всё здание",
    priority: "normal",
    description: "Проверка коммуникаций, туалетов, классов перед началом уроков",
  });

  // Routine morning tasks (08:15-09:00)
  slots.push({
    id: mkId("cleaning"),
    type: "cleaning",
    startTime: "08:15",
    endTime: "09:00",
    title: "Плановые задачи — утро",
    priority: "low",
    canCancel: true,
    description: "Регламентные технические работы",
  });

  // Inject pending repairs — find slots between lessons during day
  const REPAIR_WINDOWS = [
    { start: "09:00", end: "10:00" },
    { start: "10:45", end: "11:05" },  // Long break
    { start: "11:00", end: "12:00" },
    { start: "13:00", end: "14:00" },
    { start: "14:45", end: "15:30" },
  ];

  let windowIdx = 0;
  for (const repair of pendingRepairs.slice(0, 4)) {
    const win = REPAIR_WINDOWS[windowIdx % REPAIR_WINDOWS.length]!;
    const priority = repair.priority === "high" ? "high" : "normal";
    const durationMins = estimateRepairMinutes(repair.title);
    slots.push({
      id: mkId("repair"),
      type: "repair",
      startTime: win.start,
      endTime: minsToTime(timeToMins(win.start) + durationMins),
      title: repair.title,
      description: repair.description ?? undefined,
      priority: priority as ERPSlot["priority"],
      isInjected: true,
      canCancel: false,
    });
    windowIdx++;
  }

  // Routine afternoon (after 15:00)
  slots.push({
    id: mkId("cleaning"),
    type: "cleaning",
    startTime: "15:00",
    endTime: "16:00",
    title: "Плановая уборка — послеурочная",
    priority: "low",
    canCancel: true,
  });

  // Lunch
  slots.push({
    id: mkId("lunch"),
    type: "lunch",
    startTime: "12:00",
    endTime: "12:30",
    title: "Обеденный перерыв",
    priority: "low",
  });

  const totalLoad = slots
    .filter((s) => s.type !== "free" && s.type !== "lunch")
    .reduce((sum, s) => sum + slotDuration(s), 0);

  return {
    staffName: name,
    staffRole: "Слесарь",
    date,
    dayOfWeek,
    slots: slots.sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime)),
    totalLoadMinutes: totalLoad,
    lessonMinutes: 0,
    dutyMinutes: 0,
    meetingMinutes: 0,
    heatLevel: pendingRepairs.length >= 4 ? "red" : pendingRepairs.length >= 2 ? "yellow" : "green",
    conflicts: detectConflicts(slots),
  };
}

// ─── ADMIN TIMELINE BUILDER ───────────────────────────────────────────────────

export interface AdminObservation {
  teacherName: string;
  subject: string;
  className: string;
  lessonNumber: number;
  startTime: string;
  endTime: string;
}

export function buildAdminTimeline(
  name: string,
  role: "Завуч" | "Директор",
  dayOfWeek: number,
  observations: AdminObservation[],
  date: string,
): StaffTimeline {
  const slots: ERPSlot[] = [];

  // Morning check-in
  slots.push({
    id: mkId("inspection"),
    type: "inspection",
    startTime: "07:45",
    endTime: "08:00",
    title: "Утренний обход школы",
    location: "Всё здание",
    priority: "normal",
  });

  // Parent reception (Mon/Wed/Thu — 08:00-08:30 for Director, 08:00-09:00 for Zavuch)
  if ([1, 3, 4].includes(dayOfWeek)) {
    slots.push({
      id: mkId("reception"),
      type: "reception",
      startTime: "08:00",
      endTime: role === "Директор" ? "08:30" : "09:00",
      title: "Приём родителей",
      location: "Кабинет директора",
      priority: "normal",
    });
  }

  // Lesson observations (for young teachers — scheduled by engine)
  for (const obs of observations.slice(0, 2)) {
    slots.push({
      id: mkId("observation"),
      type: "observation",
      startTime: obs.startTime,
      endTime: obs.endTime,
      title: `Посещение урока — ${obs.teacherName}`,
      description: `${obs.subject} · ${obs.className}`,
      location: `Кабинет`,
      className: obs.className,
      priority: "high",
      canCancel: false,
    });
  }

  // Paperwork blocks (can be cancelled for emergency cover)
  slots.push({
    id: mkId("paperwork"),
    type: "paperwork",
    startTime: "10:00",
    endTime: "11:00",
    title: "Работа с документами",
    priority: "low",
    canCancel: true,
    description: "Может быть отменено при экстренной замене",
  });

  // Department heads meeting (Friday)
  if (dayOfWeek === 5) {
    slots.push({
      id: mkId("meeting"),
      type: "meeting",
      startTime: "14:50",
      endTime: "15:50",
      title: "Совещание с завучами и руководителями МО",
      location: "Конференц-зал",
      priority: "high",
    });
  } else {
    slots.push({
      id: mkId("paperwork"),
      type: "paperwork",
      startTime: "14:00",
      endTime: "15:00",
      title: "Анализ отчётов и документов",
      priority: "low",
      canCancel: true,
    });
  }

  // Lunch
  slots.push({
    id: mkId("lunch"),
    type: "lunch",
    startTime: "12:45",
    endTime: "13:00",
    title: "Обеденный перерыв",
    priority: "low",
  });

  const totalLoad = slots
    .filter((s) => s.type !== "free" && s.type !== "lunch")
    .reduce((sum, s) => sum + slotDuration(s), 0);

  return {
    staffName: name,
    staffRole: role === "Директор" ? "Директор школы" : "Заместитель директора",
    date,
    dayOfWeek,
    slots: slots.sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime)),
    totalLoadMinutes: totalLoad,
    lessonMinutes: 0,
    dutyMinutes: 0,
    meetingMinutes: slots.filter((s) => s.type === "meeting").reduce((acc, s) => acc + slotDuration(s), 0),
    heatLevel: calcHeatLevel(slots),
    conflicts: detectConflicts(slots),
  };
}

// ─── REPAIR INJECTION (Incident → Schedule) ───────────────────────────────────

export interface InjectedRepairResult {
  success: boolean;
  slotStart: string;
  slotEnd: string;
  replacedSlotTitle?: string;
  message: string;
}

/**
 * Calculate time when a repair can be scheduled today.
 * Finds the next "canCancel" or "cleaning" slot in the handyman's day,
 * or the next free window.
 */
export function calcRepairInjectionTime(
  pendingRepairCount: number,
  reportedAt: Date,
  estimatedMinutes: number,
): InjectedRepairResult {
  const nowMins = reportedAt.getHours() * 60 + reportedAt.getMinutes();

  // Available repair windows throughout the school day
  const WINDOWS = [
    { start: "09:00", end: "10:00", label: "Утреннее окно" },
    { start: "10:45", end: "11:05", label: "Большая перемена" },
    { start: "11:00", end: "12:00", label: "Дневное окно" },
    { start: "13:00", end: "14:00", label: "Послеобеденное окно" },
    { start: "14:45", end: "16:00", label: "После уроков" },
  ];

  // Find first window that starts after "now + 5 min"
  const target = nowMins + 5;
  for (let i = pendingRepairCount; i < WINDOWS.length; i++) {
    const win = WINDOWS[i]!;
    const winStart = timeToMins(win.start);
    const available = Math.max(winStart, target);
    const winEnd = timeToMins(win.end);
    if (available + estimatedMinutes <= winEnd) {
      const slotStart = minsToTime(available);
      const slotEnd = minsToTime(available + estimatedMinutes);
      const replaced = pendingRepairCount > 0 ? "Плановые задачи" : undefined;
      return {
        success: true,
        slotStart,
        slotEnd,
        replacedSlotTitle: replaced,
        message: replaced
          ? `⚙️ Вставлено в расписание вместо «${replaced}»: ${slotStart}–${slotEnd}`
          : `⚙️ Запланировано в свободное окно: ${slotStart}–${slotEnd}`,
      };
    }
  }

  // Fallback — after school hours
  return {
    success: true,
    slotStart: "15:30",
    slotEnd: minsToTime(timeToMins("15:30") + estimatedMinutes),
    replacedSlotTitle: "Послеурочная уборка",
    message: "⚙️ Вставлено после уроков: 15:30–" + minsToTime(timeToMins("15:30") + estimatedMinutes),
  };
}

// ─── CONFLICT DETECTOR ────────────────────────────────────────────────────────

export function detectConflicts(slots: ERPSlot[]): ConflictWarning[] {
  const warnings: ConflictWarning[] = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i]!;
      const b = slots[j]!;
      if (slotsOverlap(a, b)) {
        warnings.push({
          slotId: a.id,
          message: `Конфликт: «${a.title}» (${a.startTime}–${a.endTime}) пересекается с «${b.title}»`,
          severity: "error",
        });
      }
    }
  }
  return warnings;
}

// ─── VALIDATE MOVE (Drag-and-Drop Guard) ─────────────────────────────────────

export function validateMove(
  movedSlot: ERPSlot,
  newStart: string,
  allSlots: ERPSlot[],
): { valid: boolean; reason?: string } {
  const duration = slotDuration(movedSlot);
  const newEnd = minsToTime(timeToMins(newStart) + duration);
  const proposed: ERPSlot = { ...movedSlot, startTime: newStart, endTime: newEnd };

  for (const existing of allSlots) {
    if (existing.id === movedSlot.id) continue;
    if (slotsOverlap(proposed, existing)) {
      return {
        valid: false,
        reason: `Конфликт с «${existing.title}» (${existing.startTime}–${existing.endTime})`,
      };
    }
  }

  // Guard: don't move lessons outside bell schedule
  if (movedSlot.type === "lesson") {
    const bell = BELL_SCHEDULE.find((b) => b.start === newStart);
    if (!bell) {
      return { valid: false, reason: "Урок можно ставить только в слоты звонков" };
    }
  }

  return { valid: true };
}

// ─── Repair duration estimator ────────────────────────────────────────────────

export function estimateRepairMinutes(title: string): number {
  const lower = title.toLowerCase();
  if (lower.includes("кран") || lower.includes("течет") || lower.includes("протечка")) return 45;
  if (lower.includes("унитаз") || lower.includes("сантехник")) return 60;
  if (lower.includes("стол") || lower.includes("стул") || lower.includes("парта")) return 20;
  if (lower.includes("дверь") || lower.includes("замок")) return 30;
  if (lower.includes("окно")) return 40;
  if (lower.includes("свет") || lower.includes("лампочка") || lower.includes("розетка")) return 25;
  if (lower.includes("проектор") || lower.includes("компьютер")) return 35;
  return 30; // default
}
