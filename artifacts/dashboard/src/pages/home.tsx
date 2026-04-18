import * as React from "react";
import {
  useGetBotStats, getGetBotStatsQueryKey,
  useGetBotMessages, getGetBotMessagesQueryKey,
  useGetBotDailyStats, getGetBotDailyStatsQueryKey,
  useGetCanteenReport, getGetCanteenReportQueryKey,
  useGetTasks, getGetTasksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Users, MessageSquare, AlertTriangle, GraduationCap,
  TrendingUp, Utensils, Download, CheckCircle, ChevronRight,
  Calendar, MessageCircle, Clock, Bot, Wrench, UserCheck, Zap, Trash2,
} from "lucide-react";
import { Link } from "wouter";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { BotMessage } from "@workspace/api-client-react";
import { MessageBadge } from "@/components/messages/message-badge";

const CHART_COLORS = {
  nutrition: "#10b981",
  incident: "#f43f5e",
  general: "#94a3b8",
};

function getETA(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() + 20);
  const mins = now.getMinutes();
  const rounded = mins < 30 ? 30 : 0;
  if (rounded === 0) now.setHours(now.getHours() + 1);
  now.setMinutes(rounded, 0, 0);
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function StatCard({
  title, value, icon: Icon, trend, accent,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: string;
  accent: "blue" | "emerald" | "indigo" | "rose" | "slate" | "violet";
}) {
  const accents = {
    blue:    { bar: "bg-blue-500",    icon: "bg-blue-50 text-blue-600",    num: "text-blue-700" },
    emerald: { bar: "bg-emerald-500", icon: "bg-emerald-50 text-emerald-600", num: "text-emerald-700" },
    indigo:  { bar: "bg-indigo-500",  icon: "bg-indigo-50 text-indigo-600", num: "text-indigo-700" },
    rose:    { bar: "bg-rose-500",    icon: "bg-rose-50 text-rose-600",    num: "text-rose-700" },
    slate:   { bar: "bg-slate-400",   icon: "bg-slate-100 text-slate-600",  num: "text-slate-700" },
    violet:  { bar: "bg-violet-500",  icon: "bg-violet-50 text-violet-600", num: "text-violet-700" },
  };
  const a = accents[accent];
  return (
    <Card className="relative overflow-hidden flex flex-col gap-3 p-5 hover:shadow-md transition-shadow">
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${a.bar}`} />
      <div className="flex items-center justify-between pl-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</span>
        <div className={`p-2 rounded-lg ${a.icon}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <div className="pl-1">
        <div className={`text-3xl font-bold tracking-tight ${a.num}`}>{value}</div>
        {trend && <div className="text-xs text-muted-foreground mt-0.5">{trend}</div>}
      </div>
    </Card>
  );
}

