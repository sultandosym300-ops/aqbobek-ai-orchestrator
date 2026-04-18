import * as React from "react";
import { cn } from "@/lib/utils";

interface MessageBadgeProps {
  type: string;
  className?: string;
}

export function MessageBadge({ type, className }: MessageBadgeProps) {
  let label = "Общее";
  let variantClass = "bg-slate-100 text-slate-700 border-slate-200";

  switch (type) {
    case "nutrition":
      label = "Питание";
      variantClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
      break;
    case "incident":
      label = "Происшествие";
      variantClass = "bg-rose-50 text-rose-700 border-rose-200";
      break;
    case "maintenance":
      label = "Ремонт";
      variantClass = "bg-amber-50 text-amber-700 border-amber-200";
      break;
    case "general":
      label = "Общее";
      variantClass = "bg-slate-100 text-slate-700 border-slate-200";
      break;
  }

  return (
    <span 
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border shadow-2xs",
        variantClass,
        className
      )}
      data-testid={`badge-${type}`}
    >
      {label}
    </span>
  );
}
