import * as React from "react";
import { Progress as GlisseProgress } from "glisse";
import { motion } from "framer-motion";
import { cn } from "../../lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  color?: string;
}

const sizeClasses = {
  sm: "h-1.5",
  md: "h-2",
  lg: "h-3",
};

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value, max = 100, size = "md", showLabel = false, color, ...props }, ref) => {
    const safeMax = max > 0 ? max : 100;
    const clampedValue = Math.min(Math.max(value, 0), safeMax);
    const percentage = Math.min(Math.max((clampedValue / safeMax) * 100, 0), 100);

    return (
      <div ref={ref} className={cn("w-full", className)} {...props}>
        {showLabel && (
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium tabular-nums">{Math.round(percentage)}%</span>
          </div>
        )}
        {!color && size === "md" ? (
          <GlisseProgress aria-label="Progress" value={clampedValue} max={safeMax} />
        ) : (
          <div className={cn("w-full overflow-hidden rounded-full bg-secondary", sizeClasses[size])}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.45, ease: [0.25, 0.1, 0.25, 1] }}
              className={cn("h-full rounded-full", color ?? "bg-primary")}
            />
          </div>
        )}
      </div>
    );
  }
);
Progress.displayName = "Progress";

export { Progress };
