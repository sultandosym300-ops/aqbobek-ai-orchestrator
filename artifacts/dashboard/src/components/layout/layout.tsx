import * as React from "react";
import { useLocation } from "wouter";
import { Sidebar } from "./sidebar";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { BookOpen } from "lucide-react";

interface LayoutProps {
  children: React.ReactNode;
}

const PAGE_TITLES: Record<string, { title: string; sub: string }> = {
  "/": { title: "Сводка", sub: "Оперативный мониторинг" },
  "/messages": { title: "Журнал сообщений", sub: "Входящие от учителей" },
  "/teachers": { title: "Учителя", sub: "Зарегистрированные пользователи" },
  "/tasks": { title: "Задачи", sub: "Голосовые поручения и замены" },
  "/schedule": { title: "Расписание классов", sub: "Еженедельная сетка уроков" },
  "/staff-schedule": { title: "График сотрудников", sub: "Личное расписание каждого работника" },
  "/workload": { title: "Нагрузка учителей", sub: "Апталық жүктеме" },
  "/rag": { title: "Приказы и документы", sub: "Бюрократический ИИ-помощник · №76, №110, №130" },
  "/erp-schedule": { title: "ERP-расписание", sub: "Полный рабочий день · Уроки · Дежурства · Ремонты · Собрания" },
  "/canteen": { title: "Аудит столовой", sub: "NLP-сбор порций · Закрытие в 09:00 · JSON для системы" },
};

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const today = format(new Date(), "EEEE, d MMMM yyyy", { locale: ru });
  const page = PAGE_TITLES[location] ?? { title: "Цифровой Завуч", sub: "" };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <Sidebar />

      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Top header bar */}
        <header className="h-14 shrink-0 border-b border-border bg-card flex items-center px-6 gap-4 z-10">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>ЦЗ</span>
              <span className="text-border mx-1">/</span>
            </div>
            <h1 className="text-sm font-semibold text-foreground truncate">{page.title}</h1>
            {page.sub && (
              <span className="text-xs text-muted-foreground hidden sm:block truncate">— {page.sub}</span>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/60 border border-border/60">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-xs text-muted-foreground font-medium capitalize">{today}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-6 py-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
