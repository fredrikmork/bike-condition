"use client";

import { format } from "date-fns";
import {
  ArrowLeftRight,
  BellOff,
  History,
  MoreHorizontal,
  PackageOpen,
  Pencil,
  RefreshCw,
  RotateCw,
  StickyNote,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  deleteComponentAction,
  mountComponentAction,
  muteComponentAction,
  unmountComponentAction,
  updateComponentAction,
} from "@/app/actions/components";
import { replaceComponentAction } from "@/app/actions/replace";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isTypeHovered, partKeysForType } from "@/lib/bikes/visual";
import { getComponentIcon } from "@/lib/components/icons";
import { useBikeStore } from "@/lib/stores/bike-store";
import type { Component, LubeType } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { calculateComponentWear, formatDistance, LUBE_LABELS } from "@/lib/wear/calculator";
import { ComponentHistorySheet } from "./component-history-sheet";
import { EditComponentDialog, type UpdateComponentData } from "./edit-component-dialog";
import { ReplaceDialog } from "./replace-dialog";

interface ComponentCardProps {
  component: Component;
  hasHistory?: boolean;
  lastSync?: string | null;
  /** Override the name shown on the card face (dialogs still use component.name) */
  displayName?: string;
  /** True when this component excludes virtual ride km (wheels, brake cables on a trainer bike) */
  outdoorOnly?: boolean;
  /** Retired bike — values only, no edit/replace/mute/delete actions */
  readOnly?: boolean;
}

