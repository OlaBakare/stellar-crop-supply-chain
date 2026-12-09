export interface ProgressBarProps {
  /** Amount funded so far. */
  funded: number;
  /** Target funding amount. */
  target: number;
  /** Optional custom aria-label; defaults to a descriptive funding progress label. */
  ariaLabel?: string;
  /** Optional extra CSS classes for the outer container. */
  className?: string;
}

/**
 * Compute clamped funding progress percentage in the range [0, 100].
 * Returns 0 if target is not positive or funded is negative.
 */
export function calculateProgressPercentage(
  funded: number,
  target: number
): number {
  if (!Number.isFinite(funded) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  const raw = (funded / target) * 100;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Return the Tailwind color class for the progress bar fill:
 * - red when < 25%
 * - yellow when >= 25% and < 50%
 * - green when >= 50%
 */
export function getProgressColorClass(percentage: number): string {
  if (percentage < 25) {
    return "bg-red-500";
  }
  if (percentage < 50) {
    return "bg-yellow-500";
  }
  return "bg-green-500";
}

export function ProgressBar({
  funded,
  target,
  ariaLabel,
  className = "",
}: ProgressBarProps) {
  const percentage = calculateProgressPercentage(funded, target);
  const roundedPercentage = Math.round(percentage);
  const colorClass = getProgressColorClass(percentage);
  const accessibleLabel =
    ariaLabel ??
    `Funding progress: ${roundedPercentage}% (${funded.toLocaleString()} of ${target.toLocaleString()})`;

  return (
    <div className={`w-full ${className}`.trim()}>
      <div className="flex justify-between items-center text-xs font-medium text-gray-700 mb-1">
        <span>Funding Progress</span>
        <span>{roundedPercentage}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={accessibleLabel}
        aria-valuenow={roundedPercentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="w-full bg-gray-200 rounded-full h-3 overflow-hidden"
      >
        <div
          className={`${colorClass} h-3 rounded-full transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
