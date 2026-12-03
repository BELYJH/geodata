import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "ink",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  accent?: "ink" | "teal" | "amber" | "gold";
  className?: string;
}) {
  const accentClass = {
    ink: "text-ink-500 bg-paper border-line",
    teal: "text-teal-700 bg-teal-50 border-teal-100",
    amber: "text-amber-700 bg-amber-50 border-amber-100",
    gold: "text-[#8a6415] bg-[#fbf3df] border-[#f0e1bb]",
  }[accent];

  return (
    <div className={cn("surface p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg border", accentClass)}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <p className="numeric mt-3 text-[25px] font-semibold leading-none tracking-[-0.03em] text-ink-950">
        {value}
      </p>
      {hint && <p className="mt-2 text-[11px] leading-snug text-ink-500">{hint}</p>}
    </div>
  );
}
