import { cn } from "@/lib/cn";

export function SectionHeading({
  title,
  subtitle,
  right,
  className,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink-950">{title}</h2>
        {subtitle && <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
