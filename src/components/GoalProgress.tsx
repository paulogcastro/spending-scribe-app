import { BudgetProgressBar } from '@/components/BudgetProgressBar';
import { getGoalStatus } from '@/lib/budget';

export function GoalProgress({ goal, actual, investment = false, period = 'mês' }: { goal: number; actual: number; investment?: boolean; period?: 'mês' | 'ciclo' }) {
  const status = getGoalStatus(goal, actual);
  return (
    <div className="space-y-1.5">
      <BudgetProgressBar
        goal={goal}
        actual={actual}
        ariaLabel={investment ? 'Progresso de investimento' : 'Uso da meta de gastos'}
        className="h-1.5"
        barClassName={investment ? 'bg-category-entertainment' : undefined}
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{goal > 0 ? `${Math.round((actual / goal) * 100)}% da meta` : 'Sem meta definida'}</span>
        {(status === 'over' || status === 'warning') && !investment && (
          <span className={status === 'over' ? 'text-destructive' : 'text-warning'}>
            {status === 'over' ? 'Meta ultrapassada' : 'Próximo do limite'}
          </span>
        )}
        {investment && (
          <span>{actual >= goal && goal > 0 ? 'Meta alcançada' : `Investimentos do ${period}`}</span>
        )}
      </div>
    </div>
  );
}
