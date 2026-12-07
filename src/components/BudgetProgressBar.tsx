import { cn } from '@/lib/utils';

interface BudgetProgressBarProps {
  goal: number;
  actual: number;
  ariaLabel?: string;
  className?: string;
  barClassName?: string;
}

/** Barra de progresso unificada com regra cromática semântica (DEC-004). */
export function BudgetProgressBar({
  goal,
  actual,
  ariaLabel = 'Uso da meta',
  className,
  barClassName,
}: BudgetProgressBarProps) {
  const ratio = goal > 0 ? Math.min(100, Math.round((actual / goal) * 100)) : 0;
  const isOver = goal > 0 && actual > goal;
  const isWarning = !isOver && goal > 0 && ratio >= 85;
  const tone = isOver ? 'bg-destructive' : isWarning ? 'bg-warning' : 'bg-primary';

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={ratio}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-foreground/10', className)}
    >
      <div
        className={cn('h-full rounded-full transition-all', tone, barClassName)}
        style={{ width: `${ratio}%` }}
      />
    </div>
  );
}
