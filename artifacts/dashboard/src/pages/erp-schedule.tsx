import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Wrench, BookOpen, Coffee, Users, Eye, FileText, ClipboardList,
  AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight,
  Loader2, ShieldAlert, BarChart3, Zap, Layers, Grid3X3,
  Plus, Trash2, Pencil, Save, X, Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { TEACHERS } from "@/data/teachers";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Lenta Types ──────────────────────────────────────────────────────────────

interface LentaGroup { teacherName: string; room: string; level: string; classes: string[] }
interface Lenta {
  id: string; name: string; subject: string; parallel: string;
  dayOfWeek: number; lessonNumber: number; startTime: string; endTime: string;
  groups: LentaGroup[]; color: string;
}

interface HeatRow {
  teacherName: string;
  lessons: { lessonNumber: number; startTime: string; endTime: string; hasLesson: boolean; isLentaSlot: boolean }[];
  lessonCount: number;
  heat: "green" | "yellow" | "red";
}

interface ScheduleEntry {
  id: number;
  dayOfWeek: number;
  lessonNumber: number;
  className: string;
  subjectName: string;
  teacherName: string;
  roomNumber: string | null;
  isSubstitution: string | null;
  substituteFor: string | null;
}

const DAY_NUMS = [1, 2, 3, 4, 5];
const LESSON_NUMS = [1, 2, 3, 4, 5, 6, 7];

// Bell schedule for display
const BELL_TIME: Record<number, string> = {
  1: "07:30", 2: "09:00", 3: "10:00", 4: "11:05", 5: "12:00", 6: "13:00", 7: "14:00",
};

// ─── Types ────────────────────────────────────────────────────────────────────

type SlotType =
  | "lesson" | "window" | "duty" | "meeting" | "lunch"
  | "inspection" | "repair" | "cleaning" | "observation"
  | "paperwork" | "reception" | "free";

interface ERPSlot {
  id: string;
  type: SlotType;
  startTime: string;
  endTime: string;
  title: string;
  description?: string;
  location?: string;
  className?: string;
  subject?: string;
  isInjected?: boolean;
  priority: "low" | "normal" | "high" | "critical";
  canCancel?: boolean;
  conflictsWith?: string;
}

interface ConflictWarning {
  slotId: string;
  message: string;
  severity: "warn" | "error";
}

