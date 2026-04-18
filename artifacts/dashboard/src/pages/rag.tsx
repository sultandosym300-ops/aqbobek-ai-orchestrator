import * as React from "react";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useQueryPolicy } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import {
  Bot, Send, RefreshCw, BookOpen, FileText, Scale, Stethoscope,
  ChevronRight, Copy, CheckCheck, Download, Printer, Stamp,
} from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Message = { role: "user" | "ai"; text: string; timestamp: Date };

const QUICK_QUESTIONS = [
  { label: "Нормы питания (Приказ №76)", q: "Какие нормы питания установлены Приказом МЗ РК №76 для школьников?" },
  { label: "Медосмотры (Приказ №110)", q: "Какие требования к медицинским осмотрам педагогов по Приказу МЗ РК №110?" },
  { label: "Учебная нагрузка (Приказ №130)", q: "Какая максимальная учебная нагрузка педагогов по Приказу МОН РК №130?" },
  { label: "Составить приказ о замене", q: "Составь приказ о временном замещении учителя Жоламан Мейрамбека на учителя Нажмадинова Марата в связи с временной нетрудоспособностью" },
  { label: "Правила ведения журналов", q: "Какие требования к ведению классных журналов по Приказу МОН РК №130?" },
  { label: "Составить отчёт по питанию", q: "Подготовь шаблон отчёта по организации питания учащихся согласно Приказу МЗ РК №76" },
];

