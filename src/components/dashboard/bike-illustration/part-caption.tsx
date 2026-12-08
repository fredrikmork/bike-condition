"use client";

import { MousePointerClick } from "lucide-react";
import { isTypeHovered } from "@/lib/bikes/visual";
import { isContainerType } from "@/lib/components/containers";
import { getComponentIcon } from "@/lib/components/icons";
import { useBikeStore } from "@/lib/stores/bike-store";
import type { Component } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { calculateComponentWear, formatDistance, type WearStatus } from "@/lib/wear/calculator";

const STATUS_TEXT: Record<WearStatus, string> = {
  healthy: "text-status-healthy",
  warning: "text-status-warning",
  critical: "text-status-critical",
};

const LEGEND: { status: WearStatus; label: string }[] = [
  { status: "healthy", label: "Good" },
  { status: "warning", label: "Due soon" },
  { status: "critical", label: "Overdue" },
];

/**
 * The strip under the bike: a legend while nothing is hovered, the hovered
 * part's wear at a glance otherwise. Fixed height so the layout never jumps.
 */
export function PartCaption({ components }: { components: Component[] }) {
  const { hoveredParts } = useBikeStore();
  const matches = components.filter(
    (c) => !isContainerType(c.type) && isTypeHovered(c.type, hoveredParts)
  );

  if (matches.length === 0) {
    return (
      <div className="flex h-14 items-center justify-between gap-3 px-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <MousePointerClick className="size-3.5" />
          <span className="hidden sm:inline">Hover a part to inspect it · click to jump to it</span>
          <span className="sm:hidden">Tap a part to jump to it</span>
        </span>
        <span className="flex items-center gap-3">
          {LEGEND.map((l) => (
            <span key={l.status} className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2 rounded-full",
                  l.status === "healthy" && "bg-status-healthy",
                  l.status === "warning" && "bg-status-warning",
                  l.status === "critical" && "bg-status-critical"
                )}
              />
              {l.label}
            </span>
          ))}
        </span>
      </div>
    );
  }

  if (matches.length > 1) {
    const wears = matches.map((c) => calculateComponentWear(c));
    const attention = wears.filter((w) => w.status !== "healthy").length;
    return (
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {matches.map((c) => c.nickname ?? c.name).join(" · ")}
          </p>
          <p className="text-xs text-muted-foreground">{matches.length} parts</p>
        </div>
        <span
          className={cn(
            "shrink-0 text-xs font-medium",
            attention > 0 ? "text-status-warning" : "text-status-healthy"
          )}
        >
          {attention > 0 ? `${attention} need attention` : "All good"}
        </span>
      </div>
    );
  }

  const c = matches[0];
  const wear = calculateComponentWear(c);
  const Icon = getComponentIcon(c.type, c.icon);
  const identity = [c.brand, c.model].filter(Boolean).join(" ");

  return (
    <div className="flex h-14 items-center gap-3 px-4">
      <Icon className={cn("size-5 shrink-0", STATUS_TEXT[wear.status])} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{c.nickname ?? c.name}</p>
        <p className="truncate text-xs text-muted-foreground tabular-nums">
          {identity ? `${identity} · ` : ""}
          {formatDistance(c.current_distance ?? 0)} of {formatDistance(c.recommended_distance)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "text-lg font-semibold leading-none tabular-nums",
            STATUS_TEXT[wear.status]
          )}
        >
          {Math.round(wear.percentage)}%
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
          {wear.isOverdue ? "Replace now" : `${formatDistance(wear.remainingDistance)} left`}
        </p>
      </div>
    </div>
  );
}