interface StaffTimeline {
  staffName: string;
  staffRole: string;
  date: string;
  dayOfWeek: number;
  slots: ERPSlot[];
  totalLoadMinutes: number;
  lessonMinutes: number;
  dutyMinutes: number;
  meetingMinutes: number;
  heatLevel: "green" | "yellow" | "red";
  conflicts: ConflictWarning[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAY_NAMES = ["", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];

const TIMELINE_START = 7 * 60 + 30;  // 07:30
const TIMELINE_END   = 16 * 60;       // 16:00
const TOTAL_MINS     = TIMELINE_END - TIMELINE_START;

const SLOT_COLORS: Record<SlotType, { bg: string; border: string; text: string; icon: React.ElementType }> = {
  lesson:      { bg: "bg-blue-100",    border: "border-blue-400",   text: "text-blue-800",   icon: BookOpen },
  window:      { bg: "bg-slate-100",   border: "border-slate-300",  text: "text-slate-600",  icon: Coffee },
  duty:        { bg: "bg-amber-100",   border: "border-amber-400",  text: "text-amber-800",  icon: ShieldAlert },
  meeting:     { bg: "bg-violet-100",  border: "border-violet-400", text: "text-violet-800", icon: Users },
  lunch:       { bg: "bg-emerald-50",  border: "border-emerald-200",text: "text-emerald-700",icon: Coffee },
  inspection:  { bg: "bg-orange-100",  border: "border-orange-400", text: "text-orange-800", icon: ClipboardList },
  repair:      { bg: "bg-red-100",     border: "border-red-500",    text: "text-red-900",    icon: Wrench },
  cleaning:    { bg: "bg-teal-50",     border: "border-teal-300",   text: "text-teal-700",   icon: CheckCircle2 },
  observation: { bg: "bg-indigo-100",  border: "border-indigo-400", text: "text-indigo-800", icon: Eye },
  paperwork:   { bg: "bg-gray-100",    border: "border-gray-300",   text: "text-gray-600",   icon: FileText },
  reception:   { bg: "bg-pink-100",    border: "border-pink-400",   text: "text-pink-800",   icon: Users },
  free:        { bg: "bg-transparent", border: "border-transparent",text: "text-transparent",icon: Coffee },
};

const HEAT_STYLE: Record<StaffTimeline["heatLevel"], string> = {
  green:  "bg-emerald-500",
  yellow: "bg-amber-400",
  red:    "bg-red-500",
};

const HEAT_LABEL: Record<StaffTimeline["heatLevel"], string> = {
  green:  "Норма",
  yellow: "Нагрузка",
  red:    "Перегруз",
};

// ─── Time helpers ─────────────────────────────────────────────────────────────

function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function pct(time: string): number {
  return ((timeToMins(time) - TIMELINE_START) / TOTAL_MINS) * 100;
}

function width(start: string, end: string): number {
  return ((timeToMins(end) - timeToMins(start)) / TOTAL_MINS) * 100;
}

// ─── Bell time markers ────────────────────────────────────────────────────────

const BELL_MARKS = [
  "07:30","08:00","08:45","09:00","09:45","10:00","10:45","11:05",
  "11:50","12:00","12:45","13:00","13:45","14:00","14:45","15:00","16:00",
];

// ─── Slot Block ───────────────────────────────────────────────────────────────

function SlotBlock({
  slot, conflicting, teacherName, dayOfWeek, onConflict
}: {
  slot: ERPSlot; conflicting: boolean;
  teacherName?: string; dayOfWeek?: number;
  onConflict?: (msg: string) => void;
}) {
  const [hovered, setHovered] = React.useState(false);
  const [dragFlash, setDragFlash] = React.useState<"none" | "ok" | "conflict">("none");
  const c = SLOT_COLORS[slot.type];
  const Icon = c.icon;
  const left = pct(slot.startTime);
  const w = Math.max(width(slot.startTime, slot.endTime), 1.5);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("slotId", slot.id);
    e.dataTransfer.setData("slotType", slot.type);
    e.dataTransfer.setData("teacherName", teacherName ?? "");
    e.dataTransfer.setData("dayOfWeek", String(dayOfWeek ?? 1));
    e.dataTransfer.effectAllowed = "move";
  };

  return (
    <div
      className={`absolute top-1 bottom-1 rounded-md border cursor-grab select-none transition-all
        ${dragFlash === "conflict" ? "ring-4 ring-red-600 ring-offset-2 animate-pulse" : ""}
        ${dragFlash === "ok" ? "ring-2 ring-emerald-500" : ""}
      `}
      style={{ left: `${left}%`, width: `${w}%` }}
      draggable
      onDragStart={handleDragStart}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        className={`h-full rounded-md border-l-4 flex items-center overflow-hidden px-1 gap-1
          ${c.bg} ${c.border} ${conflicting ? "ring-2 ring-red-500 ring-offset-1" : ""}
          ${slot.isInjected ? "ring-2 ring-orange-400" : ""}
        `}
      >
        <Icon className={`w-2.5 h-2.5 shrink-0 ${c.text}`} />
        {w > 4 && (
          <span className={`text-[9px] font-semibold truncate leading-tight ${c.text}`}>
            {slot.title}
          </span>
        )}
      </div>
      {hovered && (
        <div className="absolute z-50 left-0 top-full mt-1 bg-popover border border-border rounded-lg shadow-xl p-2.5 min-w-[180px] max-w-[240px] pointer-events-none">
          <div className={`text-[10px] font-bold uppercase tracking-wide ${c.text} mb-1`}>
            {slot.type === "lesson" ? "Урок" : slot.type === "window" ? "Окно" : slot.type === "duty" ? "Дежурство" : slot.type === "meeting" ? "Собрание" : slot.type === "lunch" ? "Обед" : slot.type === "inspection" ? "Обход" : slot.type === "repair" ? "Ремонт" : slot.type === "observation" ? "Наблюдение" : slot.type === "paperwork" ? "Документы" : slot.type === "reception" ? "Приём" : "Уборка"}
          </div>
          <div className="text-xs font-semibold text-foreground mb-0.5">{slot.title}</div>
          {slot.description && <div className="text-[10px] text-muted-foreground mb-0.5">{slot.description}</div>}
          <div className="text-[10px] font-mono text-muted-foreground">{slot.startTime} – {slot.endTime}</div>
          {slot.location && <div className="text-[10px] text-muted-foreground">📍 {slot.location}</div>}
          {slot.isInjected && <div className="text-[10px] text-orange-600 font-semibold mt-1">⚡ Вставлено автоматически (инцидент)</div>}
          {slot.canCancel && <div className="text-[10px] text-gray-500 mt-0.5">✦ Может быть отменено при экстренной замене</div>}
          {conflicting && <div className="text-[10px] text-red-600 font-semibold mt-1">⚠ Конфликт времени!</div>}
        </div>
      )}
    </div>
  );
}

// ─── Lenta Band (shown across timeline header) ────────────────────────────────

function LentaBand({ lenta, dayOfWeek }: { lenta: Lenta; dayOfWeek: number }) {
  if (lenta.dayOfWeek !== dayOfWeek) return null;
  const left = pct(lenta.startTime);
  const w = Math.max(width(lenta.startTime, lenta.endTime), 2);
  return (
    <div
      className="absolute top-0 bottom-0 flex items-center justify-center overflow-hidden rounded-sm opacity-20 border"
      style={{ left: `${left}%`, width: `${w}%`, backgroundColor: lenta.color, borderColor: lenta.color }}
    />
  );
}

// ─── Staff Row ────────────────────────────────────────────────────────────────

function StaffRow({
  timeline, lentas, dayOfWeek, onDropConflict
}: {
  timeline: StaffTimeline;
  lentas: Lenta[];
  dayOfWeek: number;
  onDropConflict: (msg: string) => void;
}) {
  const conflictIds = new Set(timeline.conflicts.map((c) => c.slotId));
  const heatColor = HEAT_STYLE[timeline.heatLevel];

  // Find if this teacher is in a lenta for today
  const myLentas = (lentas ?? []).filter((l) =>
    l.dayOfWeek === dayOfWeek &&
    l.groups.some((g) =>
      g.teacherName === timeline.staffName ||
      timeline.staffName.includes(g.teacherName.split(" ")[0]!)
    )
  );

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const teacherName = e.dataTransfer.getData("teacherName");
    const dow = parseInt(e.dataTransfer.getData("dayOfWeek"));
    // Find lesson number from drop position
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const mins = TIMELINE_START + relX * TOTAL_MINS;
    // Find which lesson slot this corresponds to
    const BELL_SLOTS = [
      { lesson: 1, start: 7*60+30+30, end: 7*60+30+75 },
      { lesson: 2, start: 9*60, end: 9*60+45 },
      { lesson: 3, start: 10*60, end: 10*60+45 },
      { lesson: 4, start: 11*60+5, end: 11*60+50 },
      { lesson: 5, start: 12*60, end: 12*60+45 },
      { lesson: 6, start: 13*60, end: 13*60+45 },
      { lesson: 7, start: 14*60, end: 14*60+45 },
    ];
    const lessonSlot = BELL_SLOTS.find((b) => mins >= b.start - 10 && mins <= b.end + 10);
    if (!lessonSlot) return;

    try {
      const res = await fetch(`${API_BASE}/api/tasks/lentas/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherName, lessonNumber: lessonSlot.lesson, dayOfWeek: dow }),
      });
      const data = await res.json() as { conflict: boolean; reason?: string };
      if (data.conflict) {
        onDropConflict(data.reason ?? "Конфликт с лентой");
      }
    } catch { /* ignore */ }
  };

  return (
    <div className="flex items-center gap-2 group hover:bg-muted/20 rounded-lg px-2 py-1">
      {/* Name column */}
      <div className="w-36 shrink-0">
        <div className="text-[11px] font-semibold text-foreground truncate leading-tight">
          {timeline.staffName}
        </div>
        <div className="text-[9px] text-muted-foreground truncate">{timeline.staffRole}</div>
        <div className="flex items-center gap-1 mt-0.5">
          <div className={`w-1.5 h-1.5 rounded-full ${heatColor}`} />
          <span className={`text-[9px] font-medium ${timeline.heatLevel === "red" ? "text-red-600" : timeline.heatLevel === "yellow" ? "text-amber-600" : "text-emerald-600"}`}>
            {Math.round(timeline.totalLoadMinutes / 60 * 10) / 10}ч · {HEAT_LABEL[timeline.heatLevel]}
          </span>
          {myLentas.length > 0 && (
            <span className="text-[8px] px-1 rounded-sm font-bold text-white" style={{ backgroundColor: myLentas[0]!.color }}>
              ЛЕНТА
            </span>
          )}
        </div>
      </div>

      {/* Timeline track */}
      <div
        className="flex-1 h-9 relative"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        {/* Background grid lines */}
        {BELL_MARKS.map((t) => (
          <div
            key={t}
            className="absolute top-0 bottom-0 w-px bg-border/30"
            style={{ left: `${pct(t)}%` }}
          />
        ))}

        {/* Lenta shading bands */}
        {myLentas.map((l) => (
          <LentaBand key={l.id} lenta={l} dayOfWeek={dayOfWeek} />
        ))}

        {/* Slot blocks */}
        {timeline.slots
          .filter((s) => s.type !== "free")
          .map((slot) => (
            <SlotBlock
              key={slot.id}
              slot={slot}
              conflicting={conflictIds.has(slot.id)}
              teacherName={timeline.staffName}
              dayOfWeek={dayOfWeek}
              onConflict={onDropConflict}
            />
          ))}

        {/* Conflict badge */}
        {timeline.conflicts.length > 0 && (
          <div className="absolute right-0 top-0 bottom-0 flex items-center">
            <AlertTriangle className="w-3 h-3 text-red-500" />
          </div>
        )}
      </div>

      {/* Load bar */}
      <div className="w-12 shrink-0">
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${heatColor}`}
            style={{ width: `${Math.min((timeline.totalLoadMinutes / 360) * 100, 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Staff groups ─────────────────────────────────────────────────────────────

const STAFF_PRESETS: { label: string; name: string; role: string }[] = [
  { label: "Слесарь (ремонт)", name: "Слесарь", role: "handyman" },
  { label: "Завуч",            name: "Завуч",    role: "admin" },
  { label: "Директор",         name: "Директор", role: "admin" },
  ...TEACHERS.slice(0, 12).map((t) => ({ label: t.name, name: t.name, role: "teacher" })),
];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ERPSchedulePage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"timeline" | "heatmap" | "lentas" | "manage">("timeline");
  const [dayOfWeek, setDayOfWeek] = React.useState<number>(() => {
    const d = new Date().getDay();
    return d === 0 ? 1 : d === 6 ? 5 : d;
  });
  const [selected, setSelected] = React.useState<string[]>(
    ["Слесарь", "Завуч", ...TEACHERS.slice(0, 4).map((t) => t.name)]
  );
  const [timelines, setTimelines] = React.useState<StaffTimeline[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [lentas, setLentas] = React.useState<Lenta[]>([]);
  const [heatRows, setHeatRows] = React.useState<HeatRow[]>([]);
  const [heatLoading, setHeatLoading] = React.useState(false);
  const [dropConflictMsg, setDropConflictMsg] = React.useState<string | null>(null);

  // ── Admin management state ──
  const [adminTeacher, setAdminTeacher] = React.useState<string>("");
  const [teacherSearch, setTeacherSearch] = React.useState("");
  const [adminEntries, setAdminEntries] = React.useState<ScheduleEntry[]>([]);
  const [adminLoading, setAdminLoading] = React.useState(false);
  const [adminDay, setAdminDay] = React.useState<number>(1);
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [addForm, setAddForm] = React.useState({
    lessonNumber: "1", className: "", subjectName: "", roomNumber: "",
  });
  const [savingAdd, setSavingAdd] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<number | null>(null);
  const [editingEntry, setEditingEntry] = React.useState<ScheduleEntry | null>(null);

  const fetchAdminEntries = React.useCallback(async (name: string) => {
    if (!name) return;
    setAdminLoading(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/schedule/teacher?name=${encodeURIComponent(name)}`);
      const d = await r.json() as { entries: ScheduleEntry[] };
      setAdminEntries(d.entries ?? []);
    } catch { setAdminEntries([]); }
    finally { setAdminLoading(false); }
  }, []);

