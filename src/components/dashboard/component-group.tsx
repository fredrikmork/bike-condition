"use client";

import { Pencil, RotateCw, Sun } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { updateComponentAction } from "@/app/actions/components";
import { DrivetrainIcon, FrameIcon, SpokedWheelIcon } from "@/components/icons/component-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { partKeysForType } from "@/lib/bikes/visual";
import type { ComponentGroupDef } from "@/lib/components/groups";
import { TRAINER_PAUSE_TYPES } from "@/lib/components/groups";
import type { AnyIcon } from "@/lib/components/icons";
import { useBikeStore } from "@/lib/stores/bike-store";
import type { Component } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { calculateComponentWear } from "@/lib/wear/calculator";
import { BatchReplaceDialog } from "./batch-replace-dialog";
import { ComponentCard } from "./component-card";
import { EditComponentDialog, type UpdateComponentData } from "./edit-component-dialog";
import { StatusIndicator } from "./status-indicator";

interface ComponentGroupProps {
  group: ComponentGroupDef;
  /** The part the group hangs off — a wheel or the drivetrain. Null for frame. */
  container?: Component | null;
  components: Component[];
  typesWithHistory?: Set<string>;
  lastSync?: string | null;
  hasVirtualRides?: boolean;
  /** Fallback description when the group has no container of its own */
  subtitle?: string | null;
  /** The bike's silhouette icon — shown on the Frame group (the frame IS the bike) */
  bikeIcon?: AnyIcon | null;
  readOnly?: boolean;
}

export function ComponentGroup({
  group,
  container = null,
  components,
  typesWithHistory = new Set(),
  lastSync,
  hasVirtualRides = false,
  subtitle = null,
  bikeIcon = null,
  readOnly = false,
}: ComponentGroupProps) {
  const [batchOpen, setBatchOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const { setHoveredParts } = useBikeStore();
  const [, startTransition] = useTransition();

  const [optimisticContainer, applyContainerUpdate] = useOptimistic(
    container,
    (state: Component | null, update: Partial<Component>) =>
      state ? { ...state, ...update } : state
  );

  if (components.length === 0) return null;

  // Compute worst status across all group components
  const wears = components.map((c) => calculateComponentWear(c));
  const worstStatus = wears.reduce<"healthy" | "warning" | "critical">((worst, w) => {
    if (w.status === "critical") return "critical";
    if (w.status === "warning" && worst !== "critical") return "warning";
    return worst;
  }, "healthy");
  const worstIsOverdue = wears.some((w) => w.isOverdue);

  // Part-shaped icons (Trello #14): a spoked wheel for the wheel groups, a
  // chainring-and-cog for the drivetrain, the bike's own silhouette for Frame.
  const Icon =
    group.id === "drivetrain"
      ? DrivetrainIcon
      : group.id === "frame"
        ? (bikeIcon ?? FrameIcon)
        : SpokedWheelIcon;

  // Only badge the whole group when every part in it skips indoor km. The Frame
  // group mixes pads and cables (which do) with custom parts (which
  // don't), so there it falls to the individual cards.
  const allOutdoorOnly = components.every((c) => TRAINER_PAUSE_TYPES.has(c.type));

  function shortName(name: string) {
    if (group.id === "front_wheel") {
      return name.replace(/^front\s+/i, "").replace(/\s*\(front\)/i, "");
    }
    if (group.id === "rear_wheel") {
      return name.replace(/^rear\s+/i, "").replace(/\s*\(rear\)/i, "");
    }
    return name;
  }

  // What the user typed in themselves wins the description line — the whole
  // point of recording a groupset's brand and model is to recognise it here.
  // Notes trail the two, so the identity reads first and the remark second.
  const containerLabel = optimisticContainer
    ? [
        [optimisticContainer.brand, optimisticContainer.model].filter(Boolean).join(" ").trim(),
        optimisticContainer.notes?.trim(),
      ]
        .filter(Boolean)
        .join(" · ") || null
    : null;
  const description = containerLabel ?? subtitle;
  const canEditContainer = !readOnly && !!optimisticContainer;

  function handleSaveContainer(data: UpdateComponentData) {
    setEditOpen(false);
    if (!container) return;
    startTransition(async () => {
      applyContainerUpdate({
        brand: data.brand,
        model: data.model,
        notes: data.notes,
      });
      try {
        const result = await updateComponentAction(container.id, data);
        if (result.success) {
          toast.success(`${group.label} updated`);
        } else {
          toast.error(`Failed to update ${group.label.toLowerCase()}`, {
            description: result.error,
          });
        }
      } catch {
        toast.error(`Failed to update ${group.label.toLowerCase()}`, {
          description: "An unexpected error occurred",
        });
      }
    });
  }

  const attention = wears.filter((w) => w.status !== "healthy").length;

  return (
    <>
      <Card className="overflow-hidden">
        {/* Section header — hovering it lights up the whole assembly on the bike */}
        <div
          className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3"
          onPointerEnter={() =>
            setHoveredParts(
              group.containerType
                ? partKeysForType(group.containerType)
                : components.flatMap((c) => partKeysForType(c.type))
            )
          }
          onPointerLeave={() => setHoveredParts([])}
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-foreground shadow-xs ring-1 ring-border">
            <Icon className="size-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold tracking-tight">{group.label}</h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                {components.length} part{components.length !== 1 ? "s" : ""}
              </span>
              <StatusIndicator status={worstStatus} isOverdue={worstIsOverdue} />
              {hasVirtualRides && allOutdoorOnly && (
                <Badge
                  variant="outline"
                  className="h-5 gap-1 text-[10px] font-normal text-muted-foreground"
                >
                  <Sun className="size-3" />
                  Outdoor only
                </Badge>
              )}
            </div>
            <p
              className={cn(
                "mt-0.5 truncate text-xs",
                description ? "text-muted-foreground" : "text-muted-foreground/50"
              )}
            >
              {description ??
                (attention > 0
                  ? `${attention} part${attention !== 1 ? "s" : ""} need${attention === 1 ? "s" : ""} attention`
                  : canEditContainer
                    ? "Add brand and model"
                    : "All parts in good shape")}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {group.canBatchReplace && !readOnly && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground"
                    aria-label={`Replace whole ${group.label.toLowerCase()}`}
                    onClick={() => setBatchOpen(true)}
                  >
                    <RotateCw className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Replace whole wheel</TooltipContent>
              </Tooltip>
            )}
            {canEditContainer && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground"
                    aria-label={`Edit ${group.label}`}
                    onClick={() => setEditOpen(true)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  Record this {group.label.toLowerCase()} — brand, model, notes
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        <CardContent className="space-y-0.5 p-1.5">
          {components.map((component) => (
            <ComponentCard
              key={component.id}
              component={component}
              hasHistory={typesWithHistory.has(component.type)}
              lastSync={lastSync}
              displayName={shortName(component.name)}
              outdoorOnly={
                hasVirtualRides && !allOutdoorOnly && TRAINER_PAUSE_TYPES.has(component.type)
              }
              readOnly={readOnly}
            />
          ))}
        </CardContent>
      </Card>

      {group.canBatchReplace && !readOnly && (
        <BatchReplaceDialog
          group={group}
          components={components}
          open={batchOpen}
          onOpenChange={setBatchOpen}
        />
      )}

      {container && !readOnly && (
        <EditComponentDialog
          component={container}
          open={editOpen}
          onOpenChange={setEditOpen}
          onSave={handleSaveContainer}
        />
      )}
    </>
  );
}
