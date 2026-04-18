import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Badge } from "@/components/ui/badge";
import { Calendar, User, Coffee, BookOpen, Users, Wrench, Shield, ClipboardList, RefreshCw } from "lucide-react";
import scheduleData from "@/data/schedule.json";
import workloadData from "@/data/workload.json";
import { useGetSchedule } from "@workspace/api-client-react";

function useLiveSubstitutions() {
  const today = (() => { const d = new Date().getDay(); return d === 0 ? 7 : d; })();
  return useGetSchedule({ day: today }, { query: { refetchInterval: 30000, staleTime: 15000 } });
}

type Lesson = {
  lessonNum: number;
  time: string;
  classes: Record<string, { subject: string; room: string }>;
};
type Day = { dayKz: string; dayRu: string; dayNum: number; lessons: Lesson[] };
type Teacher = { num: number; name: string; subjects: string[]; weeklyHours: number };

const days = scheduleData as Day[];
const teachers = workloadData as Teacher[];

const ADMIN_STAFF = [
  {
    name: "Директор",
    role: "Директор школы",
    icon: Shield,
    schedule: {
      1: ["", "Обход классов (1 этаж)", "Встреча с родителями", "", "Методический совет", "Работа с документами", "Посещение урока математики 7А", ""],
      2: ["Планерка с завучами", "", "Работа с документами", "Собеседование (новый учитель)", "", "Посещение урока физики 9Б", "Совет директоров", ""],
      3: ["", "Работа с бюджетом", "Встреча с родителями", "", "Обход классов (2 этаж)", "Методический совет", "", ""],
      4: ["Посещение урока математики 8А", "", "Работа с документами", "Встреча с завхозом", "", "", "Педсовет", ""],
      5: ["", "Обход классов", "Работа с документами", "", "Встреча с родителями", "Подготовка отчётов", "", ""],
    },
    color: "bg-violet-100 text-violet-800 border-violet-200",
  },
  {
    name: "Завуч",
    role: "Заместитель директора",
    icon: ClipboardList,
    schedule: {
      1: ["Разработка расписания", "Посещение урока 7А", "", "Методический совет", "Работа с журналами", "", "Встреча с молодыми педагогами", ""],
      2: ["", "Проверка тетрадей (контроль)", "Посещение урока 8Б", "", "Работа с документами", "Планерка", "", ""],
      3: ["Методический совет", "", "Посещение урока 9А", "Работа с расписанием", "", "Встреча с родителями", "Подготовка отчёта", ""],
      4: ["", "Посещение урока 7Б", "Работа с документами", "", "Семинар для учителей", "Методический совет", "", ""],
      5: ["Подготовка недельного отчёта", "", "Посещение урока 11А", "Работа с журналами", "", "", "Встреча с педагогами", ""],
    },
    color: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  {
    name: "Завхоз",
    role: "Заведующий хозяйством",
    icon: Wrench,
    schedule: {
      1: ["Плановый обход (1 этаж)", "Плановый обход (2 этаж)", "Проверка столовой", "", "Закупки (оборудование)", "Встреча с поставщиком", "", ""],
      2: ["Плановый обход", "", "Проверка санузлов", "Замена лампочки (кб. 5)", "Заявка на закупку", "", "Починить окно (кб. 12)", ""],
      3: ["Плановый обход", "Инвентаризация", "", "Встреча со слесарем", "Заявка на ремонт", "", "Проверка столовой", ""],
      4: ["Плановый обход", "", "Починить парту (кб. 12)", "Плановое ТО котельной", "", "Закупки (хоз. инвентарь)", "Отчёт о расходах", ""],
      5: ["Плановый обход", "Уборка актового зала", "", "Проверка пожарной безопасности", "", "Итоговый обход", "", ""],
    },
    color: "bg-amber-100 text-amber-800 border-amber-200",
  },
  {
    name: "Слесарь",
    role: "Слесарь-сантехник",
    icon: Wrench,
    schedule: {
      1: ["Плановый обход труб", "", "Проверка котельной", "Профилактика батарей", "", "", "", ""],
      2: ["", "Замена крана (ст. 2)", "Проверка канализации", "", "Обслуживание ТО", "", "", ""],
      3: ["Плановый обход", "", "Починить кран (умывальник)", "", "Профилактика насосов", "", "", ""],
      4: ["", "Плановый обход", "Замена прокладок (кб. 7)", "", "Обслуживание котельной", "", "", ""],
      5: ["Плановый обход", "", "Генеральная проверка ИС", "", "", "", "", ""],
    },
    color: "bg-orange-100 text-orange-800 border-orange-200",
  },
];

function extractTeacherFromSubject(subject: string): string {
  if (!subject) return "";
  // Лента format: "Math(TeacherA, TeacherB)/english(TeacherC)"
  if (subject.includes("/")) {
    return subject;
  }
  const words = subject.trim().split(/\s+/).filter(Boolean);
  // Find where teacher name starts: first word that starts with a Cyrillic uppercase after position 0
  for (let i = 1; i < words.length; i++) {
    const w = words[i]!;
    if (/^[А-ЯЁІҢҮҚҒШЩӨДЗЖЫХФВЬЪ]/.test(w) && w.length >= 3) {
      return words.slice(i).join(" ");
    }
  }
  return words.slice(-2).join(" ");
}

function extractSubjectOnly(subject: string): string {
  if (!subject) return "";
  if (subject.includes("/")) return "Лента (несколько предметов)";
  const words = subject.trim().split(/\s+/).filter(Boolean);
  const teacherStart = words.findIndex((w, i) =>
    i > 0 && /^[А-ЯЁІҢҮҚҒШЩӨДЗЖЫХФВЬЪ]/.test(w) && w.length >= 3
  );
  return teacherStart > 0 ? words.slice(0, teacherStart).join(" ") : words[0] ?? subject;
}

function teacherMatchesCell(teacherName: string, subject: string): boolean {
  if (!subject || !teacherName) return false;
  const nameParts = teacherName.trim().toLowerCase().split(/\s+/);
  const subjectLower = subject.toLowerCase();
  // Check if any significant part of the teacher name appears in the subject
  return nameParts.some((part) => part.length >= 4 && subjectLower.includes(part));
}

function buildTeacherWeekSchedule(teacherName: string) {
  const week: Record<number, (null | { className: string; subject: string; room: string; lessonNum: number; time: string })[]> = {};
  for (const day of days) {
    week[day.dayNum] = day.lessons.map((lesson) => {
      for (const [cls, info] of Object.entries(lesson.classes)) {
        if (teacherMatchesCell(teacherName, info.subject)) {
          return {
            className: cls,
            subject: extractSubjectOnly(info.subject),
            room: info.room,
            lessonNum: lesson.lessonNum,
            time: lesson.time,
          };
        }
      }
      return null;
    });
  }
  return week;
}

const LESSON_TIMES = [
  "08.00–08.45",
  "09.05–09.50",
  "10.10–10.55",
  "11.00–11.45",
  "11.50–12.35",
  "13.05–13.50",
  "14.20–15.00",
  "15.05–15.45",
  "16.00–16.45",
];

type StaffType = {
  type: "teacher";
  teacher: Teacher;
} | {
  type: "admin";
  admin: typeof ADMIN_STAFF[0];
};

export default function StaffSchedulePage() {
  const [selected, setSelected] = React.useState<StaffType>({ type: "teacher", teacher: teachers[0]! });

  const todayNum = (() => { const d = new Date().getDay(); return d === 0 ? 7 : d; })();

  const { data: liveSchedule } = useLiveSubstitutions();

  // Build a lookup: "teacherName|lessonNum" => substituteFor (original teacher)
  const substitutionMap = React.useMemo(() => {
    const map = new Map<string, { substituteFor: string; newTeacher: string }>();
    if (!liveSchedule?.entries) return map;
    for (const e of liveSchedule.entries) {
      if (e.isSubstitution === "true" && e.substituteFor) {
        // Mark original teacher's slot as "replaced"
        map.set(`${e.substituteFor}|${e.lessonNumber}`, { substituteFor: e.substituteFor, newTeacher: e.teacherName });
        // Mark substitute teacher's slot as "substituting"
        map.set(`${e.teacherName}|${e.lessonNumber}`, { substituteFor: e.substituteFor, newTeacher: e.teacherName });
      }
    }
    return map;
  }, [liveSchedule]);

  const activeSubstitutions = React.useMemo(() => {
    if (!liveSchedule?.entries) return [];
    return liveSchedule.entries.filter((e) => e.isSubstitution === "true" && e.substituteFor);
  }, [liveSchedule]);

  let weekSchedule: Record<number, (null | { className: string; subject: string; room: string; lessonNum: number; time: string })[]> = {};
  let adminSchedule: Record<number, string[]> | null = null;

  if (selected.type === "teacher") {
    weekSchedule = buildTeacherWeekSchedule(selected.teacher.name);
  } else {
    adminSchedule = selected.admin.schedule as Record<number, string[]>;
  }

  const totalLessons = selected.type === "teacher"
    ? Object.values(weekSchedule).reduce((sum, dayLessons) => sum + dayLessons.filter(Boolean).length, 0)
    : null;

  return (
    <Layout>
      <div className="space-y-4">
        {/* Staff selector bar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
            <Users className="w-3.5 h-3.5" />
            <span>Выберите сотрудника:</span>
          </div>

          <div className="flex gap-1.5 flex-wrap flex-1">
            {/* Admin staff */}
            {ADMIN_STAFF.map((admin) => {
              const isSelected = selected.type === "admin" && selected.admin.name === admin.name;
              const Icon = admin.icon;
              return (
                <button
                  key={admin.name}
                  onClick={() => setSelected({ type: "admin", admin })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card border-border/60 text-foreground/70 hover:bg-accent"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {admin.name}
                </button>
              );
            })}

            {/* Separator */}
            <div className="w-px h-6 bg-border self-center mx-1" />

            {/* Teachers */}
            {teachers.slice(0, 15).map((t) => {
              const isSelected = selected.type === "teacher" && selected.teacher.num === t.num;
              return (
                <button
                  key={t.num}
                  onClick={() => setSelected({ type: "teacher", teacher: t })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card border-border/60 text-foreground/70 hover:bg-accent"
                  }`}
                >
                  {t.name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active substitutions alert */}
        {activeSubstitutions.length > 0 && (
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-blue-200 bg-blue-50/60">
            <RefreshCw className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 animate-spin" style={{ animationDuration: "3s" }} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-blue-800">Активные замены сегодня</div>
              <div className="flex flex-wrap gap-2 mt-1">
                {activeSubstitutions.slice(0, 4).map((e, i) => (
                  <span key={i} className="text-[11px] bg-white border border-blue-200 rounded-md px-2 py-0.5 text-blue-700">
                    {e.substituteFor?.split(" ")[0]} → <b>{e.teacherName.split(" ")[0]}</b> · урок {e.lessonNumber}, {e.className}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Staff info card */}
        <div className="bg-card border border-border/60 rounded-xl p-4 flex items-center gap-4">
          {selected.type === "teacher" ? (
            <>
              <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-lg shrink-0">
                {selected.teacher.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-foreground">{selected.teacher.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {selected.teacher.subjects.filter((s) => s !== "қосымша").join(" · ")}
                </div>
              </div>
              <div className="flex gap-6 text-center shrink-0">
                <div>
                  <div className="text-xl font-bold text-primary">{selected.teacher.weeklyHours}</div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">ч/нед.</div>
                </div>
                <div>
                  <div className={`text-xl font-bold ${selected.teacher.weeklyHours >= 24 ? "text-rose-600" : selected.teacher.weeklyHours >= 18 ? "text-amber-600" : "text-emerald-600"}`}>
                    {totalLessons}
                  </div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">в расп.</div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className={`w-12 h-12 rounded-full border flex items-center justify-center shrink-0 ${selected.admin.color}`}>
                <selected.admin.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-foreground">{selected.admin.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{selected.admin.role}</div>
              </div>
              <div className="text-xs text-muted-foreground">Административный персонал</div>
            </>
          )}
        </div>

        {/* Weekly schedule grid */}
        <div className="bg-card border border-border/60 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/60">
                  <th className="text-left px-4 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide w-32 sticky left-0 bg-muted/40">
                    Урок / Время
                  </th>
                  {days.map((d) => {
                    const isToday = d.dayNum === todayNum;
                    return (
                      <th key={d.dayNum} className={`px-3 py-3 text-center font-semibold text-xs uppercase tracking-wide min-w-[140px] ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                        <div className="flex items-center justify-center gap-1.5">
                          {isToday && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                          {d.dayRu}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {LESSON_TIMES.map((time, lessonIdx) => {
                  const lessonNum = lessonIdx + 1;
                  const isBreak = lessonNum === 5; // Lunch break after lesson 5

                  return (
                    <React.Fragment key={lessonNum}>
                      {isBreak && (
                        <tr className="bg-amber-50/50 border-y border-amber-100">
                          <td colSpan={6} className="py-1.5 px-4">
                            <div className="flex items-center gap-1.5 text-xs text-amber-700">
                              <Coffee className="w-3 h-3" />
                              <span className="font-medium">Обед / Большая перемена</span>
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr className="border-b border-border/40 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-2.5 sticky left-0 bg-card hover:bg-muted/20 transition-colors">
                          <div className="font-bold text-xs text-foreground tabular-nums">{time}</div>
                          <div className="text-[10px] text-muted-foreground">Урок {lessonNum}</div>
                        </td>
                        {days.map((day) => {
                          if (selected.type === "teacher") {
                            const lesson = weekSchedule[day.dayNum]?.[lessonIdx] ?? null;
                            const isToday = day.dayNum === todayNum;
                            const teacherName = selected.type === "teacher" ? selected.teacher.name : "";
                            const subInfo = isToday ? substitutionMap.get(`${teacherName}|${lessonNum}`) : undefined;
                            const isReplaced = subInfo && subInfo.substituteFor === teacherName;
                            const isSubstituting = subInfo && subInfo.newTeacher === teacherName && subInfo.substituteFor !== teacherName;

                            if (!lesson) {
                              // Show substitution slot even if not in static schedule
                              if (isSubstituting && isToday) {
                                return (
                                  <td key={day.dayNum} className="px-3 py-2.5 bg-blue-50/60">
                                    <div className="flex flex-col gap-0.5">
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 w-fit">
                                        <RefreshCw className="w-2.5 h-2.5" /> ЗАМЕНА
                                      </span>
                                      <span className="text-[10px] text-blue-600 leading-tight">вместо {subInfo.substituteFor.split(" ")[0]}</span>
                                    </div>
                                  </td>
                                );
                              }
                              return (
                                <td key={day.dayNum} className={`px-3 py-2.5 text-center ${isToday ? "bg-primary/3" : ""}`}>
                                  <span className="text-muted-foreground/30 text-base">—</span>
                                </td>
                              );
                            }
                            return (
                              <td key={day.dayNum} className={`px-3 py-2.5 ${isReplaced ? "bg-rose-50/60" : isSubstituting ? "bg-blue-50/60" : isToday ? "bg-primary/5" : ""}`}>
                                <div className="flex flex-col gap-0.5">
                                  {isReplaced && isToday && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 w-fit mb-0.5">
                                      <RefreshCw className="w-2.5 h-2.5" /> Заменён: {subInfo.newTeacher.split(" ")[0]}
                                    </span>
                                  )}
                                  {isSubstituting && isToday && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 w-fit mb-0.5">
                                      <RefreshCw className="w-2.5 h-2.5" /> ЗАМЕНА
                                    </span>
                                  )}
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">
                                      {lesson.className}
                                    </span>
                                    {lesson.room && (
                                      <span className="text-[10px] text-muted-foreground">каб.{lesson.room}</span>
                                    )}
                                  </div>
                                  <span className="text-xs font-medium text-foreground leading-tight line-clamp-2">
                                    {lesson.subject}
                                  </span>
                                </div>
                              </td>
                            );
                          } else {
                            const slot = adminSchedule?.[day.dayNum]?.[lessonIdx] ?? "";
                            const isToday = day.dayNum === todayNum;
                            if (!slot) {
                              return (
                                <td key={day.dayNum} className={`px-3 py-2.5 text-center ${isToday ? "bg-primary/3" : ""}`}>
                                  <span className="text-muted-foreground/30 text-base">—</span>
                                </td>
                              );
                            }
                            return (
                              <td key={day.dayNum} className={`px-3 py-2.5 ${isToday ? "bg-primary/5" : ""}`}>
                                <div className={`px-2 py-1 rounded-md border text-xs font-medium leading-tight ${selected.admin.color}`}>
                                  {slot}
                                </div>
                              </td>
                            );
                          }
                        })}
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-border/40 bg-muted/20 text-xs text-muted-foreground flex items-center justify-between">
            <span>
              {selected.type === "teacher"
                ? `${selected.teacher.name} · ${totalLessons} урок(ов) в неделю по расписанию`
                : `${selected.admin.name} — ${selected.admin.role}`}
            </span>
            <span className="text-[10px]">2025/2026 уч. год</span>
          </div>
        </div>
      </div>
    </Layout>
  );
}
