import * as React from "react";
import { useGetBotTeachers, getGetBotTeachersQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout/layout";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Users } from "lucide-react";

export default function TeachersPage() {
  const { data, isLoading } = useGetBotTeachers({
    query: {
      queryKey: getGetBotTeachersQueryKey(),
      refetchInterval: 30000,
    }
  });

  const teachers = data?.teachers ?? [];

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  return (
    <Layout>
      <div className="flex flex-col gap-5">
        <div className="text-xs text-muted-foreground">
          Зарегистрированные в боте — {data?.total ?? 0} чел.
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3">
            {Array(5).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-[80px] w-full rounded-xl" />
            ))}
          </div>
        ) : teachers.length === 0 ? (
          <div className="text-center py-16 bg-muted/30 rounded-xl border border-border border-dashed">
            <GraduationCap className="mx-auto w-10 h-10 text-muted-foreground mb-3" />
            <div className="text-muted-foreground text-sm">Учителя ещё не зарегистрировались в боте</div>
            <div className="text-xs text-muted-foreground mt-1">Попросите учителей написать боту их фамилию</div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {teachers.map((teacher) => (
              <Card key={teacher.id} className="p-4 flex items-center justify-between gap-4 border-border/60 hover:shadow-sm transition-shadow">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-md bg-blue-50 text-blue-600 shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-foreground truncate">{teacher.teacherName}</div>
                    {teacher.telegramUsername && (
                      <div className="text-xs text-muted-foreground">@{teacher.telegramUsername}</div>
                    )}
                    <div className="text-xs text-muted-foreground">Зарегистрирован {formatDate(teacher.createdAt)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {teacher.activeClass ? (
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="secondary" className="text-xs font-semibold">
                        {teacher.activeClass}
                      </Badge>
                      {teacher.classSize != null && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="w-3 h-3" />
                          {teacher.classSize} уч.
                        </div>
                      )}
                    </div>
                  ) : (
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      Класс не выбран
                    </Badge>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
