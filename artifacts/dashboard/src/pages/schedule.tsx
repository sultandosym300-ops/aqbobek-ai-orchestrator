import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Calendar } from "lucide-react";
import scheduleData from "@/data/schedule.json";

type Lesson = {
  lessonNum: number;
  time: string;
  classes: Record<string, { subject: string; room: string }>;
};

type Day = {
  dayKz: string;
  dayRu: string;
  dayNum: number;
  lessons: Lesson[];
};

const CLASSES = ["7A","7B","7C","8A","8B","8C","8Д","9A","9B","10А","10В","11А","11В"];

const days = scheduleData as Day[];

function getTodayNum(): number {
  const d = new Date().getDay();
  return d === 0 ? 7 : d; // 1=Mon, 5=Fri, 7=Sun
}

export default function SchedulePage() {
  const [search, setSearch] = React.useState("");
  const [selectedDay, setSelectedDay] = React.useState(() => {
    const today = getTodayNum();
    return today >= 1 && today <= 5 ? today : 1;
  });

  const todayNum = getTodayNum();
  const day = days.find((d) => d.dayNum === selectedDay) ?? days[0]!;

  const filteredLessons = React.useMemo(() => {
    if (!search.trim()) return day.lessons;
    const q = search.toLowerCase();
    return day.lessons.map((lesson) => {
      const filteredClasses: typeof lesson.classes = {};
      for (const [cls, info] of Object.entries(lesson.classes)) {
        if (
          info.subject.toLowerCase().includes(q) ||
          cls.toLowerCase().includes(q) ||
          info.room.toLowerCase().includes(q)
        ) {
          filteredClasses[cls] = info;
        }
      }
      return { ...lesson, classes: filteredClasses };
    }).filter((l) => Object.keys(l.classes).length > 0);
  }, [day, search]);

  const visibleClasses = React.useMemo(() => {
    if (!search.trim()) return CLASSES;
    const present = new Set(filteredLessons.flatMap((l) => Object.keys(l.classes)));
    return CLASSES.filter((c) => present.has(c));
  }, [filteredLessons, search]);

  return (
    <Layout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex gap-1.5 flex-wrap">
            {days.map((d) => {
              const isToday = d.dayNum === todayNum;
              const isSelected = d.dayNum === selectedDay;
              return (
                <button
                  key={d.dayNum}
                  onClick={() => setSelectedDay(d.dayNum)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all border ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card border-border/60 text-foreground/70 hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {isToday && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                  <span className="hidden sm:inline">{d.dayRu}</span>
                  <span className="sm:hidden">{d.dayKz.slice(0, 3)}</span>
                  {isToday && <span className="text-xs opacity-70">сег.</span>}
                </button>
              );
            })}
          </div>
          <div className="relative w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Предмет, класс, кабинет..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-8 text-sm"
            />
          </div>
        </div>

        {/* Schedule table */}
        <div className="rounded-xl border border-border/60 overflow-hidden bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-max">
              <thead>
                <tr className="bg-muted/50 border-b border-border/60">
                  <th className="text-left px-4 py-3 font-semibold text-foreground/80 w-32 sticky left-0 bg-muted/50">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Время
                    </div>
                  </th>
                  {visibleClasses.map((cls) => (
                    <th
                      key={cls}
                      className="px-3 py-3 font-semibold text-center text-foreground/80 min-w-[130px]"
                    >
                      <span className="inline-flex items-center justify-center w-10 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold">
                        {cls}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredLessons.length === 0 ? (
                  <tr>
                    <td colSpan={visibleClasses.length + 1} className="text-center py-12 text-muted-foreground">
                      Ничего не найдено по запросу «{search}»
                    </td>
                  </tr>
                ) : (
                  filteredLessons.map((lesson, idx) => (
                    <tr
                      key={lesson.lessonNum + "-" + idx}
                      className="border-b border-border/40 hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-2.5 sticky left-0 bg-card hover:bg-muted/30 transition-colors">
                        <div className="font-semibold text-foreground tabular-nums text-xs leading-tight">
                          {lesson.time}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Урок {lesson.lessonNum}
                        </div>
                      </td>
                      {visibleClasses.map((cls) => {
                        const info = lesson.classes[cls];
                        return (
                          <td key={cls} className="px-3 py-2.5 text-center align-top">
                            {info ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-xs font-medium text-foreground leading-tight text-center">
                                  {info.subject}
                                </span>
                                {info.room && (
                                  <span className="text-[10px] text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                                    каб. {info.room}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground/30 text-lg">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-border/40 bg-muted/20 text-xs text-muted-foreground">
            {day.dayRu} · {filteredLessons.length} урок(ов) · {visibleClasses.length} класс(ов)
          </div>
        </div>
      </div>
    </Layout>
  );
}