const DOCUMENT_TEMPLATES = [
  {
    icon: FileText,
    title: "Приказ о замене учителя",
    description: "Временное замещение в связи с болезнью, командировкой или отпуском",
    prompt: "Составь приказ о временном замещении учителя. Учитель: [ФИО]. Заменяющий: [ФИО]. Причина: болезнь. Срок: с [дата] по [дата]. Используй официальный язык согласно нормам делопроизводства РК.",
    color: "bg-blue-50 border-blue-200 text-blue-700",
    iconColor: "text-blue-500",
  },
  {
    icon: Scale,
    title: "Отчёт по Приказу №130",
    description: "Соответствие учебной нагрузки нормативным требованиям МОН РК",
    prompt: "Составь шаблон отчёта о соответствии учебной нагрузки педагогов требованиям Приказа МОН РК №130. Включи все обязательные разделы и таблицы.",
    color: "bg-indigo-50 border-indigo-200 text-indigo-700",
    iconColor: "text-indigo-500",
  },
  {
    icon: Stethoscope,
    title: "Акт о медосмотре (№110)",
    description: "Документация прохождения медицинских осмотров персоналом",
    prompt: "Составь шаблон акта о прохождении периодического медицинского осмотра педагогическим составом согласно Приказу МЗ РК №110.",
    color: "bg-emerald-50 border-emerald-200 text-emerald-700",
    iconColor: "text-emerald-500",
  },
  {
    icon: BookOpen,
    title: "Отчёт по питанию (№76)",
    description: "Ежедневный/месячный отчёт об организации школьного питания",
    prompt: "Составь шаблон ежемесячного отчёта об организации питания учащихся согласно санитарным нормам Приказа МЗ РК №76. Школа: Aqbobek. Количество учащихся: 400.",
    color: "bg-amber-50 border-amber-200 text-amber-700",
    iconColor: "text-amber-500",
  },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      className="p-1 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
      title="Скопировать"
    >
      {copied ? <CheckCheck className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function RagPage() {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [customPrompt, setCustomPrompt] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"chat" | "templates" | "orders">("chat");
  const mutation = useQueryPolicy();
  const { toast } = useToast();
  const bottomRef = React.useRef<HTMLDivElement>(null);

  // Order generator state
  const [orderInput, setOrderInput] = React.useState("");
  const [orderResult, setOrderResult] = React.useState("");
  const [orderLoading, setOrderLoading] = React.useState(false);

  const generateOrder = async () => {
    if (!orderInput.trim() || orderLoading) return;
    setOrderLoading(true);
    setOrderResult("");
    try {
      const res = await fetch(`${API_BASE}/api/tasks/generate-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: orderInput }),
      });
      const data = await res.json();
      if (data.orderText) setOrderResult(data.orderText);
      else toast({ title: "Ошибка генерации", variant: "destructive" });
    } catch {
      toast({ title: "Ошибка соединения", variant: "destructive" });
    } finally {
      setOrderLoading(false);
    }
  };

  const printOrder = () => {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<html><head><title>Приказ</title><style>
      body { font-family: 'Times New Roman', serif; font-size: 14pt; margin: 40px; line-height: 1.8; }
      pre { white-space: pre-wrap; font-family: inherit; }
    </style></head><body><pre>${orderResult}</pre><script>window.print();window.close();</script></body></html>`);
    win.document.close();
  };

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const ask = async (question: string) => {
    if (!question.trim() || mutation.isPending) return;
    const q = question.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q, timestamp: new Date() }]);
    try {
      const result = await mutation.mutateAsync({ data: { question: q } });
      setMessages((prev) => [...prev, { role: "ai", text: result.answer, timestamp: new Date() }]);
    } catch {
      setMessages((prev) => [...prev, {
        role: "ai",
        text: "Не удалось получить ответ. Проверьте соединение и попробуйте снова.",
        timestamp: new Date(),
      }]);
    }
  };

  const useTemplate = (prompt: string) => {
    setActiveTab("chat");
    setInput(prompt);
  };

  const lastAiMessage = [...messages].reverse().find((m) => m.role === "ai");

  return (
    <Layout>
      <div className="flex flex-col gap-4 h-full">
        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-border/60 pb-0">
          {[
            { key: "chat" as const, label: "Чат с ИИ-помощником" },
            { key: "templates" as const, label: "Шаблоны документов" },
            { key: "orders" as const, label: "Генератор приказов" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "chat" ? (
          <div className="flex gap-4 flex-1 min-h-0">
            {/* Quick questions sidebar */}
            <div className="w-64 shrink-0 flex flex-col gap-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                Быстрые вопросы
              </div>
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q.label}
                  onClick={() => ask(q.q)}
                  disabled={mutation.isPending}
                  className="text-left px-3 py-2 rounded-lg border border-border/60 bg-card hover:bg-accent hover:border-primary/30 transition-all text-xs font-medium text-foreground/80 hover:text-foreground flex items-center gap-2 group"
                >
                  <ChevronRight className="w-3 h-3 text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  <span className="leading-tight">{q.label}</span>
                </button>
              ))}

              <div className="mt-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                База знаний
              </div>
              {[
                { icon: Scale, label: "МОН РК Приказ №130", sub: "Учебная нагрузка педагогов" },
                { icon: Stethoscope, label: "МЗ РК Приказ №110", sub: "Медосмотры персонала" },
                { icon: BookOpen, label: "МЗ РК Приказ №76", sub: "Нормы школьного питания" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="px-3 py-2 rounded-lg border border-border/60 bg-muted/30 flex items-start gap-2">
                    <Icon className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[11px] font-semibold text-foreground">{item.label}</div>
                      <div className="text-[10px] text-muted-foreground">{item.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Chat area */}
            <div className="flex flex-col flex-1 min-h-0 bg-card border border-border/60 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/60 bg-muted/20 flex items-center gap-2">
                <Bot className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">Бюрократический ИИ-помощник</span>
                <span className="text-xs text-muted-foreground ml-auto">На основе Приказов №76, №110, №130</span>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                      <Bot className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">ИИ-помощник по нормативным актам</p>
                      <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
                        Задайте вопрос по Приказам МЗ РК №76, №110 и МОН РК №130, или попросите составить документ.
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-2`}>
                      {msg.role === "ai" && (
                        <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot className="w-4 h-4 text-primary" />
                        </div>
                      )}
                      <div className={`max-w-[75%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col gap-1`}>
                        <div className={`px-3.5 py-2.5 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-muted/50 border border-border/60 text-foreground rounded-bl-sm"
                        }`}>
                          {msg.text}
                        </div>
                        {msg.role === "ai" && (
                          <div className="flex items-center gap-1 pl-1">
                            <span className="text-[10px] text-muted-foreground">
                              {msg.timestamp.toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            <CopyButton text={msg.text} />
                            <button
                              onClick={() => downloadText(msg.text, `ai-response-${Date.now()}.txt`)}
                              className="p-1 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                              title="Скачать"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {mutation.isPending && (
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-muted/50 border border-border/60 rounded-xl rounded-bl-sm px-4 py-3">
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="p-3 border-t border-border/60 bg-card">
                <div className="flex gap-2">
                  <Input
                    placeholder="Задайте вопрос или попросите составить документ..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && ask(input)}
                    className="text-sm"
                    disabled={mutation.isPending}
                  />
                  <Button
                    size="icon"
                    onClick={() => ask(input)}
                    disabled={!input.trim() || mutation.isPending}
                    className="shrink-0"
                  >
                    {mutation.isPending ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
                  Нажмите Enter для отправки · Ответы генерируются на основе нормативных документов РК
                </p>
              </div>
            </div>
          </div>
        ) : activeTab === "templates" ? (
          /* Templates tab */
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DOCUMENT_TEMPLATES.map((tmpl) => {
                const Icon = tmpl.icon;
                return (
                  <Card key={tmpl.title} className="hover:shadow-md transition-shadow cursor-pointer border-border/60">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <div className={`p-2 rounded-lg border ${tmpl.color}`}>
                          <Icon className={`w-4 h-4 ${tmpl.iconColor}`} />
                        </div>
                        {tmpl.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-muted-foreground">{tmpl.description}</p>
                      <div className="bg-muted/40 rounded-lg p-3 border border-border/60">
                        <p className="text-xs text-foreground/80 leading-relaxed font-mono">{tmpl.prompt}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="gap-1.5 flex-1"
                          onClick={() => useTemplate(tmpl.prompt)}
                        >
                          <Bot className="w-3.5 h-3.5" />
                          Сгенерировать через ИИ
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => {
                            navigator.clipboard.writeText(tmpl.prompt);
                            toast({ title: "Шаблон скопирован" });
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Custom document */}
            <Card className="border-border/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  Произвольный документ
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Опишите любой документ, который нужно составить. ИИ задаст уточняющие вопросы и сгенерирует готовый текст.
                </p>
                <Textarea
                  placeholder="Например: Составь приказ о проведении внеурочного мероприятия — хакатона для старшеклассников 7-11 класса 25 апреля 2026 года..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="resize-none text-sm"
                  rows={3}
                />
                <Button
                  size="sm"
                  className="gap-1.5"
                  disabled={!customPrompt.trim() || mutation.isPending}
                  onClick={() => useTemplate(customPrompt)}
                >
                  <Bot className="w-3.5 h-3.5" />
                  Сгенерировать документ
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : activeTab === "orders" ? (
          /* Order generator tab */
          <div className="flex gap-4 flex-1 min-h-0">
            {/* Left: input */}
            <div className="w-80 shrink-0 flex flex-col gap-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Поручение директора
              </div>
              <Textarea
                placeholder="Опишите суть приказа...&#10;&#10;Например:&#10;«Провести генеральную уборку 25 апреля»&#10;«Назначить дежурного учителя на неделю»&#10;«Организовать хакатон для 7-11 классов»"
                value={orderInput}
                onChange={(e) => setOrderInput(e.target.value)}
                className="resize-none text-sm flex-1 min-h-[200px]"
                rows={10}
              />
              <Button
                onClick={generateOrder}
                disabled={!orderInput.trim() || orderLoading}
                className="gap-2 w-full"
              >
                {orderLoading ? (
                  <><RefreshCw className="w-4 h-4 animate-spin" /> Генерирую...</>
                ) : (
                  <><Stamp className="w-4 h-4" /> Сгенерировать приказ</>
                )}
              </Button>
              <div className="text-[10px] text-muted-foreground leading-relaxed">
                ИИ составит официальный приказ на основе Приказов №76, №110, №130 РК. Проверьте текст перед подписанием.
              </div>
            </div>

            {/* Right: result */}
            <div className="flex-1 flex flex-col bg-card border border-border/60 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/60 bg-muted/20 flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">Готовый приказ</span>
                {orderResult && (
                  <div className="ml-auto flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 h-7 text-xs"
                      onClick={() => { navigator.clipboard.writeText(orderResult); toast({ title: "Скопировано" }); }}
                    >
                      <Copy className="w-3 h-3" /> Копировать
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 h-7 text-xs"
                      onClick={() => downloadText(orderResult, `prikaz-${Date.now()}.txt`)}
                    >
                      <Download className="w-3 h-3" /> .txt
                    </Button>
                    <Button
                      size="sm"
                      className="gap-1.5 h-7 text-xs"
                      onClick={printOrder}
                    >
                      <Printer className="w-3 h-3" /> Печать / PDF
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                {orderResult ? (
                  <pre className="font-serif text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                    {orderResult}
                  </pre>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
                    <Stamp className="w-12 h-12 opacity-20" />
                    <div>
                      <p className="text-sm font-medium">Приказ появится здесь</p>
                      <p className="text-xs mt-1 opacity-70">Введите поручение слева и нажмите «Сгенерировать»</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Layout>
  );
}