  const handleSelectTeacher = (name: string) => {
    setAdminTeacher(name);
    setShowAddForm(false);
    setEditingEntry(null);
    fetchAdminEntries(name);
  };

  const handleAddSlot = async () => {
    if (!adminTeacher || !addForm.className.trim() || !addForm.subjectName.trim()) return;
    setSavingAdd(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek: adminDay,
          lessonNumber: parseInt(addForm.lessonNumber),
          className: addForm.className.trim(),
          subjectName: addForm.subjectName.trim(),
          teacherName: adminTeacher,
          roomNumber: addForm.roomNumber.trim() || null,
        }),
      });
      if (r.ok) {
        toast({ title: "Урок добавлен", description: `${addForm.subjectName} — ${addForm.className}` });
        setAddForm({ lessonNumber: "1", className: "", subjectName: "", roomNumber: "" });
        setShowAddForm(false);
        fetchAdminEntries(adminTeacher);
      } else {
        const d = await r.json() as { error?: string };
        toast({ title: "Ошибка", description: d.error ?? "Не удалось добавить", variant: "destructive" });
      }
    } catch {
      toast({ title: "Ошибка сети", variant: "destructive" });
    } finally { setSavingAdd(false); }
  };

  const handleDeleteSlot = async (id: number) => {
    setDeletingId(id);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/schedule/${id}`, { method: "DELETE" });
      if (r.ok) {
        setAdminEntries((prev) => prev.filter((e) => e.id !== id));
        toast({ title: "Слот удалён" });
      } else {
        toast({ title: "Ошибка удаления", variant: "destructive" });
      }
    } catch { toast({ title: "Ошибка сети", variant: "destructive" }); }
    finally { setDeletingId(null); }
  };

  const handleUpdateSlot = async () => {
    if (!editingEntry) return;
    setSavingAdd(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/schedule/${editingEntry.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonNumber: editingEntry.lessonNumber,
          className: editingEntry.className,
          subjectName: editingEntry.subjectName,
          roomNumber: editingEntry.roomNumber,
        }),
      });
      if (r.ok) {
        toast({ title: "Обновлено" });
        setEditingEntry(null);
        fetchAdminEntries(adminTeacher);
      } else {
        toast({ title: "Ошибка", variant: "destructive" });
      }
    } catch { toast({ title: "Ошибка сети", variant: "destructive" }); }
    finally { setSavingAdd(false); }
  };

  const fetchLentas = React.useCallback(async (day: number) => {
    try {
      const r = await fetch(`${API_BASE}/api/tasks/lentas?day=${day}`);
      const d = await r.json() as { lentas: Lenta[] };
      setLentas(d.lentas ?? []);
    } catch { setLentas([]); }
  }, []);

  const fetchHeatmap = React.useCallback(async (day: number) => {
    setHeatLoading(true);
    try {
      const r = await fetch(`${API_BASE}/api/tasks/heatmap?day=${day}`);
      const d = await r.json() as { rows: HeatRow[] };
      setHeatRows(d.rows ?? []);
    } catch { setHeatRows([]); }
    finally { setHeatLoading(false); }
  }, []);

  const fetchTimelines = React.useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.all(
        selected.map(async (name) => {
          const preset = STAFF_PRESETS.find((p) => p.name === name);
          const role = preset?.role ?? "teacher";
          const url = `${API_BASE}/api/tasks/erp-timeline?name=${encodeURIComponent(name)}&role=${role}&day=${dayOfWeek}`;
          const res = await fetch(url);
          if (!res.ok) return null;
          return res.json() as Promise<StaffTimeline>;
        })
      );
      setTimelines(results.filter(Boolean) as StaffTimeline[]);
    } catch (err) {
      toast({ title: "Ошибка загрузки", description: "Не удалось получить расписание", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [selected, dayOfWeek]);

  React.useEffect(() => {
    fetchTimelines();
    fetchLentas(dayOfWeek);
    fetchHeatmap(dayOfWeek);
  }, [fetchTimelines, fetchLentas, fetchHeatmap, dayOfWeek]);

  // Auto-clear drop conflict toast
  React.useEffect(() => {
    if (!dropConflictMsg) return;
    const t = setTimeout(() => setDropConflictMsg(null), 4000);
    return () => clearTimeout(t);
  }, [dropConflictMsg]);

  const overloaded = timelines.filter((t) => t.heatLevel === "red").length;
  const conflicts  = timelines.reduce((sum, t) => sum + t.conflicts.length, 0);
  const injected   = timelines.flatMap((t) => t.slots).filter((s) => s.isInjected).length;

  const toggleStaff = (name: string) => {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  return (
    <Layout>
      <div className="flex flex-col gap-4">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-violet-600" />
              ERP-расписание — Полный рабочий день
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Уроки · Дежурства · Ремонты · Собрания · Обходы · Посещения уроков
            </p>
          </div>

          {/* Day selector */}
          <div className="flex items-center gap-1 bg-muted/40 rounded-lg p-1">
            <Button
              variant="ghost" size="sm" className="h-7 w-7 p-0"
              onClick={() => setDayOfWeek((d) => Math.max(1, d - 1))}
              disabled={dayOfWeek <= 1}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            {[1, 2, 3, 4, 5].map((d) => (
              <Button
                key={d}
                variant={dayOfWeek === d ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2 text-[10px] font-semibold"
                onClick={() => setDayOfWeek(d)}
              >
                {DAY_NAMES[d]?.slice(0, 2)}
              </Button>
            ))}
            <Button
              variant="ghost" size="sm" className="h-7 w-7 p-0"
              onClick={() => setDayOfWeek((d) => Math.min(5, d + 1))}
              disabled={dayOfWeek >= 5}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: "Сотрудников", value: timelines.length, color: "text-foreground", bg: "bg-muted/30" },
            { label: "Перегруз 🔴", value: overloaded, color: "text-red-700", bg: "bg-red-50 border border-red-100" },
            { label: "Конфликтов ⚠", value: conflicts, color: "text-amber-700", bg: "bg-amber-50 border border-amber-100" },
            { label: "Авто-вставок ⚡", value: injected, color: "text-orange-700", bg: "bg-orange-50 border border-orange-100" },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-xl px-3 py-2 ${kpi.bg}`}>
              <div className={`text-xl font-bold ${kpi.color}`}>{kpi.value}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{kpi.label}</div>
            </div>
          ))}
        </div>

        {/* Tab nav */}
        <div className="flex gap-1 bg-muted/40 rounded-lg p-1 self-start flex-wrap">
          {[
            { id: "timeline", label: "Тайм-лайн", icon: <Zap className="w-3 h-3" /> },
            { id: "heatmap", label: "Тепловая карта", icon: <Grid3X3 className="w-3 h-3" /> },
            { id: "lentas", label: "Ленты", icon: <Layers className="w-3 h-3" /> },
            { id: "manage", label: "Управление", icon: <Pencil className="w-3 h-3" /> },
          ].map((tab) => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? "default" : "ghost"}
              size="sm"
              className="h-7 px-2.5 text-[11px] font-semibold gap-1"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
            >
              {tab.icon}{tab.label}
            </Button>
          ))}
        </div>

        {/* Drop conflict banner */}
        {dropConflictMsg && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-300 rounded-lg px-3 py-2 text-sm text-red-700 font-semibold animate-pulse">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {dropConflictMsg}
          </div>
        )}

        {/* Legend (timeline only) */}
        {activeTab === "timeline" && (
        <div className="flex flex-wrap gap-2 text-[9px]">
          {([
            ["lesson","Урок"],["window","Окно"],["duty","Дежурство"],["meeting","Собрание"],
            ["repair","Ремонт ⚡"],["observation","Посещение"],["inspection","Обход"],["paperwork","Документы"],
          ] as [SlotType, string][]).map(([type, label]) => {
            const c = SLOT_COLORS[type];
            return (
              <span key={type} className={`flex items-center gap-1 px-1.5 py-0.5 rounded border ${c.bg} ${c.border} ${c.text} font-semibold`}>
                {label}
              </span>
            );
          })}
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-orange-400 bg-orange-50 text-orange-700 font-semibold">
            ⚡ = авто-инжекция
          </span>
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-violet-400 bg-violet-50 text-violet-700 font-semibold">
            Тащи блок → валидация конфликта
          </span>
        </div>
        )}

        {/* ── TIMELINE TAB ── */}
        {activeTab === "timeline" && (
          <>
            {/* Staff Selector */}
            <Card>
              <CardHeader className="pb-2 border-b border-border/50">
                <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Сотрудники на экране
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3 flex flex-wrap gap-1.5">
                {STAFF_PRESETS.map((p) => (
                  <Button
                    key={p.name}
                    variant={selected.includes(p.name) ? "default" : "outline"}
                    size="sm"
                    className="h-6 text-[10px] px-2"
                    onClick={() => toggleStaff(p.name)}
                  >
                    {p.label.split(" ")[0]}
                  </Button>
                ))}
              </CardContent>
            </Card>

            {/* Timeline Grid */}
            <Card>
              <CardHeader className="pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Zap className="w-4 h-4 text-violet-500" />
                    {DAY_NAMES[dayOfWeek]} — Тайм-лайн
                  </CardTitle>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={fetchTimelines}>
                    {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Обновить"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-3 px-3 overflow-x-auto">
                {/* Time axis */}
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-36 shrink-0" />
                  <div className="flex-1 relative h-4">
                    {BELL_MARKS.filter((_, i) => i % 2 === 0).map((t) => (
                      <span
                        key={t}
                        className="absolute text-[9px] text-muted-foreground font-mono -translate-x-1/2"
                        style={{ left: `${pct(t)}%` }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="w-12 shrink-0" />
                </div>

                {/* Rows */}
                {loading ? (
                  <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground text-sm">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Генерация расписания ERP...
                  </div>
                ) : timelines.length === 0 ? (
                  <div className="text-center py-12 text-sm text-muted-foreground">
                    Выберите сотрудников выше
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {timelines.map((tl) => (
                      <StaffRow
                        key={tl.staffName}
                        timeline={tl}
                        lentas={lentas}
                        dayOfWeek={dayOfWeek}
                        onDropConflict={(msg) => setDropConflictMsg(msg)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* ── HEATMAP TAB ── */}
        {activeTab === "heatmap" && (
          <Card>
            <CardHeader className="pb-2 border-b border-border/50">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Grid3X3 className="w-4 h-4 text-violet-500" />
                Тепловая карта нагрузки — {DAY_NAMES[dayOfWeek]}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-3 overflow-x-auto">
              {heatLoading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Загрузка тепловой карты...
                </div>
              ) : heatRows.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted-foreground">
                  Нет данных. Добавьте расписание через Telegram-бота.
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr>
                      <th className="text-left pr-3 py-1.5 font-semibold text-muted-foreground w-36">Учитель</th>
                      {[1,2,3,4,5,6,7].map((n) => (
                        <th key={n} className="px-1 py-1.5 text-center font-semibold text-muted-foreground">{n}-й</th>
                      ))}
                      <th className="px-2 py-1.5 text-center font-semibold text-muted-foreground">Всего</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatRows.map((row) => (
                      <tr key={row.teacherName} className="border-t border-border/30 hover:bg-muted/20">
                        <td className="pr-3 py-1.5 font-medium text-foreground truncate max-w-[140px]">{row.teacherName}</td>
                        {[1,2,3,4,5,6,7].map((n) => {
                          const cell = row.lessons.find((l) => l.lessonNumber === n);
                          const hasLesson = cell?.hasLesson ?? false;
                          const isLenta = cell?.isLentaSlot ?? false;
                          return (
                            <td key={n} className="px-1 py-1 text-center">
                              <div className={`mx-auto w-6 h-6 rounded flex items-center justify-center text-[9px] font-bold
                                ${!hasLesson ? "bg-muted/30 text-muted-foreground/40" : isLenta
                                  ? "bg-violet-200 text-violet-800 border border-violet-400"
                                  : row.heat === "red" ? "bg-red-200 text-red-800"
                                  : row.heat === "yellow" ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"}
                              `}>
                                {hasLesson ? (isLenta ? "Л" : "✓") : ""}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-2 py-1.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold
                            ${row.heat === "red" ? "bg-red-100 text-red-700" : row.heat === "yellow" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}
                          `}>
                            {row.lessonCount}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="flex gap-3 mt-3 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block" />≤3 урока</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 inline-block" />4–5 уроков</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 border border-red-400 inline-block" />6+ = перегруз</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-violet-200 border border-violet-400 inline-block" />Л = слот ленты</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── LENTAS TAB ── */}
        {activeTab === "lentas" && (
          <div className="flex flex-col gap-3">
            {lentas.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                Лент на {DAY_NAMES[dayOfWeek]} нет (проверьте другой день)
              </div>
            ) : lentas.map((lenta) => (
              <Card key={lenta.id} className="border-l-4" style={{ borderLeftColor: lenta.color }}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Layers className="w-4 h-4" style={{ color: lenta.color }} />
                    {lenta.name}
                    <span className="text-xs font-normal text-muted-foreground ml-2">
                      {lenta.startTime}–{lenta.endTime} · Урок {lenta.lessonNumber}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {lenta.groups.map((g) => (
                      <div key={g.teacherName} className="rounded-lg border border-border/50 px-3 py-2 bg-muted/20">
                        <div className="text-[10px] font-bold uppercase tracking-wide mb-1" style={{ color: lenta.color }}>
                          {g.level}
                        </div>
                        <div className="text-xs font-semibold text-foreground truncate">{g.teacherName.split(" ")[0]}</div>
                        <div className="text-[10px] text-muted-foreground">Каб. {g.room}</div>
                        <div className="text-[10px] text-muted-foreground">{g.classes.join(", ")}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* ── MANAGE TAB ── */}
        {activeTab === "manage" && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-4 flex-col lg:flex-row">

              {/* Left: teacher picker */}
              <Card className="lg:w-72 shrink-0">
                <CardHeader className="pb-2 border-b border-border/50">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" />
                    Выберите учителя
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="relative mb-2">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Поиск..."
                      value={teacherSearch}
                      onChange={(e) => setTeacherSearch(e.target.value)}
                      className="h-8 pl-7 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5 max-h-[360px] overflow-y-auto">
                    {TEACHERS
                      .filter((t) => t.name.toLowerCase().includes(teacherSearch.toLowerCase()))
                      .map((t) => (
                        <button
                          key={t.name}
                          onClick={() => handleSelectTeacher(t.name)}
                          className={`text-left px-2.5 py-1.5 rounded-md text-xs transition-colors
                            ${adminTeacher === t.name
                              ? "bg-primary text-primary-foreground font-semibold"
                              : "hover:bg-muted text-foreground"
                            }`}
                        >
                          <div className="font-medium">{t.name}</div>
                          <div className="text-[10px] opacity-60">{t.subject}</div>
                        </button>
                      ))}
                  </div>
                </CardContent>
              </Card>

              {/* Right: schedule management */}
              <div className="flex-1 flex flex-col gap-3">
                {!adminTeacher ? (
                  <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
                    Выберите учителя слева
                  </div>
                ) : (
                  <>
                    {/* Teacher header + load summary */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-foreground">{adminTeacher}</h3>
                        <p className="text-xs text-muted-foreground">
                          Всего уроков: {adminEntries.length} · Уникальных дней: {new Set(adminEntries.map(e => e.dayOfWeek)).size}
                        </p>
                      </div>
                      <div className={`px-2.5 py-1 rounded-full text-xs font-bold
                        ${adminEntries.length >= 30 ? "bg-red-100 text-red-700" : adminEntries.length >= 20 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}
                      `}>
                        {adminEntries.length >= 30 ? "Перегруз" : adminEntries.length >= 20 ? "Высокая нагрузка" : "Норма"}
                      </div>
                    </div>

                    {/* Day selector for management */}
                    <div className="flex gap-1 bg-muted/40 rounded-lg p-1 self-start">
                      {DAY_NUMS.map((d) => {
                        const count = adminEntries.filter((e) => e.dayOfWeek === d).length;
                        return (
                          <button
                            key={d}
                            onClick={() => { setAdminDay(d); setShowAddForm(false); setEditingEntry(null); }}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors
                              ${adminDay === d ? "bg-primary text-primary-foreground" : "hover:bg-muted text-muted-foreground"}`}
                          >
                            {["Пн","Вт","Ср","Чт","Пт"][d-1]}
                            {count > 0 && (
                              <span className={`text-[9px] rounded-full px-1 ${adminDay === d ? "bg-white/20" : "bg-muted-foreground/20"}`}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Entries for selected day */}
                    <Card>
                      <CardHeader className="pb-2 border-b border-border/50">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            {["Понедельник","Вторник","Среда","Четверг","Пятница"][adminDay-1]}
                            {adminLoading && <Loader2 className="inline ml-2 w-3 h-3 animate-spin" />}
                          </CardTitle>
                          <Button
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => { setShowAddForm(true); setEditingEntry(null); }}
                          >
                            <Plus className="w-3 h-3" /> Добавить урок
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-3">
                        {/* Add form */}
                        {showAddForm && (
                          <div className="mb-3 p-3 bg-muted/30 rounded-lg border border-border/60 flex flex-col gap-2">
                            <div className="text-xs font-semibold text-foreground mb-1">Новый урок — {["Пн","Вт","Ср","Чт","Пт"][adminDay-1]}</div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <Label className="text-[10px] text-muted-foreground">Номер урока</Label>
                                <Select value={addForm.lessonNumber} onValueChange={(v) => setAddForm((f) => ({ ...f, lessonNumber: v }))}>
                                  <SelectTrigger className="h-8 text-xs mt-0.5">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {LESSON_NUMS.map((n) => (
                                      <SelectItem key={n} value={String(n)} className="text-xs">
                                        {n}-й урок ({BELL_TIME[n]})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div>
                                <Label className="text-[10px] text-muted-foreground">Класс</Label>
                                <Input
                                  placeholder="напр. 7А"
                                  value={addForm.className}
                                  onChange={(e) => setAddForm((f) => ({ ...f, className: e.target.value }))}
                                  className="h-8 text-xs mt-0.5"
                                />
                              </div>
                              <div>
                                <Label className="text-[10px] text-muted-foreground">Предмет</Label>
                                <Input
                                  placeholder="напр. Математика"
                                  value={addForm.subjectName}
                                  onChange={(e) => setAddForm((f) => ({ ...f, subjectName: e.target.value }))}
                                  className="h-8 text-xs mt-0.5"
                                />
                              </div>
                              <div>
                                <Label className="text-[10px] text-muted-foreground">Кабинет</Label>
                                <Input
                                  placeholder="напр. 214"
                                  value={addForm.roomNumber}
                                  onChange={(e) => setAddForm((f) => ({ ...f, roomNumber: e.target.value }))}
                                  className="h-8 text-xs mt-0.5"
                                />
                              </div>
                            </div>
                            <div className="flex gap-2 mt-1">
                              <Button
                                size="sm" className="h-7 text-xs gap-1" onClick={handleAddSlot}
                                disabled={savingAdd || !addForm.className.trim() || !addForm.subjectName.trim()}
                              >
                                {savingAdd ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                                Сохранить
                              </Button>
                              <Button
                                size="sm" variant="ghost" className="h-7 text-xs gap-1"
                                onClick={() => setShowAddForm(false)}
                              >
                                <X className="w-3 h-3" /> Отмена
                              </Button>
                            </div>
                          </div>
                        )}

                        {/* Lesson list */}
                        {(() => {
                          const dayEntries = adminEntries
                            .filter((e) => e.dayOfWeek === adminDay)
                            .sort((a, b) => a.lessonNumber - b.lessonNumber);
                          if (dayEntries.length === 0) {
                            return (
                              <div className="text-center py-8 text-sm text-muted-foreground">
                                Уроков нет. Нажмите «Добавить урок».
                              </div>
                            );
                          }
                          return (
                            <div className="flex flex-col gap-1.5">
                              {dayEntries.map((entry) => (
                                <div key={entry.id}>
                                  {editingEntry?.id === entry.id ? (
                                    /* Inline edit form */
                                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex flex-col gap-2">
                                      <div className="grid grid-cols-2 gap-2">
                                        <div>
                                          <Label className="text-[10px] text-muted-foreground">Урок</Label>
                                          <Select
                                            value={String(editingEntry.lessonNumber)}
                                            onValueChange={(v) => setEditingEntry((e) => e ? { ...e, lessonNumber: parseInt(v) } : e)}
                                          >
                                            <SelectTrigger className="h-7 text-xs mt-0.5"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                              {LESSON_NUMS.map((n) => (
                                                <SelectItem key={n} value={String(n)} className="text-xs">{n}-й ({BELL_TIME[n]})</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                        <div>
                                          <Label className="text-[10px] text-muted-foreground">Класс</Label>
                                          <Input
                                            value={editingEntry.className}
                                            onChange={(e) => setEditingEntry((prev) => prev ? { ...prev, className: e.target.value } : prev)}
                                            className="h-7 text-xs mt-0.5"
                                          />
                                        </div>
                                        <div>
                                          <Label className="text-[10px] text-muted-foreground">Предмет</Label>
                                          <Input
                                            value={editingEntry.subjectName}
                                            onChange={(e) => setEditingEntry((prev) => prev ? { ...prev, subjectName: e.target.value } : prev)}
                                            className="h-7 text-xs mt-0.5"
                                          />
                                        </div>
                                        <div>
                                          <Label className="text-[10px] text-muted-foreground">Кабинет</Label>
                                          <Input
                                            value={editingEntry.roomNumber ?? ""}
                                            onChange={(e) => setEditingEntry((prev) => prev ? { ...prev, roomNumber: e.target.value } : prev)}
                                            className="h-7 text-xs mt-0.5"
                                          />
                                        </div>
                                      </div>
                                      <div className="flex gap-1.5">
                                        <Button size="sm" className="h-6 text-[10px] gap-1" onClick={handleUpdateSlot} disabled={savingAdd}>
                                          {savingAdd ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Save className="w-2.5 h-2.5" />}
                                          Сохранить
                                        </Button>
                                        <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1" onClick={() => setEditingEntry(null)}>
                                          <X className="w-2.5 h-2.5" /> Отмена
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    /* Normal entry row */
                                    <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-border/40 hover:border-border bg-card hover:bg-muted/20 transition-colors group">
                                      <div className="w-8 h-8 rounded-md bg-violet-100 flex items-center justify-center shrink-0">
                                        <span className="text-xs font-bold text-violet-700">{entry.lessonNumber}</span>
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="text-xs font-semibold text-foreground">{entry.subjectName}</div>
                                        <div className="text-[10px] text-muted-foreground">
                                          Класс {entry.className}
                                          {entry.roomNumber && <span> · Каб. {entry.roomNumber}</span>}
                                          <span className="text-[9px] ml-1 opacity-60">({BELL_TIME[entry.lessonNumber]})</span>
                                          {entry.isSubstitution === "true" && (
                                            <span className="ml-1.5 text-[9px] bg-amber-100 text-amber-700 px-1 rounded font-semibold">Замена</span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button
                                          size="sm" variant="ghost"
                                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                          onClick={() => { setEditingEntry(entry); setShowAddForm(false); }}
                                        >
                                          <Pencil className="w-3 h-3" />
                                        </Button>
                                        <Button
                                          size="sm" variant="ghost"
                                          className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                                          onClick={() => handleDeleteSlot(entry.id)}
                                          disabled={deletingId === entry.id}
                                        >
                                          {deletingId === entry.id
                                            ? <Loader2 className="w-3 h-3 animate-spin" />
                                            : <Trash2 className="w-3 h-3" />
                                          }
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>

                    {/* Load summary per day */}
                    <div className="grid grid-cols-5 gap-2">
                      {DAY_NUMS.map((d) => {
                        const n = adminEntries.filter((e) => e.dayOfWeek === d).length;
                        const heat = n >= 6 ? "bg-red-100 text-red-700 border-red-200" : n >= 4 ? "bg-amber-100 text-amber-700 border-amber-200" : "bg-emerald-100 text-emerald-700 border-emerald-200";
                        return (
                          <div
                            key={d}
                            className={`rounded-xl border px-2 py-2 text-center cursor-pointer transition-colors ${heat} ${adminDay === d ? "ring-2 ring-offset-1 ring-current" : ""}`}
                            onClick={() => { setAdminDay(d); setShowAddForm(false); setEditingEntry(null); }}
                          >
                            <div className="text-base font-bold">{n}</div>
                            <div className="text-[9px] font-medium">{["Пн","Вт","Ср","Чт","Пт"][d-1]}</div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Conflict warnings panel (timeline only) */}
        {activeTab === "timeline" && conflicts > 0 && (
          <Card className="border-red-200 bg-red-50/40">
            <CardHeader className="pb-2 border-b border-red-200/50">
              <CardTitle className="text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Конфликты в расписании ({conflicts})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              <div className="flex flex-col gap-1">
                {timelines.flatMap((tl) =>
                  tl.conflicts.map((c) => (
                    <div key={c.slotId} className="text-xs text-red-700 bg-red-100 rounded px-2 py-1.5 border border-red-200">
                      <span className="font-semibold">{tl.staffName}:</span> {c.message}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        )}

      </div>
    </Layout>
  );
}
