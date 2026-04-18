import * as React from "react";
import { useGetBotMessages, getGetBotMessagesQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout/layout";
import { MessageCard } from "@/components/messages/message-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

const PAGE_SIZE = 20;

export default function MessagesPage() {
  const [page, setPage] = React.useState(0);
  const [filter, setFilter] = React.useState<string>("all");

  // Reset page when filter changes
  React.useEffect(() => {
    setPage(0);
  }, [filter]);

  const messageType = filter === "all" ? undefined : filter;
  const offset = page * PAGE_SIZE;

  const { data, isLoading, isFetching } = useGetBotMessages(
    { limit: PAGE_SIZE, offset, messageType },
    {
      query: {
        queryKey: getGetBotMessagesQueryKey({ limit: PAGE_SIZE, offset, messageType }),
        keepPreviousData: true,
        refetchInterval: 10000,
      }
    }
  );

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;
  const hasNextPage = page < totalPages - 1;
  const hasPrevPage = page > 0;

  return (
    <Layout>
      <div className="flex flex-col gap-6 h-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Полная история входящих рапортов</span>
          </div>

          <Tabs value={filter} onValueChange={setFilter} className="w-full sm:w-auto">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="all">Все</TabsTrigger>
              <TabsTrigger value="nutrition" className="data-[state=active]:text-emerald-700">Питание</TabsTrigger>
              <TabsTrigger value="incident" className="data-[state=active]:text-rose-700">ЧП</TabsTrigger>
              <TabsTrigger value="general">Общие</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex flex-col gap-4 flex-1">
          {isLoading && !data ? (
            Array(5).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-[140px] w-full rounded-xl" />
            ))
          ) : data?.messages.length ? (
            <>
              {data.messages.map((message) => (
                <MessageCard key={message.id} message={message} />
              ))}
              
              <div className="flex items-center justify-between pt-4 border-t border-border mt-4">
                <div className="text-sm text-muted-foreground">
                  Показано {offset + 1} - {Math.min(offset + PAGE_SIZE, data.total)} из {data.total}
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    disabled={!hasPrevPage}
                    onClick={() => setPage(p => p - 1)}
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Назад
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    disabled={!hasNextPage}
                    onClick={() => setPage(p => p + 1)}
                  >
                    Вперед
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-20 bg-muted/20 rounded-xl border border-border border-dashed flex flex-col items-center justify-center gap-2">
              <div className="text-muted-foreground text-sm font-medium">Сообщений не найдено</div>
              <div className="text-muted-foreground/60 text-xs">Попробуйте изменить фильтры</div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
