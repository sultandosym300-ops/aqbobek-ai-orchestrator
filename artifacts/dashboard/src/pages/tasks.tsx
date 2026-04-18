import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTasks, getGetTasksQueryKey,
  useCreateTask, useUpdateTask, useDeleteTask,
  useCreateTasksFromVoice, useProcessSubstitution, useQueryPolicy,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import {
  Mic, MicOff, Send, Plus, CheckCheck, Trash2, AlertCircle,
  Clock, UserCheck, Bot, ClipboardList, RefreshCw, ChevronDown, ChevronUp,
} from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import type { Task } from "@workspace/api-client-react";

const PRIORITY_CONFIG = {
  high: { label: "Высокий", badge: "bg-red-100 text-red-700 border-red-200", dot: "bg-red-500" },
  medium: { label: "Средний", badge: "bg-yellow-100 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  low: { label: "Низкий", badge: "bg-green-100 text-green-700 border-green-200", dot: "bg-green-500" },
};

const STATUS_CONFIG = {
  open: { label: "Открыта", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  in_progress: { label: "В работе", badge: "bg-purple-50 text-purple-700 border-purple-200" },
  done: { label: "Выполнена", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

function PriorityBadge({ priority }: { priority: string }) {
  const cfg = PRIORITY_CONFIG[priority as keyof typeof PRIORITY_CONFIG] ?? PRIORITY_CONFIG.medium;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.open;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.badge}`}>
      {cfg.label}
    </span>
  );
}

function TaskCard({ task, onStatusChange, onDelete }: {
  task: Task;
  onStatusChange: (id: number, status: string) => void;
  onDelete: (id: number) => void;
}) {
  const isDone = task.status === "done";
  return (
    <Card className={`border-border/60 transition-all hover:shadow-sm ${isDone ? "opacity-60" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <button
            onClick={() => onStatusChange(task.id, isDone ? "open" : "done")}
            className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
              isDone ? "bg-emerald-500 border-emerald-500 text-white" : "border-border hover:border-primary"
            }`}
          >
            {isDone && <CheckCheck className="w-3 h-3" />}
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`font-medium text-sm ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {task.title}
              </span>
              <PriorityBadge priority={task.priority} />
              <StatusBadge status={task.status} />
            </div>
            {task.description && (
              <p className="text-xs text-muted-foreground mb-2 leading-relaxed">{task.description}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <UserCheck className="w-3 h-3" />
                {task.assigneeName}
              </span>
              {task.dueDate && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {task.dueDate}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {format(new Date(task.createdAt), "d MMM, HH:mm", { locale: ru })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {task.status === "open" && (
              <button
                onClick={() => onStatusChange(task.id, "in_progress")}
                className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
                title="Взять в работу"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => onDelete(task.id)}
              className="p-1.5 rounded-md text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Удалить"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function VoiceInput({ onSubmit, isLoading }: { onSubmit: (text: string) => void; isLoading: boolean }) {
  const [text, setText] = React.useState("");
  const [isListening, setIsListening] = React.useState(false);
  const recognitionRef = React.useRef<any>(null);
  const { toast } = useToast();

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Голосовой ввод недоступен", description: "Ваш браузер не поддерживает Web Speech API", variant: "destructive" });
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "ru-RU";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results as any[])
        .map((r: any) => r[0].transcript)
        .join("");
      setText(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const handleSubmit = () => {
    if (!text.trim()) return;
    onSubmit(text.trim());
    setText("");
  };

  return (
    <div className="flex gap-2 items-end">
      <div className="flex-1">
        <Textarea
          placeholder="Введите задание или надиктуйте голосом... Например: «Айгерим, подготовь актовый зал. Назкен, закажи воду.»"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="resize-none text-sm min-h-[80px]"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleSubmit();
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Button
          variant={isListening ? "destructive" : "outline"}
          size="icon"
          className="h-10 w-10"
          onClick={isListening ? stopListening : startListening}
          title={isListening ? "Остановить запись" : "Начать запись голоса"}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </Button>
        <Button
          size="icon"
          className="h-10 w-10"
          onClick={handleSubmit}
          disabled={!text.trim() || isLoading}
          title="Создать задачи (Ctrl+Enter)"
        >
          {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}

function SubstitutionPanel() {
  const [text, setText] = React.useState("");
  const { toast } = useToast();
  const mutation = useProcessSubstitution();

  const handleSubmit = async () => {
    if (!text.trim()) return;
    try {
      const result = await mutation.mutateAsync({ data: { text } });
      toast({
        title: "Замена оформлена",
        description: result.plan.summary,
      });
      setText("");
    } catch {
      toast({ title: "Ошибка", description: "Не удалось оформить замену", variant: "destructive" });
    }
  };

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-orange-500" />
          Умная замена учителя
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Напишите «Учитель [Фамилия] заболел» — система найдёт замену и отправит уведомление.
        </p>
        <div className="flex gap-2">
          <Input
            placeholder="Например: Жоламан сегодня заболел"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!text.trim() || mutation.isPending}
          >
            {mutation.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : "Найти замену"}
          </Button>
        </div>
        {mutation.data && (
          <div className="space-y-2">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-sm">
              <p className="font-semibold text-emerald-800 mb-1">✓ Замена назначена</p>
              <p className="text-emerald-700 text-xs leading-relaxed">{mutation.data.plan.summary}</p>
            </div>
            <div className={`flex items-start gap-2 rounded-lg p-2.5 text-xs border ${
              mutation.data.notificationSent
                ? "bg-blue-50 border-blue-200 text-blue-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}>
              {mutation.data.notificationSent ? (
                <>
                  <CheckCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-600" />
                  <span>
                    <b>Уведомление отправлено</b> в Telegram учителю{" "}
                    <b>{mutation.data.substituteTeacherName ?? mutation.data.plan.substituteTeacher}</b>
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
                  <span>
                    <b>Замена создана, но учитель не зарегистрирован в боте.</b><br />
                    <span className="text-amber-700">
                      Попросите <b>{mutation.data.substituteTeacherName ?? mutation.data.plan.substituteTeacher}</b>{" "}
                      написать боту /start и зарегистрироваться — тогда уведомления будут приходить автоматически.
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PolicyAssistant() {
  const [question, setQuestion] = React.useState("");
  const [history, setHistory] = React.useState<Array<{ q: string; a: string }>>([]);
  const mutation = useQueryPolicy();

  const handleAsk = async () => {
    if (!question.trim()) return;
    const q = question.trim();
    setQuestion("");
    try {
      const result = await mutation.mutateAsync({ data: { question: q } });
      setHistory((prev) => [...prev, { q, a: result.answer }]);
    } catch {
      setHistory((prev) => [...prev, { q, a: "Ошибка при обращении к базе знаний. Попробуйте снова." }]);
    }
  };

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Bot className="w-4 h-4 text-primary" />
          Помощник по приказам
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Задайте вопрос по Приказам МЗ РК №76, №110 и МОН РК №130. Ответ — на основе документов.
        </p>
        {history.length > 0 && (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {history.map((item, i) => (
              <div key={i} className="space-y-1">
                <div className="bg-primary/5 rounded-lg p-2.5 text-xs">
                  <p className="font-medium text-primary mb-1">Вопрос:</p>
                  <p className="text-foreground">{item.q}</p>
                </div>
                <div className="bg-muted/40 rounded-lg p-2.5 text-xs whitespace-pre-wrap">
                  <p className="font-medium text-muted-foreground mb-1">Ответ ИИ-помощника:</p>
                  <p className="text-foreground leading-relaxed">{item.a}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            placeholder="Как составить расписание? Какие нормы питания?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleAsk()}
          />
          <Button
            size="sm"
            onClick={handleAsk}
            disabled={!question.trim() || mutation.isPending}
          >
            {mutation.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : "Спросить"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TasksPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, refetch } = useGetTasks(
    {},
    { query: { queryKey: getGetTasksQueryKey({}), refetchInterval: 15000 } }
  );

  const createFromVoice = useCreateTasksFromVoice();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const createTask = useCreateTask();

  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [form, setForm] = React.useState({ title: "", description: "", assigneeName: "", priority: "medium" });
  const [filter, setFilter] = React.useState("all");

  const tasks = data?.tasks ?? [];
  const filtered = filter === "all" ? tasks : tasks.filter((t) => t.status === filter || t.priority === filter);

  const counts = {
    open: tasks.filter((t) => t.status === "open").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
    high: tasks.filter((t) => t.priority === "high").length,
  };

  const handleVoiceSubmit = async (text: string) => {
    try {
      const result = await createFromVoice.mutateAsync({ data: { text } });
      const count = result.tasks.length;
      toast({
        title: `Создано ${count} задач${count === 1 ? "а" : count < 5 ? "и" : ""}`,
        description: result.tasks.map((t) => `• ${t.title} → ${t.assigneeName}`).join("\n"),
      });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({}) });
    } catch {
      toast({ title: "Ошибка", description: "Не удалось разобрать задачи", variant: "destructive" });
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    await updateTask.mutateAsync({ id, data: { status } });
    queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({}) });
  };

  const handleDelete = async (id: number) => {
    await deleteTask.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({}) });
  };

  const handleCreate = async () => {
    if (!form.title || !form.assigneeName) return;
    await createTask.mutateAsync({ data: form });
    queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({}) });
    setForm({ title: "", description: "", assigneeName: "", priority: "medium" });
    setShowCreateForm(false);
    toast({ title: "Задача создана" });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">Постановка и контроль поручений учителям</div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Обновить
            </Button>
            <Button size="sm" onClick={() => setShowCreateForm(!showCreateForm)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Создать вручную
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Открытые", value: counts.open, color: "text-blue-600" },
            { label: "В работе", value: counts.in_progress, color: "text-purple-600" },
            { label: "Выполнены", value: counts.done, color: "text-emerald-600" },
            { label: "Срочные", value: counts.high, color: "text-red-600" },
          ].map((s) => (
            <Card key={s.label} className="p-3 border-border/60">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            </Card>
          ))}
        </div>

        {/* Voice-to-Task input */}
        <Card className="border-primary/20 bg-primary/2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Mic className="w-4 h-4 text-primary" />
              Голосовая постановка задач
            </CardTitle>
          </CardHeader>
          <CardContent>
            <VoiceInput onSubmit={handleVoiceSubmit} isLoading={createFromVoice.isPending} />
            <p className="text-xs text-muted-foreground mt-2">
              ИИ автоматически разделит команду на отдельные задачи и отправит уведомления в Telegram.
            </p>
          </CardContent>
        </Card>

        {/* Manual create form */}
        {showCreateForm && (
          <Card className="border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ClipboardList className="w-4 h-4" />
                Новая задача
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Название задачи"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <Textarea
                placeholder="Описание (необязательно)"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="resize-none"
                rows={2}
              />
              <div className="flex gap-3">
                <Input
                  placeholder="Исполнитель"
                  value={form.assigneeName}
                  onChange={(e) => setForm({ ...form, assigneeName: e.target.value })}
                />
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="flex h-10 w-40 rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="low">Низкий</option>
                  <option value="medium">Средний</option>
                  <option value="high">Высокий</option>
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setShowCreateForm(false)}>Отмена</Button>
                <Button size="sm" onClick={handleCreate} disabled={!form.title || !form.assigneeName}>
                  Создать задачу
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Task list + side tools */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tasks list */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex gap-2 flex-wrap">
              {[
                { key: "all", label: "Все" },
                { key: "open", label: "Открытые" },
                { key: "in_progress", label: "В работе" },
                { key: "done", label: "Выполненные" },
                { key: "high", label: "🔴 Срочные" },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    filter === f.key
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {isLoading ? (
              Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
            ) : filtered.length ? (
              filtered.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                />
              ))
            ) : (
              <div className="text-center py-16 bg-muted/20 rounded-xl border border-dashed border-border">
                <ClipboardList className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Задач нет</p>
                <p className="text-xs text-muted-foreground mt-1">Используйте голосовой ввод выше</p>
              </div>
            )}
          </div>

          {/* Side tools */}
          <div className="space-y-4">
            <SubstitutionPanel />
            <PolicyAssistant />
          </div>
        </div>
      </div>
    </Layout>
  );
}
