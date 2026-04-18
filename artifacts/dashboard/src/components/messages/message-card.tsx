import * as React from "react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { BotMessage } from "@workspace/api-client-react";
import { MessageBadge } from "./message-badge";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, Bot, GraduationCap, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface MessageCardProps {
  message: BotMessage;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`(.*?)`/g, "$1")
    .replace(/#+\s/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

export function MessageCard({ message }: MessageCardProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const isTeacher = !!message.teacherName;
  const displayName =
    message.teacherName ||
    [message.firstName, message.lastName].filter(Boolean).join(" ") ||
    (message.telegramUsername ? `@${message.telegramUsername}` : "Неизвестный");
  const dateStr = format(new Date(message.createdAt), "d MMMM, HH:mm", { locale: ru });
  const cleanResponse = message.aiResponse ? stripMarkdown(message.aiResponse) : null;

  return (
    <Card className="p-4 transition-all hover:shadow-md border-border/60">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${isTeacher ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-primary/10 text-primary border-primary/20"}`}>
            {isTeacher ? <GraduationCap className="w-4 h-4" /> : <User className="w-4 h-4" />}
          </div>
          <div>
            <div className="font-medium text-sm text-foreground flex items-center gap-2 flex-wrap">
              {displayName}
              {message.telegramUsername && (
                <span className="text-muted-foreground text-xs font-normal">
                  @{message.telegramUsername}
                </span>
              )}
              {message.activeClass && (
                <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4 font-semibold">
                  {message.activeClass}
                </Badge>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              ID: {message.telegramUserId}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <MessageBadge type={message.messageType} />
          <span className="text-xs text-muted-foreground font-mono">
            {dateStr}
          </span>
        </div>
      </div>

      <div className="bg-muted/50 rounded-md p-3 text-sm text-foreground/90 leading-relaxed border border-border/50">
        {message.messageText}
      </div>

      {cleanResponse && (
        <Collapsible
          open={isOpen}
          onOpenChange={setIsOpen}
          className="mt-3"
        >
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-2 text-xs w-full justify-start text-primary/80 hover:text-primary hover:bg-primary/5 px-2"
            >
              <Bot className="w-3.5 h-3.5" />
              Ответ системы
              {isOpen ? <ChevronUp className="w-3.5 h-3.5 ml-auto" /> : <ChevronDown className="w-3.5 h-3.5 ml-auto" />}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            <div className="bg-primary/5 rounded-md p-3 text-sm text-primary/90 leading-relaxed border border-primary/10 pl-3 ml-2 border-l-2 border-l-primary/30 whitespace-pre-wrap">
              {cleanResponse}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </Card>
  );
}
