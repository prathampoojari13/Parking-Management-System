import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "green" | "red" | "orange" | "blue" | "purple" | "gray";

const TONE_CLASSES: Record<BadgeTone, string> = {
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  red: "bg-rose-50 text-rose-700 border-rose-200",
  orange: "bg-amber-50 text-amber-700 border-amber-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  purple: "bg-violet-50 text-violet-700 border-violet-200",
  gray: "bg-slate-100 text-slate-600 border-slate-200",
};

export function Badge({
  children,
  tone = "gray",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "AVAILABLE":
    case "PAID":
    case "COMPLETED":
      return "green";
    case "ACTIVE":
      return "purple";
    case "OCCUPIED":
    case "FAILED":
    case "CANCELLED":
      return "red";
    case "PENDING":
      return "orange";
    case "MAINTENANCE":
    case "REFUNDED":
    default:
      return "gray";
  }
}
