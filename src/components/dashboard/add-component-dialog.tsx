"use client";

import { Info, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { addComponentAction } from "@/app/actions/components";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CATEGORY_ORDER, getComponentCategory } from "@/lib/components/categories";
import { getAvailableComponentTypes } from "@/lib/components/defaults";
import { CUSTOM_ICON_OPTIONS } from "@/lib/components/icons";
import { getBikeConfig } from "@/lib/components/visibility";
import type { BikeWithComponents } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

interface AddComponentDialogProps {
  bike: BikeWithComponents;
}

export function AddComponentDialog({ bike }: AddComponentDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedType, setSelectedType] = useState("");
  const [customName, setCustomName] = useState("");
  const [distance, setDistance] = useState("");
  const [selectedIcon, setSelectedIcon] = useState("wrench");
  const [loading, setLoading] = useState(false);

  const config = getBikeConfig(bike);
  const availableTypes = getAvailableComponentTypes(config, bike.components);

  const grouped = CATEGORY_ORDER.reduce<Record<string, typeof availableTypes>>((acc, cat) => {
    const items = availableTypes.filter((t) => getComponentCategory(t.type) === cat);
    if (items.length > 0) acc[cat] = items;
    return acc;
  }, {});

  const isCustom = selectedType === "custom";

  function handleTypeChange(value: string) {
    setSelectedType(value);
    if (value !== "custom") {
      const spec = availableTypes.find((t) => t.type === value);
      setDistance(spec ? String(spec.recommended_distance / 1000) : "");
    } else {
      setDistance("");
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setSelectedType("");
      setCustomName("");
      setDistance("");
      setSelectedIcon("wrench");
    }
  }

  async function handleAdd() {
    const distanceKm = Number(distance);
    if (!selectedType || distanceKm <= 0) return;
    if (isCustom && !customName.trim()) return;

    const name = isCustom
      ? customName.trim()
      : (availableTypes.find((t) => t.type === selectedType)?.name ?? selectedType);

    setLoading(true);
    try {
      const result = await addComponentAction(bike.id, {
        type: selectedType,
        name,
        recommendedDistanceKm: distanceKm,
        icon: isCustom ? selectedIcon : null,
      });
      if (result.success) {
        toast.success(`${name} added`);
        handleOpenChange(false);
      } else {
        toast.error("Failed to add component", { description: result.error });
      }
    } catch {
      toast.error("Failed to add component", {
        description: "An unexpected error occurred",
      });
    } finally {
      setLoading(false);
    }
  }

  const canSubmit =
    !!selectedType && !!distance && Number(distance) > 0 && (!isCustom || !!customName.trim());

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DialogTrigger asChild>
            <Button size="sm" className="h-9 gap-1.5" aria-label="Add component">
              <Plus className="size-4" />
              <span className="hidden sm:inline">Add part</span>
            </Button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent>Add component</TooltipContent>
      </Tooltip>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Component</DialogTitle>
          <DialogDescription>Choose a component type to track on this bike.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Type selector */}
          <div className="grid gap-2">
            <Label htmlFor="component-type">Component type</Label>
            <Select value={selectedType} onValueChange={handleTypeChange}>
              <SelectTrigger id="component-type">
                <SelectValue placeholder="Select a component…" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(grouped).map(([category, items]) => (
                  <SelectGroup key={category}>
                    <SelectLabel>{category}</SelectLabel>
                    {items.map((spec) => (
                      <SelectItem key={spec.type} value={spec.type}>
                        {spec.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
                {availableTypes.length > 0 && <SelectSeparator />}
                <SelectItem value="custom">Custom component</SelectItem>
              </SelectContent>
            </Select>
            {!config && (
              <p className="text-xs text-muted-foreground">
                Configure this bike to see recommended component types.
              </p>
            )}
          </div>

          {/* Name — custom only */}
          {isCustom && (
            <div className="grid gap-2">
              <Label htmlFor="component-name">Name</Label>
              <Input
                id="component-name"
                placeholder="e.g. Saddle"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
          )}

          {/* Distance — once a type is selected */}
          {selectedType && (
            <div className="grid gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="component-distance">Recommended replacement distance (km)</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3.5 w-3.5 text-muted-foreground cursor-default shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent side="right" className="max-w-xs">
                    <p>
                      These intervals are estimates based on average road cycling conditions. Always
                      physically inspect your components — use this app as a guideline only.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="component-distance"
                type="number"
                min={1}
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
              />
            </div>
          )}

          {/* Icon picker — custom only */}
          {isCustom && (
            <div className="grid gap-2">
              <Label>Icon</Label>
              <div className="grid grid-cols-8 gap-1 sm:grid-cols-10">
                {CUSTOM_ICON_OPTIONS.map(({ key, icon: IconComp }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedIcon(key)}
                    aria-label={`Select ${key} icon`}
                    aria-pressed={selectedIcon === key}
                    className={cn(
                      "flex cursor-pointer items-center justify-center h-8 w-8 rounded-md transition-colors",
                      selectedIcon === key
                        ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background"
                        : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    <IconComp className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleAdd} disabled={loading || !canSubmit}>
            {loading ? "Adding..." : "Add Component"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
