import * as React from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen, LayoutDashboard, MessageSquareText, GraduationCap,
  ClipboardList, CalendarDays, BarChart3, User, FileText, Zap, UtensilsCrossed,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetBotStats } from "@workspace/api-client-react";

export function Sidebar() {
  const [location] = useLocation();

  const { data: stats } = useGetBotStats({
    query: { refetchInterval: 30000 },
  });

  const hasActiveIncidents = (stats?.incidentReports ?? 0) > 0;

  const navItems = [
    {
      title: "Сводка",
      href: "/",
      icon: LayoutDashboard,
    },
    {
      title: "Журнал сообщений",
      href: "/messages",
      icon: MessageSquareText,
    },
    {
      title: "Учителя",
      href: "/teachers",
      icon: GraduationCap,
    },
    {
      title: "Задачи",
      href: "/tasks",
      icon: ClipboardList,
    },
    {
      title: "Расписание классов",
      href: "/schedule",
      icon: CalendarDays,
    },
    {
      title: "График сотрудников",
      href: "/staff-schedule",
      icon: User,
    },
    {
      title: "Нагрузка учителей",
      href: "/workload",
      icon: BarChart3,
    },
    {
      title: "ERP-расписание",
      href: "/erp-schedule",
      icon: Zap,
    },
    {
      title: "Приказы и документы",
      href: "/rag",
      icon: FileText,
    },
    {
      title: "Аудит столовой",
      href: "/canteen",
      icon: UtensilsCrossed,
    },
  ];

  return (
    <div className="flex flex-col h-full bg-sidebar border-r border-sidebar-border w-64 shrink-0 overflow-y-auto">
      <div className="p-6">
        <div className="flex items-center gap-3 text-sidebar-foreground">
          <div className="bg-sidebar-primary text-sidebar-primary-foreground p-1.5 rounded-md">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-semibold text-sm tracking-tight leading-none">Цифровой Завуч</h1>
            <p className="text-xs text-sidebar-foreground/60 mt-1">Панель управления</p>
          </div>
        </div>
      </div>

      <div className="px-4 py-2 flex-1">
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            const isMessages = item.href === "/messages";

            return (
              <Link key={item.href} href={item.href} className="outline-none">
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer outline-none hover-elevate",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-sm border border-sidebar-accent-border"
                      : "text-sidebar-foreground/80 hover:text-sidebar-foreground border border-transparent"
                  )}
                  data-testid={`nav-link-${item.title}`}
                >
                  <item.icon className={cn("w-4 h-4 shrink-0", isActive ? "text-sidebar-primary" : "text-sidebar-foreground/60")} />
                  <span className="flex-1 truncate">{item.title}</span>
                  {isMessages && hasActiveIncidents && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-600 border border-red-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                      Live
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 mt-auto border-t border-sidebar-border/50">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-sidebar-accent border border-sidebar-accent-border flex items-center justify-center text-xs font-medium text-sidebar-foreground shrink-0">
            АД
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-medium text-sidebar-foreground truncate">Администратор</p>
            <p className="text-xs text-sidebar-foreground/60 truncate">admin@school.ru</p>
          </div>
        </div>
      </div>
    </div>
  );
}
