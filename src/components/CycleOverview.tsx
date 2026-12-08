import { useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Info,
  PiggyBank,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { CyclePlanning } from '@/types/finance';
import type { ExpenseDomainState } from '@/lib/expenseDomain';
import { computeCycleOverview } from '@/lib/cycleOverview';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { BudgetProgressBar } from '@/components/BudgetProgressBar';

export function CycleOverview({ planning, domain, readOnly, overview, onGoToPlanning }: {
  planning: CyclePlanning; domain: ExpenseDomainState; periodLabel?: string; readOnly: boolean;
  overview?: ReturnType<typeof computeCycleOverview>;
  onGoToPlanning?: () => void;
}) {
  const [showFormula, setShowFormula] = useState(false);
  const summary = overview ?? computeCycleOverview(planning, domain);
  const { pace } = summary;

  if (readOnly) {
    return (
      <section aria-label="Acompanhamento do ciclo" className="rounded-2xl border border-destructive/30 bg-card p-5 shadow-card">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível recuperar todos os dados do ciclo. Indicadores indisponíveis para preservar suas informações.
        </p>
      </section>
    );
  }

  const isNegativeBalance = summary.balanceAfterReserve < 0;
  const isPositiveBalance = summary.balanceAfterReserve > 0;
  const balanceTone = isNegativeBalance ? 'text-destructive' : isPositiveBalance ? 'text-success' : 'text-foreground';

  const expenseRatio = summary.mainExpenseGoal > 0 ? Math.round((summary.expenses / summary.mainExpenseGoal) * 100) : 0;
  const isOverExpenseLimit = summary.expenses > 0 && summary.expenses > summary.mainExpenseGoal;
  const isNearExpenseLimit = !isOverExpenseLimit && summary.mainExpenseGoal > 0 && expenseRatio >= 70;
  const expenseTone = isOverExpenseLimit ? 'text-destructive' : isNearExpenseLimit ? 'text-warning' : 'text-foreground';

  const timeProgress = pace.totalDays > 0 ? Math.min(100, Math.round((pace.daysElapsed / pace.totalDays) * 100)) : 0;
  const hasNoPlanning = planning.plannedSalary === 0 && summary.income === 0;

  return (
    <section aria-label="Acompanhamento do ciclo" className="space-y-4">
      {hasNoPlanning && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-foreground">Ciclo sem planejamento definido</p>
            <p className="text-xs text-muted-foreground">
              Informe seu salário e distribua suas metas para liberar o saldo disponível e o ritmo diário.
            </p>
          </div>
          {onGoToPlanning && (
            <Button type="button" size="sm" className="h-10 shrink-0 rounded-xl" onClick={onGoToPlanning}>
              Definir salário e metas
            </Button>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
        {/* Hero Card: Saldo disponível no ciclo */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5 md:col-span-1 lg:col-span-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5 shrink-0" />
                  Saldo disponível no ciclo
                </h2>
                <button
                  type="button"
                  aria-label="Como o saldo é calculado"
                  aria-expanded={showFormula}
                  onClick={() => setShowFormula(prev => !prev)}
                  className="-my-2 -mr-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:my-0 sm:mr-0 sm:h-7 sm:w-7"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className={`mt-1.5 break-words text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${balanceTone}`}>
                {formatCurrency(summary.balanceAfterReserve)}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                isNegativeBalance
                  ? 'bg-destructive/10 text-destructive'
                  : isPositiveBalance
                    ? 'bg-success/10 text-success'
                    : 'bg-muted text-muted-foreground'
              }`}
            >
              {isNegativeBalance ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : hasNoPlanning ? (
                <CalendarDays className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {isNegativeBalance ? 'No vermelho' : isPositiveBalance ? 'Folga no ciclo' : hasNoPlanning ? 'Sem planejamento' : 'Equilibrado'}
            </span>
          </div>

          {showFormula && (
            <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                Renda ({formatCurrency(summary.income)}) − Reserva ({formatCurrency(summary.totalInvestmentGoal)}) − Despesas ({formatCurrency(summary.expenses)})
              </p>
              <p className="mt-1">
                Rendas extras para o <strong>Saldo do ciclo</strong> compõem o limite principal de gastos e a distribuição por grupo; extras para <strong>Meta de investimento</strong> somam apenas à reserva.
              </p>
            </div>
          )}

          <div className="space-y-2.5 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <PiggyBank className="h-3.5 w-3.5 shrink-0 text-investment" />
                Reserva de investimento
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-investment">
                {formatCurrency(summary.totalInvestmentGoal)}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                  {pace.status === 'closed'
                    ? 'Ciclo encerrado'
                    : pace.status === 'future'
                      ? `Ciclo futuro · ${pace.totalDays} dias`
                      : `${pace.daysElapsed} de ${pace.totalDays} dias (${pace.daysRemaining} restantes)`}
                </span>
                <span className="shrink-0 font-medium tabular-nums text-muted-foreground">{timeProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pace.status === 'future' ? 0 : pace.status === 'closed' ? 100 : timeProgress}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card: Despesas realizadas vs Limite */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5 md:col-span-1 lg:col-span-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xs font-medium text-muted-foreground">Despesas realizadas</h2>
              <p className={`mt-1.5 break-words text-2xl font-bold tracking-tight tabular-nums ${expenseTone}`}>
                {formatCurrency(summary.expenses)}
              </p>
            </div>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                isOverExpenseLimit
                  ? 'bg-destructive/10 text-destructive'
                  : isNearExpenseLimit
                    ? 'bg-warning/15 text-warning'
                    : 'bg-secondary text-foreground'
              }`}
            >
              {summary.mainExpenseGoal > 0 ? `${expenseRatio}% do limite` : 'Sem limite'}
            </span>
          </div>

          <div className="space-y-2">
            <BudgetProgressBar
              goal={summary.mainExpenseGoal}
              actual={summary.expenses}
              ariaLabel="Uso do limite principal de despesas"
              className="h-2.5"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Limite do ciclo: <strong className="text-foreground tabular-nums">{formatCurrency(summary.mainExpenseGoal)}</strong>
              </span>
              <span className={`tabular-nums ${summary.expenseRemaining < 0 ? 'font-medium text-destructive' : isNearExpenseLimit ? 'font-medium text-warning' : ''}`}>
                {summary.expenseRemaining >= 0
                  ? `Ainda pode gastar ${formatCurrency(summary.expenseRemaining)}`
                  : `Excedeu o limite em ${formatCurrency(Math.abs(summary.expenseRemaining))}`}
              </span>
            </div>
          </div>
        </div>

        {/* Card: Ritmo diário e semanal */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5 md:col-span-2 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold">
              <TrendingUp className="h-3.5 w-3.5 shrink-0 text-primary" />
              Ritmo · Gastos diários
            </h2>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {pace.daysRemaining} {pace.daysRemaining === 1 ? 'dia' : 'dias'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-xl bg-secondary/70 p-3">
              <p className="text-xs text-muted-foreground">Disponível por dia</p>
              <p className="mt-0.5 whitespace-nowrap text-base font-bold tabular-nums text-foreground sm:text-lg">
                {pace.hasGoal ? formatCurrency(pace.daily) : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-secondary/70 p-3">
              <p className="text-xs text-muted-foreground">Próximos 7 dias</p>
              <p className="mt-0.5 whitespace-nowrap text-base font-bold tabular-nums text-foreground sm:text-lg">
                {pace.hasGoal ? formatCurrency(pace.weekly) : '—'}
              </p>
            </div>
          </div>
          <p className={`text-xs tabular-nums ${pace.remaining < 0 ? 'font-medium text-destructive' : 'text-muted-foreground'}`}>
            Restante em diários: {pace.hasGoal ? formatCurrency(pace.remaining) : 'Sem meta definida'}
          </p>
          {summary.diariasOverrunDiscount > 0 && (
            <p className={`text-xs font-medium tabular-nums ${pace.remaining < 0 ? 'text-destructive' : 'text-warning'}`}>
              − {formatCurrency(summary.diariasOverrunDiscount)} por estouros em outros grupos
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
