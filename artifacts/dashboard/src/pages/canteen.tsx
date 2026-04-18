import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  CheckCircle2, AlertTriangle, Clock, Loader2,
  UtensilsCrossed, RefreshCw, Zap, Code2, Table2,
} from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuditClass {
  className: string;
  presentCount: number;
  absentCount: number;
  teacherName: string;
  sourceMessage: string | null;
}

interface CanteenAudit {
  timestamp: string;
  reportDate: string;
  cutoffTime: string | null;
  summary: { total_portions: number; total_absent: number };
  classes: AuditClass[];
  status: "FINALIZED_AND_SENT" | "PARTIAL" | "NO_DATA";
  recipient: "Canteen_Manager";
  executiveTable: { parameter: string; value: string }[];
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: CanteenAudit["status"] }) {
  if (status === "FINALIZED_AND_SENT") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5" />
        FINALIZED_AND_SENT
      </span>
    );
  }
  if (status === "PARTIAL") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200">
        <Clock className="w-3.5 h-3.5" />
        PARTIAL — ожидает 09:00
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200">
      <AlertTriangle className="w-3.5 h-3.5" />
      NO_DATA
    </span>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CanteenPage() {
  const { toast } = useToast();
  const [audit, setAudit] = React.useState<CanteenAudit | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [finalizing, setFinalizing] = React.useState(false);
  const [activeView, setActiveView] = React.useState<"table" | "json">("table");

  const fetchAudit = React.useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/canteen-audit`);
      const d = await r.json() as CanteenAudit;
      setAudit(d);
    } catch {
      toast({ title: "Ошибка загрузки", variant: "destructive" });
    } finally { setLoading(false); }
  }, [toast]);

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/canteen-finalize`, { method: "POST" });
      const d = await r.json() as CanteenAudit;
      setAudit(d);
      toast({
        title: "✅ Аудит завершён",
        description: `Порций: ${d.summary.total_portions} · Отсутств.: ${d.summary.total_absent}`,
      });
    } catch {
      toast({ title: "Ошибка финализации", variant: "destructive" });
    } finally { setFinalizing(false); }
  };

  React.useEffect(() => { fetchAudit(); }, [fetchAudit]);

  // Auto-refresh every 60 seconds while data is still PARTIAL
  React.useEffect(() => {
    if (audit?.status !== "PARTIAL") return;
    const id = setInterval(fetchAudit, 60_000);
    return () => clearInterval(id);
  }, [audit?.status, fetchAudit]);

  const nowHour = new Date().getHours();
  const isBeforeCutoff = nowHour < 9;

  return (
    <Layout>
      <div className="flex flex-col gap-4">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-orange-600" />
              Аудит столовой — Автоматический сбор порций
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Данные фиксируются в 09:00 · NLP-парсинг сообщений учителей · Дедупликация по классу
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={fetchAudit} disabled={loading}>
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Обновить
            </Button>
            <Button size="sm" className="h-8 gap-1.5 text-xs bg-orange-600 hover:bg-orange-700" onClick={handleFinalize} disabled={finalizing}>
              {finalizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              Финализировать сейчас
            </Button>
          </div>
        </div>

        {/* Cutoff banner */}
        {isBeforeCutoff && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-800">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              <b>Сбор данных открыт</b> — в 09:00 произойдёт автоматическая финализация.
              Кнопка «Финализировать» закроет приём досрочно.
            </span>
          </div>
        )}

        {/* KPI strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: "Всего порций",
              value: audit ? String(audit.summary.total_portions) : "—",
              color: "text-emerald-700",
              bg: "bg-emerald-50 border-emerald-200",
              icon: "🍽",
            },
            {
              label: "Отсутствующих",
              value: audit ? String(audit.summary.total_absent) : "—",
              color: "text-red-700",
              bg: "bg-red-50 border-red-200",
              icon: "❌",
            },
            {
              label: "Классов",
              value: audit ? String(audit.classes.length) : "—",
              color: "text-blue-700",
              bg: "bg-blue-50 border-blue-200",
              icon: "🏫",
            },
            {
              label: "Статус",
              value: audit?.status === "FINALIZED_AND_SENT" ? "✅ Готово" : audit?.status === "PARTIAL" ? "🟡 Идёт сбор" : "—",
              color: audit?.status === "FINALIZED_AND_SENT" ? "text-emerald-700" : "text-amber-700",
              bg: audit?.status === "FINALIZED_AND_SENT" ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200",
              icon: "📡",
            },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-xl border px-4 py-3 ${kpi.bg}`}>
              <div className="flex items-center justify-between">
                <span className="text-lg">{kpi.icon}</span>
                <span className={`text-2xl font-bold ${kpi.color}`}>{kpi.value}</span>
              </div>
              <div className="text-[10px] text-muted-foreground mt-1 font-medium uppercase tracking-wide">{kpi.label}</div>
            </div>
          ))}
        </div>

        {loading && !audit ? (
          <div className="flex items-center justify-center py-20 gap-2 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" />
            Загрузка данных аудита...
          </div>
        ) : audit ? (
          <>
            {/* Status + timestamp row */}
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={audit.status} />
              <span className="text-xs text-muted-foreground">
                Время: <b>{audit.timestamp}</b>
              </span>
              <span className="text-xs text-muted-foreground">
                Получатель: <b>{audit.recipient}</b>
              </span>
            </div>

            {/* View toggle */}
            <div className="flex gap-1 bg-muted/40 rounded-lg p-1 self-start">
              <Button
                variant={activeView === "table" ? "default" : "ghost"}
                size="sm" className="h-7 px-3 text-[11px] gap-1"
                onClick={() => setActiveView("table")}
              >
                <Table2 className="w-3 h-3" /> Таблица директора
              </Button>
              <Button
                variant={activeView === "json" ? "default" : "ghost"}
                size="sm" className="h-7 px-3 text-[11px] gap-1"
                onClick={() => setActiveView("json")}
              >
                <Code2 className="w-3 h-3" /> JSON для системы
              </Button>
            </div>

            {/* TABLE VIEW */}
            {activeView === "table" && (
              <div className="flex flex-col gap-3">
                {/* Executive summary table */}
                <Card>
                  <CardHeader className="pb-2 border-b border-border/50">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Сводка для директора (B) Executive Table
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/40">
                          <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">Параметр</th>
                          <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">Значение</th>
                        </tr>
                      </thead>
                      <tbody>
                        {audit.executiveTable.map((row, i) => (
                          <tr key={i} className="border-b border-border/20 hover:bg-muted/20">
                            <td className="py-2.5 px-3 text-sm text-foreground font-medium">{row.parameter}</td>
                            <td className="py-2.5 px-3 text-sm text-right font-bold text-foreground">{row.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                {/* Per-class breakdown */}
                {audit.classes.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2 border-b border-border/50">
                      <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Разбивка по классам ({audit.classes.length} классов)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {audit.classes
                          .slice()
                          .sort((a, b) => a.className.localeCompare(b.className))
                          .map((cls) => (
                            <div
                              key={cls.className}
                              className="flex items-center gap-3 rounded-lg border border-border/40 px-3 py-2 hover:bg-muted/20"
                            >
                              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center shrink-0">
                                <span className="text-xs font-bold text-orange-700">{cls.className}</span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-bold text-emerald-700">{cls.presentCount} порц.</span>
                                  {cls.absentCount > 0 && (
                                    <span className="text-xs text-red-600 font-semibold">/ {cls.absentCount} нет</span>
                                  )}
                                </div>
                                <div className="text-[10px] text-muted-foreground truncate">{cls.teacherName}</div>
                                {cls.sourceMessage && (
                                  <div className="text-[9px] text-muted-foreground/60 italic truncate mt-0.5">
                                    «{cls.sourceMessage}»
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* JSON VIEW */}
            {activeView === "json" && (
              <Card>
                <CardHeader className="pb-2 border-b border-border/50">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      (A) JSON for System DB
                    </CardTitle>
                    <Button
                      size="sm" variant="outline" className="h-6 text-[10px] px-2"
                      onClick={() => {
                        const json = JSON.stringify({
                          timestamp: audit.timestamp,
                          summary: audit.summary,
                          status: audit.status,
                          recipient: audit.recipient,
                        }, null, 2);
                        navigator.clipboard.writeText(json);
                        toast({ title: "Скопировано в буфер" });
                      }}
                    >
                      Копировать
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-3">
                  <pre className="bg-muted/40 rounded-lg p-4 text-[11px] font-mono text-foreground overflow-x-auto leading-relaxed">
                    {JSON.stringify({
                      timestamp: audit.timestamp,
                      summary: audit.summary,
                      status: audit.status,
                      recipient: audit.recipient,
                    }, null, 2)}
                  </pre>
                  <p className="text-[10px] text-muted-foreground mt-2">
                    Полный JSON с данными по классам:
                  </p>
                  <pre className="bg-muted/40 rounded-lg p-4 text-[10px] font-mono text-foreground overflow-x-auto leading-relaxed max-h-80 overflow-y-auto mt-1">
                    {JSON.stringify(audit, null, 2)}
                  </pre>
                </CardContent>
              </Card>
            )}

            {/* Telegram message preview */}
            <Card className="border-blue-200 bg-blue-50/30">
              <CardHeader className="pb-2 border-b border-blue-200/50">
                <CardTitle className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                  (4) Сообщение завстоловой — Telegram-превью
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                <div className="bg-white rounded-xl border border-blue-100 shadow-sm p-3 max-w-sm font-sans">
                  <div className="text-xs text-gray-500 mb-1">Цифровой Завуч → Завстоловой</div>
                  <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                    {`Сводка на ${new Date(audit.reportDate).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" })}: Общее количество порций — ${audit.summary.total_portions}. Отсутствующих — ${audit.summary.total_absent}. Подробный отчет доступен в ERP-панели.`}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="text-center py-16 text-muted-foreground">
            Нет данных. Нажмите «Обновить».
          </div>
        )}
      </div>
    </Layout>
  );
}
