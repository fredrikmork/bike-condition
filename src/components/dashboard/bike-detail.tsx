"use client";

import { format, formatDistanceToNow } from "date-fns";
import {
  AlertTriangle,
  Archive,
  BellOff,
  CalendarIcon,
  Gauge,
  MonitorPlay,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { startTransition, useOptimistic, useState } from "react";
import { markChargedAction } from "@/app/actions/bike-config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BIKE_VISUAL_LABELS, partKeysForType, resolveBikeVisual } from "@/lib/bikes/visual";
import { isContainerType } from "@/lib/components/containers";
import { getBikeTypeIcon, getComponentIcon } from "@/lib/components/icons";
import { getBikeConfig, isComponentVisible } from "@/lib/components/visibility";
import { useBikeStore } from "@/lib/stores/bike-store";
import type { BikeWithComponents, ElectronicSystem } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { getBatteryHealth } from "@/lib/wear/battery";
import { calculateComponentWear, formatDistance } from "@/lib/wear/calculator";
import { AddComponentDialog } from "./add-component-dialog";
import { BatteryIcon } from "./battery-icon";
import { BikeConfigDialog } from "./bike-config-dialog";
import { BikeIllustration } from "./bike-illustration/bike-illustration";
import { PartCaption } from "./bike-illustration/part-caption";
import { ComponentList } from "./component-list";
import { MutedComponentsSheet } from "./muted-components-sheet";
import { ShareBikeDialog } from "./share-bike-dialog";
import { StatTile } from "./stat-tile";
import { TransferBikeDialog } from "./transfer-bike-dialog";
import { UnlinkedBikeBanner } from "./unlinked-bike-banner";

const ELECTRONIC_LABELS: Record<ElectronicSystem, string> = {
  di2: "Di2",
  axs: "AXS",
  eps: "EPS",
  other: "Electronic",
};

function formatSportType(sport: string): string {
  // Convert CamelCase sport types to readable labels
  return sport
    .replace(/([A-Z])/g, " $1")
    .trim()
    .replace("Virtual Ride", "Virtual")
    .replace("Mountain Bike Ride", "MTB")
    .replace("Gravel Ride", "Gravel");
}

interface BikeDetailProps {
  bike: BikeWithComponents;
  typesWithHistory?: Set<string>;
  lastSync?: string | null;
  virtualKm?: number;
  /** Retired bike — values are shown but nothing can be edited */
  readOnly?: boolean;
}

export function BikeDetail({
  bike,
  typesWithHistory = new Set(),
  lastSync,
  virtualKm = 0,
  readOnly = false,
}: BikeDetailProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [chargeDialogOpen, setChargeDialogOpen] = useState(false);
  const [mutedSheetOpen, setMutedSheetOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const { setFocusedComponentId, setHoveredParts } = useBikeStore();

  const hasVirtualRides = virtualKm > 0;

  const mutedComponents = bike.components.filter((c) => c.muted);
  const [chargeDate, setChargeDate] = useState<Date>(new Date());
  const [charging, setCharging] = useState(false);

  const subtitle = [bike.brand_name, bike.model_name].filter(Boolean).join(" ");
  const config = getBikeConfig(bike);

  const isElectronic = bike.shifting_type === "electronic";

  // km since last charge (meters → km)
  const kmSinceCharge =
    bike.last_charge_distance != null
      ? Math.round(((bike.total_distance ?? 0) - bike.last_charge_distance) / 1000)
      : null;

  const [optimisticKm, setOptimisticKm] = useOptimistic<number | null>(kmSinceCharge);

  // User-set warn distance (km per charge) — empty string means "use auto-estimate".
  const [warnKm, setWarnKm] = useState<string>(
    bike.battery_range_km != null ? String(bike.battery_range_km) : ""
  );

  const batteryHealth = getBatteryHealth(
    optimisticKm,
    bike.electronic_system,
    bike.created_at,
    bike.battery_range_km
  );

  function handleConfirmCharge() {
    setChargeDialogOpen(false);
    setCharging(true);
    const trimmed = warnKm.trim();
    const rangeKm = trimmed === "" ? null : Number(trimmed);
    startTransition(async () => {
      setOptimisticKm(0);
      try {
        await markChargedAction(
          bike.id,
          chargeDate.toISOString(),
          Number.isFinite(rangeKm as number) ? rangeKm : null
        );
      } finally {
        setCharging(false);
      }
    });
  }

  const systemLabel = bike.electronic_system
    ? ELECTRONIC_LABELS[bike.electronic_system as ElectronicSystem]
    : "Electronic";

  const lastChargeLabel = bike.last_charge_date
    ? `Last charged: ${format(new Date(bike.last_charge_date), "d MMM yyyy")}`
    : null;

  // Tooltip body text
  const tooltipDetails = (() => {
    const range = batteryHealth.effectiveRange;
    if (batteryHealth.status === "critical") {
      return `Charge recommended — ${Math.abs(batteryHealth.remainingKm ?? 0)} km overdue (range: ${range} km)`;
    }
    if (batteryHealth.status === "warning") {
      return `Charge soon — ${batteryHealth.remainingKm} km remaining (range: ${range} km)`;
    }
    if (batteryHealth.remainingKm != null) {
      return `${batteryHealth.remainingKm} km until next charge recommended (range: ${range} km)`;
    }
    return `Recommended range: ${range} km per charge.`;
  })();

  const sportLabel = bike.default_sport_type ? formatSportType(bike.default_sport_type) : null;
  const weightLabel = bike.weight != null ? `${bike.weight.toFixed(1)} kg` : null;
  const visual = resolveBikeVisual(bike, virtualKm);
  const BikeTypeIcon = getBikeTypeIcon(bike.bike_type, bike.frame_type);

  // What the illustration and stats work from: everything the list shows,
  // plus the wheel/drivetrain containers the drawing paints as rims and hubs.
  const shown = bike.components.filter((c) => !c.muted && isComponentVisible(c.type, config));
  const wearing = shown.filter((c) => !isContainerType(c.type));
  const wears = wearing.map((c) => ({ c, wear: calculateComponentWear(c) }));
  const overdue = wears.filter((w) => w.wear.status === "critical").length;
  const dueSoon = wears.filter((w) => w.wear.status === "warning").length;
  const nextUp = [...wears].sort((a, b) => b.wear.percentage - a.wear.percentage)[0] ?? null;

  const kicker = [
    BIKE_VISUAL_LABELS[visual.kind],
    visual.onTrainer ? "Indoor trainer" : null,
    sportLabel && !visual.onTrainer ? sportLabel : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="space-y-6">
        {/* Bike header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <BikeTypeIcon className="size-4 text-brand" />
              {kicker}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <h2 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">
                {bike.name}
              </h2>
              {readOnly && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="secondary" className="gap-1 text-xs font-normal">
                      <Archive className="h-3 w-3" />
                      Retired
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="max-w-xs">
                      This bike is retired on Strava. Its wear data is kept for reference, but it
                      can no longer be edited or synced.
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
            {(subtitle || weightLabel) && (
              <p className="mt-1 text-sm text-muted-foreground">
                {[subtitle, weightLabel].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          {!readOnly && (
            <div className="flex shrink-0 items-center gap-1.5">
              {/* Muted components sit up here rather than in a faint line under
                  the list — hidden parts are easy to forget entirely, and
                  forgetting them is what makes wear go unnoticed. */}
              {mutedComponents.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 text-muted-foreground"
                      onClick={() => setMutedSheetOpen(true)}
                      aria-label={`${mutedComponents.length} hidden component${
                        mutedComponents.length !== 1 ? "s" : ""
                      }`}
                    >
                      <BellOff className="size-4" />
                      {mutedComponents.length}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="max-w-xs">
                      {mutedComponents.length} hidden component
                      {mutedComponents.length !== 1 ? "s" : ""} — muted, so they raise no warnings.
                      Tap to review or unmute.
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-9"
                    onClick={() => setConfigOpen(true)}
                    aria-label={bike.config_complete ? "Re-configure bike" : "Configure bike"}
                  >
                    <Settings2 className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="max-w-xs">
                    Configure your bike setup — shifting, brakes, drivetrain speed, and tire system.
                    This determines which components and replacement intervals are shown.
                  </p>
                </TooltipContent>
              </Tooltip>
              <ShareBikeDialog
                bikeId={bike.id}
                bikeName={bike.name}
                onTransferClick={() => setTransferOpen(true)}
              />
              <AddComponentDialog bike={bike} />
            </div>
          )}
        </div>

        {/* Freshly transferred bike — walk the new owner through Strava linking */}
        {bike.strava_gear_id === null && !readOnly && (
          <UnlinkedBikeBanner bikeId={bike.id} bikeName={bike.name} />
        )}

        {/* Config prompt — shown only when not yet configured */}
        {!bike.config_complete && !readOnly && (
          <button
            onClick={() => setConfigOpen(true)}
            className="flex w-full items-start gap-3 rounded-xl border border-dashed border-brand/40 bg-brand/5 p-4 text-left transition-colors hover:border-brand/60 hover:bg-brand/10"
          >
            <Settings2 className="mt-0.5 size-4 shrink-0 text-brand" />
            <div>
              <p className="text-sm font-medium">Set up {bike.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Configure shifting, brakes, and tire system to see the right components and
                replacement intervals.
              </p>
            </div>
          </button>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {/* Left: the bike itself, and the numbers that matter */}
          <div className="space-y-4 lg:sticky lg:top-0">
            <Card className="overflow-hidden">
              <div className="bike-stage relative border-b px-2 pt-10 pb-3 sm:px-4">
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="gap-1 bg-background/70 backdrop-blur">
                    <BikeTypeIcon className="size-3.5" />
                    {BIKE_VISUAL_LABELS[visual.kind]}
                  </Badge>
                  {visual.onTrainer && (
                    <Badge variant="outline" className="gap-1 bg-background/70 backdrop-blur">
                      <MonitorPlay className="size-3.5" />
                      On the trainer
                    </Badge>
                  )}
                </div>
                <BikeIllustration
                  visual={visual}
                  components={shown}
                  brakeType={(bike.brake_type as "disc" | "rim" | null) ?? null}
                  shiftingType={(bike.shifting_type as "mechanical" | "electronic" | null) ?? null}
                />
              </div>
              <PartCaption components={shown} />
            </Card>

            <div
              className={cn(
                "grid grid-cols-2 gap-3",
                (nextUp ? 3 : 2) + (isElectronic ? 1 : 0) === 3 && "sm:grid-cols-3",
                (nextUp ? 3 : 2) + (isElectronic ? 1 : 0) === 4 && "sm:grid-cols-4 lg:grid-cols-2"
              )}
            >
              <StatTile
                icon={Gauge}
                label="Odometer"
                value={formatDistance(bike.total_distance ?? 0)}
                hint={
                  hasVirtualRides ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-default">{formatDistance(virtualKm)} indoor</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p className="max-w-xs">
                          {formatDistance(virtualKm)} ridden on an indoor trainer (Zwift / virtual
                          rides). Wheels and brake cables do not count this distance.
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  ) : lastSync ? (
                    `Synced ${formatDistanceToNow(new Date(lastSync), { addSuffix: true })}`
                  ) : null
                }
              />
              <StatTile
                icon={overdue > 0 ? AlertTriangle : dueSoon > 0 ? AlertTriangle : ShieldCheck}
                label="Condition"
                tone={overdue > 0 ? "critical" : dueSoon > 0 ? "warning" : "healthy"}
                value={
                  overdue > 0
                    ? `${overdue} overdue`
                    : dueSoon > 0
                      ? `${dueSoon} due soon`
                      : wearing.length > 0
                        ? "All good"
                        : "—"
                }
                hint={
                  wearing.length > 0
                    ? `${wearing.length - overdue - dueSoon} of ${wearing.length} parts healthy`
                    : null
                }
              />
              {nextUp && (
                <StatTile
                  icon={getComponentIcon(nextUp.c.type, nextUp.c.icon)}
                  label="Next up"
                  tone={nextUp.wear.status}
                  value={nextUp.c.nickname ?? nextUp.c.name}
                  hint={
                    nextUp.wear.isOverdue
                      ? `${Math.round(nextUp.wear.percentage)}% — replace now`
                      : `${formatDistance(nextUp.wear.remainingDistance)} left`
                  }
                  onClick={() => setFocusedComponentId(nextUp.c.id)}
                  onHover={(on) => setHoveredParts(on ? partKeysForType(nextUp.c.type) : [])}
                />
              )}
              {isElectronic ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <StatTile
                      icon={() => <BatteryIcon health={batteryHealth} className="size-4" />}
                      label={`${systemLabel} battery`}
                      tone={batteryHealth.status}
                      value={optimisticKm != null ? `${optimisticKm.toLocaleString()} km` : "— km"}
                      hint={
                        batteryHealth.status === "critical"
                          ? "Charge now"
                          : batteryHealth.status === "warning"
                            ? "Charge soon"
                            : "since last charge"
                      }
                      disabled={readOnly || charging}
                      onClick={
                        readOnly
                          ? undefined
                          : () => {
                              setChargeDate(new Date());
                              setChargeDialogOpen(true);
                            }
                      }
                    />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="max-w-xs">{tooltipDetails}</p>
                    {lastChargeLabel && (
                      <p className="mt-0.5 text-muted-foreground">{lastChargeLabel}</p>
                    )}
                    {!readOnly && (
                      <p className="mt-0.5 text-muted-foreground">Tap to mark battery charged</p>
                    )}
                  </TooltipContent>
                </Tooltip>
              ) : null}
            </div>
          </div>

          {/* Right: every part, grouped the way a mechanic would */}
          <ComponentList
            components={bike.components}
            typesWithHistory={typesWithHistory}
            bikeConfig={config}
            lastSync={lastSync}
            hasVirtualRides={hasVirtualRides}
            bikeLabel={subtitle || null}
            readOnly={readOnly}
          />
        </div>
      </div>

      <BikeConfigDialog key={bike.id} bike={bike} open={configOpen} onOpenChange={setConfigOpen} />

      <TransferBikeDialog
        bikeId={bike.id}
        bikeName={bike.name}
        open={transferOpen}
        onOpenChange={setTransferOpen}
      />

      <MutedComponentsSheet
        components={mutedComponents}
        open={mutedSheetOpen}
        onOpenChange={setMutedSheetOpen}
      />

      {/* Charge dialog */}
      <Dialog open={chargeDialogOpen} onOpenChange={setChargeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark battery as charged</DialogTitle>
            <DialogDescription>
              Pick the date you charged the battery. The km counter resets to 0 from the current
              distance.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2 py-2">
            <Label htmlFor="charge-date">Charge date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="charge-date"
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(chargeDate, "PPP")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={chargeDate}
                  onSelect={(d) => d && setChargeDate(d)}
                  disabled={{ after: new Date() }}
                  defaultMonth={chargeDate}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid gap-2 py-2">
            <Label htmlFor="warn-km">Warn after (km)</Label>
            <Input
              id="warn-km"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder={`Auto (${batteryHealth.effectiveRange} km)`}
              value={warnKm}
              onChange={(e) => setWarnKm(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Distance per charge before the battery indicator warns you. Leave empty to estimate
              automatically from your drivetrain.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setChargeDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmCharge}>Mark charged</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