function MessageRow({ message }: { message: BotMessage }) {
  const displayName =
    message.teacherName ||
    [message.firstName, message.lastName].filter(Boolean).join(" ") ||
    (message.telegramUsername ? `@${message.telegramUsername}` : "Неизвестный");
  const timeStr = format(new Date(message.createdAt), "HH:mm", { locale: ru });
  const dateStr = format(new Date(message.createdAt), "d MMM", { locale: ru });

  return (
    <tr className="group hover:bg-muted/40 transition-colors border-b border-border/50 last:border-0">
      <td className="py-2.5 px-3 w-6">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${message.teacherName ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>
          {displayName.charAt(0).toUpperCase()}
        </div>
      </td>
      <td className="py-2.5 px-3 min-w-0">
        <div className="text-sm font-medium text-foreground leading-none">{displayName}</div>
        {message.activeClass && (
          <div className="text-xs text-muted-foreground mt-0.5">{message.activeClass}</div>
        )}
      </td>
      <td className="py-2.5 px-3 max-w-xs">
        <p className="text-xs text-foreground/80 line-clamp-2 leading-relaxed">{message.messageText}</p>
      </td>
      <td className="py-2.5 px-3 whitespace-nowrap">
        <MessageBadge type={message.messageType} />
      </td>
      <td className="py-2.5 px-3 whitespace-nowrap text-right">
        <div className="text-xs font-mono text-muted-foreground">{timeStr}</div>
        <div className="text-[10px] text-muted-foreground/70">{dateStr}</div>
      </td>
    </tr>
  );
}

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function Home() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const prevMessageCount = React.useRef<number | null>(null);
  const [taskLoading, setTaskLoading] = React.useState<Record<number, "done" | "delete" | null>>({});

  const handleTaskDone = async (id: number) => {
    setTaskLoading((prev) => ({ ...prev, [id]: "done" }));
    try {
      await fetch(`${API_BASE}/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      });
      await queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ status: "open" }) });
      toast({ title: "Выполнено", description: "Задача закрыта" });
    } catch {
      toast({ title: "Ошибка", description: "Не удалось обновить задачу", variant: "destructive" });
    } finally {
      setTaskLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  const handleTaskDelete = async (id: number) => {
    setTaskLoading((prev) => ({ ...prev, [id]: "delete" }));
    try {
      await fetch(`${API_BASE}/api/tasks/${id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ status: "open" }) });
      toast({ title: "Удалено", description: "Задача удалена" });
    } catch {
      toast({ title: "Ошибка", description: "Не удалось удалить задачу", variant: "destructive" });
    } finally {
      setTaskLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  const { data: stats, isLoading: statsLoading } = useGetBotStats({
    query: { queryKey: getGetBotStatsQueryKey(), refetchInterval: 15000 },
  });

  const { data: recentMessages, isLoading: messagesLoading } = useGetBotMessages(
    { limit: 8, offset: 0 },
    { query: { queryKey: getGetBotMessagesQueryKey({ limit: 8, offset: 0 }), refetchInterval: 15000 } }
  );

  React.useEffect(() => {
    const total = recentMessages?.total ?? 0;
    if (prevMessageCount.current !== null && total > prevMessageCount.current) {
      const diff = total - prevMessageCount.current;
      toast({
        title: "Новое сообщение",
        description: `Получено ${diff} нов${diff === 1 ? "ое сообщение" : "ых сообщения"} от учителя`,
      });
    }
    if (total > 0) prevMessageCount.current = total;
  }, [recentMessages?.total]);

  const { data: dailyStats, isLoading: dailyLoading } = useGetBotDailyStats({
    query: { queryKey: getGetBotDailyStatsQueryKey(), refetchInterval: 60000 },
  });

  const { data: canteenReport } = useGetCanteenReport({
    query: { queryKey: getGetCanteenReportQueryKey(), refetchInterval: 30000 },
  });

  const { data: tasksData } = useGetTasks(
    { status: "open" },
    { query: { queryKey: getGetTasksQueryKey({ status: "open" }), refetchInterval: 20000 } }
  );

  const criticalTasks = React.useMemo(() => {
    if (!tasksData?.tasks) return [];
    return tasksData.tasks
      .filter((t) => t.priority === "high" && t.status === "open")
      .slice(0, 4);
  }, [tasksData]);

  const sendToCanteen = () => {
    if (!canteenReport) return;
    const { summary, records, date } = canteenReport;
    const lines = [
      `ЗАЯВКА В СТОЛОВУЮ — ${date}`,
      `═══════════════════════════`,
      `Всего порций: ${summary.totalPortions}`,
      `Отсутствует: ${summary.totalAbsent}`,
      `Классов отчиталось: ${summary.classesReported}`,
      `═══════════════════════════`,
      ...records.map((r) => `${r.className}: ${r.mealCount} порций (из ${r.classSize})`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `canteen-${date}.txt`; a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Отчёт скачан", description: `${summary.totalPortions} порций — ${date}` });
  };

  const chartData = React.useMemo(() => {
    if (!dailyStats?.days) return [];
    return dailyStats.days.map((d) => ({
      ...d,
      label: format(parseISO(d.day), "d MMM", { locale: ru }),
    }));
  }, [dailyStats]);

  const hasChartData = chartData.some((d) => d.total > 0);

  return (
    <Layout>
      <div className="flex flex-col gap-5">

        {/* KPI Strip */}
        {statsLoading || !stats ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <StatCard title="Сообщений" value={stats.totalMessages} icon={MessageSquare} accent="indigo" />
            <StatCard title="Сегодня" value={stats.todayMessages} icon={Calendar} accent="blue" />
            <StatCard title="Учителей" value={stats.registeredTeachers} icon={GraduationCap} trend="из базы школы" accent="violet" />
            <StatCard
              title="Порций"
              value={canteenReport?.summary.totalPortions ?? stats.nutritionReports}
              icon={Utensils}
              trend={canteenReport ? `${canteenReport.summary.classesReported} кл.` : undefined}
              accent="emerald"
            />
            <StatCard title="Инциденты" value={stats.incidentReports} icon={AlertTriangle} accent="rose" />
            <StatCard title="Вопросы" value={stats.generalMessages} icon={MessageCircle} accent="slate" />
          </div>
        )}

        {/* Middle row: Chart + Canteen */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

          {/* Activity chart */}
          <Card className="lg:col-span-3">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-500" />
                  Активность за 7 дней
                </CardTitle>
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" />Питание</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-rose-500 inline-block" />Инциденты</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-slate-400 inline-block" />Прочее</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {dailyLoading ? (
                <Skeleton className="h-[180px] w-full rounded-lg" />
              ) : !hasChartData ? (
                <div className="h-[180px] flex flex-col items-center justify-center text-sm text-muted-foreground bg-muted/20 rounded-lg border border-dashed border-border gap-2">
                  <TrendingUp className="w-8 h-8 text-muted-foreground/30" />
                  <span>Нет данных за эту неделю</span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={chartData} margin={{ top: 0, right: 0, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 11, boxShadow: "0 4px 12px rgba(0,0,0,.08)" }}
                      labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                      formatter={(v, n) => [v, n === "nutrition" ? "Питание" : n === "incident" ? "Инциденты" : "Прочее"]}
                    />
                    <Bar dataKey="nutrition" stackId="a" fill={CHART_COLORS.nutrition} />
                    <Bar dataKey="incident" stackId="a" fill={CHART_COLORS.incident} />
                    <Bar dataKey="general" stackId="a" fill={CHART_COLORS.general} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Canteen panel */}
          <Card className="lg:col-span-2 flex flex-col">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-emerald-600" />
                  Столовая
                </CardTitle>
                {canteenReport && (
                  <span className="text-[10px] text-muted-foreground font-mono">{canteenReport.date}</span>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-4 flex flex-col flex-1 gap-4">
              {!canteenReport ? (
                <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground text-center">
                  Нет данных<br />о питании
                </div>
              ) : canteenReport.summary.totalPortions === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground text-center">
                  Учителя ещё не<br />прислали отчёты
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                      <div className="text-2xl font-bold text-emerald-700">{canteenReport.summary.totalPortions}</div>
                      <div className="text-[10px] text-emerald-600 font-medium mt-0.5 uppercase tracking-wide">порций</div>
                    </div>
                    <div className="bg-muted/40 border border-border/60 rounded-lg p-3">
                      <div className="text-2xl font-bold text-foreground">{canteenReport.summary.totalAbsent}</div>
                      <div className="text-[10px] text-muted-foreground font-medium mt-0.5 uppercase tracking-wide">отсутств.</div>
                    </div>
                    <div className="bg-muted/40 border border-border/60 rounded-lg p-3">
                      <div className="text-2xl font-bold text-foreground">{canteenReport.summary.classesReported}</div>
                      <div className="text-[10px] text-muted-foreground font-medium mt-0.5 uppercase tracking-wide">классов</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 flex-1 overflow-y-auto max-h-32">
                    {canteenReport.records.map((r) => (
                      <div key={r.className} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-md bg-muted/30 border border-border/40">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span className="font-semibold">{r.className}</span>
                        </span>
                        <span className="text-muted-foreground">{r.mealCount} порц.</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <Button
                size="sm"
                onClick={sendToCanteen}
                disabled={!canteenReport || canteenReport.summary.totalPortions === 0}
                className="gap-1.5 mt-auto"
                variant={canteenReport?.summary.totalPortions ? "default" : "outline"}
              >
                <Download className="w-3.5 h-3.5" />
                Скачать заявку
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Critical Incidents Panel */}
        {criticalTasks.length > 0 && (
          <Card className="border-rose-200/60 bg-rose-50/30">
            <CardHeader className="pb-3 border-b border-rose-200/40">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-rose-800 flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                  </span>
                  Активные инциденты и заявки
                </CardTitle>
                <span className="text-xs text-rose-600 font-medium">{criticalTasks.length} открыт{criticalTasks.length === 1 ? "а" : "о"}</span>
              </div>
            </CardHeader>
            <CardContent className="pt-3 p-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {criticalTasks.map((task) => {
                  const isRepair = task.title.startsWith("Ремонт:");
                  const isSubstitution = task.title.startsWith("Замена:");
                  const Icon = isRepair ? Wrench : isSubstitution ? UserCheck : Zap;
                  const color = isRepair
                    ? "border-amber-200 bg-amber-50"
                    : isSubstitution
                    ? "border-blue-200 bg-blue-50"
                    : "border-rose-200 bg-rose-50";
                  const iconColor = isRepair ? "text-amber-600" : isSubstitution ? "text-blue-600" : "text-rose-600";
                  const eta = isRepair ? getETA() : null;
                  const isActing = !!taskLoading[task.id];
                  return (
                    <div key={task.id} className={`flex flex-col gap-1.5 p-3 rounded-xl border ${color}`}>
                      <div className="flex items-start gap-2">
                        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-foreground leading-tight line-clamp-1">{task.title}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">{task.description}</div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="text-[10px] font-medium text-foreground/70 bg-white/70 px-1.5 py-0.5 rounded border border-border/50">
                          {task.assigneeName}
                        </span>
                        {eta && (
                          <span className="text-[10px] text-amber-700 font-semibold">⏱ {eta}</span>
                        )}
                      </div>
                      <div className="flex gap-1.5 mt-0.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isActing}
                          onClick={() => handleTaskDone(task.id)}
                          className="flex-1 h-6 text-[10px] font-semibold gap-1 bg-white/80 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 border border-border/50"
                        >
                          <CheckCircle className="w-3 h-3" />
                          {taskLoading[task.id] === "done" ? "..." : "Выполнено"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isActing}
                          onClick={() => handleTaskDelete(task.id)}
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-600 hover:bg-rose-50"
                        >
                          {taskLoading[task.id] === "delete" ? "…" : <Trash2 className="w-3 h-3" />}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent messages — compact table */}
        <Card>
          <CardHeader className="pb-0 border-b border-border/60">
            <div className="flex items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                Последние сообщения
              </CardTitle>
              <Link href="/messages" className="outline-none">
                <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 text-muted-foreground hover:text-foreground">
                  Все записи
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {messagesLoading ? (
              <div className="p-4 flex flex-col gap-2">
                {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded" />)}
              </div>
            ) : !recentMessages?.messages.length ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Нет входящих сообщений
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/60 bg-muted/30">
                      <th className="py-2 px-3 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide w-8" />
                      <th className="py-2 px-3 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Учитель</th>
                      <th className="py-2 px-3 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Текст сообщения</th>
                      <th className="py-2 px-3 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Тип</th>
                      <th className="py-2 px-3 text-right text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Время</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMessages.messages.map((msg) => (
                      <MessageRow key={msg.id} message={msg} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </Layout>
  );
}
