import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { WearStatus } from "@/lib/wear/calculator";

interface StatusIndicatorProps {
  status: WearStatus;
  isOverdue: boolean;
}

/** Soft pill with a status dot — quiet for healthy parts, so nothing is shown. */
export function StatusIndicator({ status, isOverdue }: StatusIndicatorProps) {
  if (status === "healthy") return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 gap-1.5 rounded-full px-2 text-[11px] font-medium",
        status === "warning" && "border-status-warning/30 bg-status-warning/10 text-status-warning",
        status === "critical" &&
          "border-status-critical/30 bg-status-critical/10 text-status-critical"
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "warning" ? "bg-status-warning" : "bg-status-critical animate-pulse"
        )}
      />
      {isOverdue ? "Overdue" : "Due soon"}
    </Badge>
  );
}
