import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Users, TrendingUp, Clock } from "lucide-react";
import workloadData from "@/data/workload.json";

type Teacher = {
  num: number;
  name: string;
  subjects: string[];
  weeklyHours: number;
};

const teachers = workloadData as Teacher[];

function HoursBadge({ hours }: { hours: number }) {
  if (hours >= 24) return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
      <TrendingUp className="w-3 h-3" /> {hours} ч.
    </span>
  );
  if (hours >= 18) return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">
      <Clock className="w-3 h-3" /> {hours} ч.
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
      <Clock className="w-3 h-3" /> {hours} ч.
    </span>
  );
}

export default function WorkloadPage() {
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    if (!search.trim()) return teachers;
    const q = search.toLowerCase();
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subjects.some((s) => s.toLowerCase().includes(q))
    );
  }, [search]);

  const avgHours = teachers.length > 0
    ? Math.round(teachers.reduce((s, t) => s + t.weeklyHours, 0) / teachers.length)
    : 0;
  const maxHours = Math.max(...teachers.map((t) => t.weeklyHours));
  const overloaded = teachers.filter((t) => t.weeklyHours >= 24).length;

  return (
    <Layout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="text-xs text-muted-foreground font-medium">
            Учебный год 2025/2026 · Апталық жүктеме
          </div>
          <div className="relative w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Имя или предмет..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-8 text-sm"
            />
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Всего учителей", value: teachers.length, icon: Users, bar: "bg-violet-500", num: "text-violet-700", iconCls: "bg-violet-50 text-violet-600" },
            { label: "Средняя нагрузка", value: `${avgHours} ч/нед.`, icon: Clock, bar: "bg-blue-500", num: "text-blue-700", iconCls: "bg-blue-50 text-blue-600" },
            { label: "Перегружено ≥24ч", value: overloaded, icon: TrendingUp, bar: "bg-rose-500", num: "text-rose-700", iconCls: "bg-rose-50 text-rose-600" },
          ].map(({ label, value, icon: Icon, bar, num, iconCls }) => (
            <div key={label} className="relative overflow-hidden bg-card border border-border/60 rounded-xl p-4 shadow-sm flex flex-col gap-2">
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${bar}`} />
              <div className="flex items-center justify-between pl-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
                <div className={`p-1.5 rounded-lg ${iconCls}`}><Icon className="w-3.5 h-3.5" /></div>
              </div>
              <div className={`text-2xl font-bold tracking-tight pl-1 ${num}`}>{value}</div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border/60 overflow-hidden bg-card shadow-sm">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-muted/50 border-b border-border/60">
                <th className="text-left px-4 py-3 font-semibold text-foreground/80 w-10">#</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground/80">Учитель</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground/80">Предметы</th>
                <th className="text-right px-4 py-3 font-semibold text-foreground/80 w-40">
                  Апталық жүктеме
                </th>
                <th className="px-4 py-3 w-48">
                  <span className="text-xs font-normal text-muted-foreground">Нагрузка</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground">
                    Ничего не найдено
                  </td>
                </tr>
              ) : (
                filtered.map((teacher, idx) => (
                  <tr
                    key={teacher.num}
                    className="border-b border-border/40 hover:bg-muted/20 transition-colors"
                  >
                    <td className="px-4 py-3 text-muted-foreground text-xs tabular-nums">
                      {teacher.num}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {teacher.name}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {teacher.subjects.filter(s => !['қосымша'].includes(s)).map((s) => (
                          <span
                            key={s}
                            className="inline-block px-2 py-0.5 text-[11px] rounded-md bg-primary/8 text-primary/90 border border-primary/15 font-medium"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <HoursBadge hours={teacher.weeklyHours} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              teacher.weeklyHours >= 24
                                ? "bg-red-500"
                                : teacher.weeklyHours >= 18
                                ? "bg-amber-400"
                                : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(100, (teacher.weeklyHours / maxHours) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div className="px-4 py-2.5 border-t border-border/40 bg-muted/20 text-xs text-muted-foreground">
            Показано {filtered.length} из {teachers.length} учителей
          </div>
        </div>
      </div>
    </Layout>
  );
}
