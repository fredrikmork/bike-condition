import type { ComponentProps, ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { WearStatus } from "@/lib/wear/calculator";

interface StatTileProps extends Omit<ComponentProps<"button">, "value"> {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: WearStatus | "neutral";
  /** Mirror hover onto the bike illustration */
  onHover?: (hovering: boolean) => void;
}

const TONE: Record<NonNullable<StatTileProps["tone"]>, string> = {
  neutral: "text-foreground",
  healthy: "text-status-healthy",
  warning: "text-status-warning",
  critical: "text-status-critical",
};

/**
 * A compact figure under the bike. Clickable tiles (next-up part, battery)
 * render as a button so they are reachable from the keyboard; the rest are
 * plain cards. Spreads its props so it can sit inside a Tooltip trigger.
 */
export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
  onHover,
  onClick,
  disabled,
  className,
  ...rest
}: StatTileProps) {
  const interactive = !!onClick && !disabled;
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        <Icon className={cn("size-3.5", tone !== "neutral" && TONE[tone])} />
        <span className="truncate">{label}</span>
      </span>
      <span
        className={cn(
          "mt-1.5 block truncate text-lg font-semibold tracking-tight tabular-nums",
          tone === "warning" || tone === "critical" ? TONE[tone] : "text-foreground"
        )}
      >
        {value}
      </span>
      {hint && (
        <span className="mt-0.5 block truncate text-xs text-muted-foreground tabular-nums">
          {hint}
        </span>
      )}
    </>
  );

  const classes = cn(
    "block w-full min-w-0 rounded-xl border bg-card p-3.5 text-left shadow-xs transition-colors",
    interactive && "cursor-pointer hover:border-foreground/20 hover:bg-accent/40",
    className
  );

  const hover = {
    onPointerEnter: onHover ? () => onHover(true) : undefined,
    onPointerLeave: onHover ? () => onHover(false) : undefined,
  };

  if (!interactive) {
    const { type: _type, ...divProps } = rest;
    return (
      <div
        className={cn(classes, "cursor-default")}
        {...hover}
        {...(divProps as ComponentProps<"div">)}
      >
        {body}
      </div>
    );
  }

  return (
    <button type="button" className={classes} onClick={onClick} {...hover} {...rest}>
      {body}
    </button>
  );
}