export function ComponentCard({
  component,
  hasHistory = false,
  lastSync,
  displayName,
  outdoorOnly = false,
  readOnly = false,
}: ComponentCardProps) {
  const { focusedComponentId, setFocusedComponentId, bikes, hoveredParts, setHoveredParts } =
    useBikeStore();
  const focused = focusedComponentId === component.id;
  const hovered = isTypeHovered(component.type, hoveredParts);
  const otherBikes = bikes.filter((b) => b.id !== component.bike_id);
  const cardRef = useRef<HTMLDivElement>(null);

  const [, startTransition] = useTransition();
  const [optimisticHidden, setOptimisticHidden] = useOptimistic(false, (_, v: boolean) => v);
  const [optimisticComponent, applyOptimisticUpdate] = useOptimistic(
    component,
    (state: Component, update: Partial<Component>) => ({ ...state, ...update })
  );

  const [replaceOpen, setReplaceOpen] = useState(false);

  useEffect(() => {
    if (!focused) return;
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = setTimeout(() => setFocusedComponentId(null), 3000);
    return () => clearTimeout(timer);
  }, [focused, setFocusedComponentId]);

  const [editOpen, setEditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  function handleMute() {
    startTransition(async () => {
      setOptimisticHidden(true);
      try {
        const result = await muteComponentAction(component.id, true);
        if (!result.success) {
          toast.error("Failed to mute component", { description: result.error });
        } else {
          toast.success(`${component.name} muted`);
        }
      } catch {
        toast.error("Failed to mute component");
      }
    });
  }

  function handleMount(bikeId: string, bikeName: string) {
    startTransition(async () => {
      setOptimisticHidden(true);
      try {
        const result = await mountComponentAction(component.id, bikeId);
        if (result.success) {
          toast.success(`${component.name} moved to ${bikeName}`, {
            description: result.displacedName
              ? `${result.displacedName} went to the parts bank`
              : undefined,
          });
        } else {
          toast.error("Failed to move component", { description: result.error });
        }
      } catch {
        toast.error("Failed to move component");
      }
    });
  }

  function handleUnmount() {
    startTransition(async () => {
      setOptimisticHidden(true);
      try {
        const result = await unmountComponentAction(component.id);
        if (result.success) {
          toast.success(`${component.name} moved to the parts bank`);
        } else {
          toast.error("Failed to remove component", { description: result.error });
        }
      } catch {
        toast.error("Failed to remove component");
      }
    });
  }

  function handleDelete() {
    setDeleteDialogOpen(false);
    startTransition(async () => {
      setOptimisticHidden(true);
      try {
        const result = await deleteComponentAction(component.id);
        if (result.success) {
          toast.success(`${component.name} removed`);
        } else {
          toast.error("Failed to delete component", { description: result.error });
        }
      } catch {
        toast.error("Failed to delete component", {
          description: "An unexpected error occurred",
        });
      }
    });
  }

  function handleSaveEdit(data: UpdateComponentData) {
    setEditOpen(false);
    startTransition(async () => {
      applyOptimisticUpdate({
        name: data.name,
        nickname: data.nickname,
        brand: data.brand,
        model: data.model,
        spec: data.spec,
        lube_type: data.lube_type,
        recommended_distance: data.recommended_distance,
        notes: data.notes,
      });
      try {
        const result = await updateComponentAction(component.id, data);
        if (result.success) {
          toast.success(`${data.name} updated`);
        } else {
          toast.error("Failed to update component", { description: result.error });
        }
      } catch {
        toast.error("Failed to update component", { description: "An unexpected error occurred" });
      }
    });
  }

  function handleReplace(date: Date) {
    setReplaceOpen(false);
    startTransition(async () => {
      applyOptimisticUpdate({
        current_distance: 0,
        installed_at: date.toISOString(),
      });
      try {
        const result = await replaceComponentAction(component.id, date.toISOString());
        if (result.success) {
          toast.success(`${component.name} replaced`, {
            description: `Replacement date: ${format(date, "PPP")}`,
          });
        } else {
          toast.error("Failed to replace component", { description: result.error });
        }
      } catch {
        toast.error("Failed to replace component", { description: "An unexpected error occurred" });
      }
    });
  }

  if (optimisticHidden) return null;

  const wear = calculateComponentWear(optimisticComponent);
  const cappedPercentage = Math.min(wear.percentage, 100);
  const isCustom = component.type === "custom";
  const TypeIcon = getComponentIcon(component.type, component.icon);

  const installed = new Date(optimisticComponent.installed_at).getTime();
  const created = new Date(component.created_at).getTime();
  const wasReplaced = Math.abs(installed - created) >= 60_000;
  const installedLabel = wasReplaced ? "Replaced" : "Tracking since";
  const installedDate = format(new Date(optimisticComponent.installed_at), "d MMM yyyy");

  // True when the component was installed after the last sync — distances are stale
  const needsSync =
    lastSync && !readOnly ? new Date(optimisticComponent.installed_at) > new Date(lastSync) : false;

  const identity = [optimisticComponent.brand, optimisticComponent.model].filter(Boolean).join(" ");
  const lube = optimisticComponent.lube_type
    ? LUBE_LABELS[optimisticComponent.lube_type as LubeType]
    : null;
  const isUnedited =
    !readOnly && !identity && !optimisticComponent.spec && !lube && !optimisticComponent.notes;

  const highlighted = focused || hovered;

  return (
    <>
      <div
        ref={cardRef}
        data-status={wear.status}
        onPointerEnter={() => setHoveredParts(partKeysForType(component.type))}
        onPointerLeave={() => setHoveredParts([])}
        className={cn(
          "group/row relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200",
          highlighted ? "bg-accent" : "hover:bg-accent/60",
          focused && "ring-2 ring-ring/60"
        )}
      >
        {/* Part icon, tinted by wear */}
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl border transition-colors",
            wear.status === "critical"
              ? "border-status-critical/30 bg-status-critical/10 text-status-critical"
              : wear.status === "warning"
                ? "border-status-warning/30 bg-status-warning/10 text-status-warning"
                : highlighted
                  ? "border-status-healthy/30 bg-status-healthy/10 text-status-healthy"
                  : "border-border bg-muted/60 text-foreground/80"
          )}
        >
          <TypeIcon className="size-6" />
        </div>

        {/* Name, identity, wear bar */}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h4 className="truncate text-sm font-medium leading-5">
              {/* A nickname wins over the group's shortened label — it is the
                  whole point of naming a part you rotate between bikes. */}
              {optimisticComponent.nickname ?? displayName ?? optimisticComponent.name}
            </h4>
            {isCustom && (
              <Badge variant="secondary" className="h-4 shrink-0 px-1.5 text-[10px]">
                Custom
              </Badge>
            )}
            {outdoorOnly && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex shrink-0 text-muted-foreground">
                    <Sun className="size-3.5" aria-label="Outdoor km only" />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">
                  Virtual rides are not counted for this part
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {identity && <span className="truncate">{identity}</span>}
            {optimisticComponent.spec && (
              <Badge variant="outline" className="h-4 shrink-0 px-1.5 text-[10px] font-normal">
                {optimisticComponent.spec}
              </Badge>
            )}
            {lube && (
              <Badge variant="secondary" className="h-4 shrink-0 px-1.5 text-[10px] font-normal">
                {lube}
              </Badge>
            )}
            {optimisticComponent.notes && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <StickyNote className="size-3 shrink-0" />
                    <span className="truncate">{optimisticComponent.notes}</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-72 whitespace-pre-wrap">
                  {optimisticComponent.notes}
                </TooltipContent>
              </Tooltip>
            )}
            {isUnedited && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="flex items-center gap-1 text-muted-foreground/60 transition-colors hover:text-foreground"
                aria-label="Add component details"
              >
                <Pencil className="size-3" />
                Add details
              </button>
            )}
            {!identity &&
              !optimisticComponent.spec &&
              !lube &&
              !optimisticComponent.notes &&
              !isUnedited && (
                <span className="truncate">
                  {installedLabel} {installedDate}
                </span>
              )}
          </div>

          <Progress
            value={cappedPercentage}
            className="mt-2 h-1.5 bg-muted"
            indicatorClassName={cn(
              "transition-all",
              wear.status === "critical"
                ? "bg-status-critical"
                : wear.status === "warning"
                  ? "bg-status-warning"
                  : "bg-status-healthy"
            )}
          />
        </div>

        {/* Numbers */}
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="w-[5.5rem] shrink-0 cursor-default text-right">
              <div
                className={cn(
                  "text-sm font-semibold tabular-nums leading-5",
                  wear.status === "critical" && "text-status-critical",
                  wear.status === "warning" && "text-status-warning"
                )}
              >
                {Math.round(wear.percentage)}%
              </div>
              <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                {needsSync ? (
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw aria-hidden="true" className="size-3" />
                    Sync
                  </span>
                ) : wear.isOverdue ? (
                  "Replace now"
                ) : (
                  `${formatDistance(wear.remainingDistance)} left`
                )}
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p className="tabular-nums">
              {formatDistance(optimisticComponent.current_distance ?? 0)} of{" "}
              {formatDistance(optimisticComponent.recommended_distance)}
            </p>
            <p className="text-muted-foreground">
              {installedLabel} {installedDate}
            </p>
            {needsSync && <p className="text-muted-foreground">Sync to update distance</p>}
            {outdoorOnly && <p className="text-muted-foreground">Outdoor km only</p>}
          </TooltipContent>
        </Tooltip>

        {/* Actions */}
        <div className="shrink-0">
          {readOnly ? (
            hasHistory && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="View history"
                    onClick={() => setHistoryOpen(true)}
                  >
                    <History className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">See past replacements</TooltipContent>
              </Tooltip>
            )
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground opacity-70 transition-opacity group-hover/row:opacity-100 data-[state=open]:opacity-100"
                  aria-label="Component actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => setReplaceOpen(true)}>
                  <RotateCw className="mr-2 size-3.5" />
                  Replace
                  <span className="ml-auto text-[10px] text-muted-foreground">reset wear</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Pencil className="mr-2 size-3.5" />
                  Edit details
                </DropdownMenuItem>
                {hasHistory && (
                  <DropdownMenuItem onClick={() => setHistoryOpen(true)}>
                    <History className="mr-2 size-3.5" />
                    View history
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleMute}>
                  <BellOff className="mr-2 size-3.5" />
                  Mute alerts
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                {otherBikes.length > 0 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <ArrowLeftRight className="mr-2 size-3.5" />
                      Move to bike
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {otherBikes.map((b) => (
                        <DropdownMenuItem key={b.id} onClick={() => handleMount(b.id, b.name)}>
                          {b.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}
                <DropdownMenuItem onClick={handleUnmount}>
                  <PackageOpen className="mr-2 size-3.5" />
                  Remove to parts bank
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <Trash2 className="mr-2 size-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Dialogs — rendered outside the DropdownMenu tree */}
      {!readOnly && (
        <>
          <EditComponentDialog
            component={component}
            open={editOpen}
            onOpenChange={setEditOpen}
            onSave={handleSaveEdit}
          />

          <ReplaceDialog
            componentName={component.name}
            open={replaceOpen}
            onOpenChange={setReplaceOpen}
            onReplace={handleReplace}
          />
        </>
      )}

      {hasHistory && component.bike_id && (
        <ComponentHistorySheet
          bikeId={component.bike_id}
          componentType={component.type}
          componentName={component.name}
          open={historyOpen}
          onOpenChange={setHistoryOpen}
        />
      )}

      <AlertDialog open={!readOnly && deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {component.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop tracking {component.name} on this bike.
              {!isCustom && " It won't be re-added on the next sync."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
