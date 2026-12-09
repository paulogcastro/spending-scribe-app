import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Wallet,
  PiggyBank,
  Target,
  Plus,
  Trash2,
  Percent,
  Check,
  Save,
  AlertCircle,
  Pencil,
  CalendarDays,
  ChevronDown,
  Scale,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencyInput } from '@/components/ui/currency-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency } from '@/lib/format';
import {
  addExtraIncome,
  updateExtraIncome,
  removeExtraIncome,
  setPlannedSalary,
  setReceivedSalary,
  setInvestmentBaseGoal,
  setInvestedAmount,
  setActualClosingBalance,
  setDistributionPercent,
  computePlanning,
  computeSubgoals,
  extraIncomeSplit,
  roundMoney,
} from '@/lib/cyclePlanning';
import { localExpenseDate, type BudgetGroupRecord } from '@/lib/expenseDomain';
import { getGroupColorStyles } from '@/components/budgetGroupStyles';
import { useCyclePlanning } from '@/hooks/useCyclePlanning';

function formatReceiptDate(isoDate?: string): string {
  if (!isoDate) return 'Data não informada';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function PercentInput({
  id,
  value,
  disabled,
  ariaLabel,
  onCommit,
}: {
  id?: string;
  value: number;
  disabled?: boolean;
  ariaLabel: string;
  onCommit: (next: number) => void;
}) {
  const [text, setText] = useState(() => String(value).replace('.', ','));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value).replace('.', ','));
  }, [value, focused]);

  return (
    <div className="relative">
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={text}
        disabled={disabled}
        aria-label={ariaLabel}
        className="h-11 pr-7 text-right text-sm tabular-nums"
        onFocus={e => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={e => {
          const raw = e.target.value;
          setText(raw);
          const normalized = raw.replace(',', '.').trim();
          if (normalized === '') return;
          const parsed = Number(normalized);
          if (Number.isFinite(parsed) && parsed >= 0) onCommit(parsed);
        }}
        onBlur={() => {
          setFocused(false);
          const normalized = text.replace(',', '.').trim();
          if (normalized === '') {
            onCommit(0);
            setText('0');
            return;
          }
          const parsed = Number(normalized);
          if (Number.isFinite(parsed) && parsed >= 0) {
            onCommit(parsed);
          } else {
            setText(String(value).replace('.', ','));
          }
        }}
      />
      <Percent className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

/** Mantém o valor digitado em foco para evitar salto visual de arredondamento em dízimas (F12 / DEC-010). */
function DistributionAmountInput({
  id,
  value,
  disabled,
  ariaLabel,
  onCommit,
}: {
  id?: string;
  value: number;
  disabled?: boolean;
  ariaLabel: string;
  onCommit: (amount: number) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  return (
    <CurrencyInput
      id={id}
      aria-label={ariaLabel}
      value={focused ? draft : value}
      disabled={disabled}
      onFocus={() => {
        setFocused(true);
        setDraft(value);
      }}
      onChange={amount => {
        setDraft(amount);
        onCommit(amount);
      }}
      onBlur={() => {
        setFocused(false);
      }}
      className="h-11 text-sm"
    />
  );
}

function CardSaveFooter({
  dirty,
  readOnly,
  errorMessage,
  saveLabel = 'Salvar',
  onSave,
  onCancel,
}: {
  dirty: boolean;
  readOnly: boolean;
  errorMessage?: string | null;
  saveLabel?: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
      <div className="flex min-w-0 items-center gap-1.5 text-xs">
        {errorMessage ? (
          <span role="alert" className="inline-flex items-center gap-1.5 font-medium text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </span>
        ) : !dirty ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Check className="h-3.5 w-3.5 shrink-0 text-success" />
            Salvo
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        {dirty && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={readOnly}
            onClick={onCancel}
            className="h-11 sm:h-9"
          >
            Cancelar
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant={dirty && !errorMessage ? 'default' : 'outline'}
          disabled={readOnly || !dirty || Boolean(errorMessage)}
          onClick={onSave}
          className="h-11 gap-1.5 sm:h-9"
        >
          <Save className="h-3.5 w-3.5" />
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

type ExtraIncomeAllocationMode = 'balance' | 'investment' | 'split';

interface ExtraIncomeEditor {
  id?: string;
  description: string;
  amount: number;
  date: string;
  allocationMode: ExtraIncomeAllocationMode;
  investmentPercent: number;
}

export function CyclePlanningSection({
  cycleId,
  cyclePlanning,
  budgetGroups,
  availableToInvest = 0,
  totalDays = 30,
  closingCheckEnabled = false,
  closingSummary,
  onDirtyChange,
}: {
  cycleId: string;
  cyclePlanning: ReturnType<typeof useCyclePlanning>;
  budgetGroups: BudgetGroupRecord[];
  availableToInvest?: number;
  totalDays?: number;
  closingCheckEnabled?: boolean;
  closingSummary?: {
    income: number;
    expenses: number;
    expectedClosingBalance: number;
  };
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { planning, derived, mutate, readOnly } = cyclePlanning;
  // Mantém referência atualizada de mutate para callbacks assíncronos (ex.: Desfazer no toast)
  const mutateRef = useRef(mutate);
  mutateRef.current = mutate;

  // Draft: Renda do ciclo
  const [salaryDraft, setSalaryDraft] = useState(planning.plannedSalary);
  const [extraEditor, setExtraEditor] = useState<ExtraIncomeEditor | null>(null);

  // Draft: Meta de investimento
  const [investmentBaseDraft, setInvestmentBaseDraft] = useState(planning.investmentBaseGoal);
  const [investedDraft, setInvestedDraft] = useState(derived.investedAmount);

  // Draft: Distribuição do orçamento
  const [distributionDraft, setDistributionDraft] = useState<Record<string, number>>(() => ({
    ...planning.distribution,
  }));

  // Draft: Conferência opcional de fechamento (DEC-014)
  const [closingExpanded, setClosingExpanded] = useState(false);
  const [closingDraft, setClosingDraft] = useState(planning.actualClosingBalance ?? 0);
  const [closingTouched, setClosingTouched] = useState(false);

  useEffect(() => {
    setSalaryDraft(planning.plannedSalary);
  }, [planning.plannedSalary]);

  useEffect(() => {
    setInvestmentBaseDraft(planning.investmentBaseGoal);
    setInvestedDraft(derived.investedAmount);
  }, [planning.investmentBaseGoal, derived.investedAmount]);

  useEffect(() => {
    setDistributionDraft({ ...planning.distribution });
  }, [planning.distribution]);

  useEffect(() => {
    setClosingDraft(planning.actualClosingBalance ?? 0);
    setClosingTouched(false);
  }, [planning.actualClosingBalance]);

  const editableGroups = useMemo(
    () =>
      budgetGroups.filter(
        g =>
          !g.isResidual &&
          g.id !== 'diarias' &&
          (g.active || (planning.distribution[g.id] ?? 0) > 0 || (distributionDraft[g.id] ?? 0) > 0)
      ),
    [budgetGroups, planning.distribution, distributionDraft]
  );
  const residualGroup = useMemo(
    () => budgetGroups.find(g => g.isResidual || g.id === 'diarias'),
    [budgetGroups]
  );
  const visibleGroups = useMemo(
    () => (residualGroup ? [...editableGroups, residualGroup] : editableGroups),
    [editableGroups, residualGroup]
  );

  // Dirty checks
  const incomeDirty = salaryDraft !== planning.plannedSalary;

  const investmentDirty =
    investmentBaseDraft !== planning.investmentBaseGoal ||
    investedDraft !== derived.investedAmount;

  const distributionDirty = editableGroups.some(
    g => roundMoney(distributionDraft[g.id] ?? 0) !== roundMoney(planning.distribution[g.id] ?? 0)
  );

  const closingDirty =
    closingCheckEnabled &&
    closingTouched &&
    (planning.actualClosingBalance === undefined ||
      roundMoney(closingDraft) !== roundMoney(planning.actualClosingBalance));

  const anyDirty = incomeDirty || investmentDirty || distributionDirty || closingDirty;
  useEffect(() => {
    onDirtyChange?.(anyDirty);
  }, [anyDirty, onDirtyChange]);

  // Live previews using pure functions
  const totalCycleIncomePreview = roundMoney(salaryDraft + derived.extraIncomeTotal);

  const investmentPreview = useMemo(
    () =>
      computePlanning({
        ...planning,
        investmentBaseGoal: investmentBaseDraft,
        investedAmount: investedDraft,
      }),
    [planning, investmentBaseDraft, investedDraft]
  );

  const distributionPreviewPlan = useMemo(
    () => ({
      ...planning,
      distribution: { ...planning.distribution, ...distributionDraft },
    }),
    [planning, distributionDraft]
  );

  const editablePercentSum = roundMoney(
    editableGroups.reduce((sum, group) => sum + (distributionDraft[group.id] ?? 0), 0)
  );
  const distributionOver100 = editablePercentSum > 100.001;

  const subgoals = useMemo(
    () => computeSubgoals(distributionPreviewPlan, editableGroups.map(g => g.id)),
    [distributionPreviewPlan, editableGroups]
  );

  const totalPercent = roundMoney(
    editablePercentSum + Math.max(0, subgoals.diarias?.percent ?? 0)
  );

  const invGoal = investmentPreview.totalInvestmentGoal;
  const invDiff = investmentPreview.investmentDiff;
  const invPct = investmentPreview.investmentAchievementPercent;
  const invDiffPct = invPct - 100;
  const investmentSalaryPercent = salaryDraft > 0 ? roundMoney((investmentBaseDraft / salaryDraft) * 100) : 0;

  const baseBalancePool = roundMoney(planning.plannedSalary + derived.extraIncomeToBalanceTotal);
  const incomeInvestPct = baseBalancePool > 0 ? Math.round((planning.investmentBaseGoal / baseBalancePool) * 100) : 0;
  const incomeExpensePct = baseBalancePool > 0 ? Math.max(0, 100 - incomeInvestPct) : 0;
  const dailyAvg = totalDays > 0 ? Math.max(0, subgoals.diarias?.amount ?? 0) / totalDays : 0;
  const weeklyAvg = roundMoney(dailyAvg * Math.min(7, totalDays));

  const sortedExtraIncomes = useMemo(
    () => [...planning.extraIncomes].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [planning.extraIncomes]
  );

  // Handlers: Renda do ciclo
  const handleSaveSalary = () => {
    const ok = mutate(plan => {
      const next = setPlannedSalary(plan, salaryDraft);
      return setReceivedSalary(next, salaryDraft);
    });
    if (ok) {
      toast.success('Salário do ciclo salvo.');
    }
  };

  const handleCancelSalary = () => {
    setSalaryDraft(planning.plannedSalary);
  };

  const handleSaveExtraModal = (event: React.FormEvent) => {
    event.preventDefault();
    if (!extraEditor) return;
    if (!extraEditor.description.trim()) {
      toast.error('Informe uma descrição para a renda extra.');
      return;
    }
    const investmentPercent =
      extraEditor.allocationMode === 'balance'
        ? 0
        : extraEditor.allocationMode === 'investment'
          ? 100
          : Math.min(100, Math.max(0, roundMoney(extraEditor.investmentPercent)));
    const ok = mutate(plan => {
      if (extraEditor.id) {
        return updateExtraIncome(plan, extraEditor.id, {
          description: extraEditor.description,
          amount: extraEditor.amount,
          date: extraEditor.date || undefined,
          investmentPercent,
        });
      }
      return addExtraIncome(plan, {
        description: extraEditor.description,
        amount: extraEditor.amount,
        date: extraEditor.date || undefined,
        investmentPercent,
      });
    });
    if (ok) {
      toast.success(extraEditor.id ? 'Renda extra atualizada.' : 'Renda extra adicionada.');
      setExtraEditor(null);
    }
  };

  // Handlers: Meta de investimento
  const handleSaveInvestment = () => {
    const ok = mutate(plan => {
      const next = setInvestmentBaseGoal(plan, investmentBaseDraft);
      return setInvestedAmount(next, investedDraft);
    });
    if (ok) {
      toast.success('Meta de investimento salva.');
    }
  };

  const handleCancelInvestment = () => {
    setInvestmentBaseDraft(planning.investmentBaseGoal);
    setInvestedDraft(derived.investedAmount);
  };

  // Handlers: Distribuição do orçamento
  const handleSaveDistribution = () => {
    if (distributionOver100) return;
    const ok = mutate(plan => {
      // Aplica reduções antes de aumentos para permitir trocas entre grupos sem ultrapassar 100% no meio
      const orderedIds = [...editableGroups]
        .map(g => g.id)
        .sort((a, b) => {
          const diffA = (distributionDraft[a] ?? 0) - (plan.distribution[a] ?? 0);
          const diffB = (distributionDraft[b] ?? 0) - (plan.distribution[b] ?? 0);
          return diffA - diffB;
        });
      let next = plan;
      for (const groupId of orderedIds) {
        const nextPct = roundMoney(distributionDraft[groupId] ?? 0);
        if (nextPct !== roundMoney(next.distribution[groupId] ?? 0)) {
          next = setDistributionPercent(next, groupId, nextPct);
        }
      }
      return next;
    });
    if (ok) {
      toast.success('Distribuição do orçamento salva.');
    }
  };

  const handleCancelDistribution = () => {
    setDistributionDraft({ ...planning.distribution });
  };

  const incomeError =
    salaryDraft < planning.investmentBaseGoal
      ? 'O salário do ciclo não pode ser menor que a meta de investimento.'
      : null;

  const investmentError =
    investmentBaseDraft > planning.plannedSalary
      ? salaryDraft >= investmentBaseDraft
        ? 'Salve o novo salário do ciclo antes de aumentar a meta.'
        : 'Meta maior que o salário do ciclo salvo.'
      : null;

  const distributionError = distributionOver100
    ? `A soma dos grupos está em ${editablePercentSum}% (máximo 100%).`
    : null;

  return (
    <section className="space-y-4" aria-label="Planejamento do ciclo">
      {planning.plannedSalary <= 0 && derived.mainExpenseGoal <= 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-foreground">Passo 1: informe seu Salário do ciclo</p>
            <p className="text-xs text-muted-foreground">
              Salve o salário (ou adicione uma renda extra para o saldo) para liberar o limite principal de despesas e distribuir suas metas por grupo.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            className="h-11 shrink-0 rounded-xl sm:h-9"
            onClick={() => document.getElementById(`cycle-salary-${cycleId}`)?.focus()}
          >
            Informar salário
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card: Renda do ciclo */}
        <div data-tour="income-card" className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="space-y-4">
            <div className="flex min-h-[2.75rem] flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <Wallet className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">Renda do ciclo</h2>
                  <p className="text-xs text-muted-foreground">Salário e entradas extras que compõem o ciclo</p>
                </div>
              </div>
              {totalCycleIncomePreview > 0 && (
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
                  Total: {formatCurrency(totalCycleIncomePreview)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="flex min-h-5 items-center justify-between gap-2">
                  <label className="text-xs font-medium text-muted-foreground" htmlFor={`cycle-salary-${cycleId}`}>
                    Salário do ciclo
                  </label>
                </div>
                <CurrencyInput
                  id={`cycle-salary-${cycleId}`}
                  value={salaryDraft}
                  onChange={setSalaryDraft}
                  aria-invalid={Boolean(incomeError)}
                  className="mt-1.5 h-11 text-sm"
                  disabled={readOnly}
                />
              </div>
              <div>
                <div className="flex min-h-5 items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Total de rendas extras</span>
                  {planning.extraIncomes.length > 0 && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {planning.extraIncomes.length} {planning.extraIncomes.length === 1 ? 'entrada' : 'entradas'}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex h-11 items-center justify-between rounded-md border border-border bg-secondary/45 px-3 text-sm font-bold text-foreground tabular-nums">
                  <span>{formatCurrency(derived.extraIncomeTotal)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">Rendas extras do ciclo</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Adicionar renda extra"
                  disabled={readOnly}
                  onClick={() =>
                    setExtraEditor({
                      description: '',
                      amount: 0,
                      date: localExpenseDate(),
                      allocationMode: 'balance',
                      investmentPercent: 0,
                    })
                  }
                  className="h-11 gap-1.5 text-xs sm:h-9"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova renda extra
                </Button>
              </div>

              {sortedExtraIncomes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  Nenhuma renda extra registrada neste ciclo.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {sortedExtraIncomes.map(item => {
                    const split = extraIncomeSplit(item);
                    const isFullInvestment = split.investmentPercent === 100;
                    const isSplit = split.investmentPercent > 0 && split.investmentPercent < 100;
                    return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="break-words text-sm font-medium text-foreground sm:truncate">{item.description}</p>
                          {isFullInvestment && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-investment/15 px-2 py-0.5 text-xs font-medium text-investment">
                              → Investimento
                            </span>
                          )}
                          {isSplit && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary tabular-nums">
                              {split.balancePercent}% gastos · {split.investmentPercent}% invest.
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarDays className="h-3 w-3 shrink-0" />
                          <span>{formatReceiptDate(item.date)}</span>
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                        <span className="whitespace-nowrap text-sm font-semibold text-success tabular-nums">
                          + {formatCurrency(item.amount)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Editar ${item.description}`}
                            title="Editar renda extra"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            disabled={readOnly}
                            onClick={() => {
                              const allocationMode: ExtraIncomeAllocationMode =
                                split.investmentPercent === 0
                                  ? 'balance'
                                  : split.investmentPercent === 100
                                    ? 'investment'
                                    : 'split';
                              setExtraEditor({
                                id: item.id,
                                description: item.description,
                                amount: item.amount,
                                date: item.date ?? '',
                                allocationMode,
                                investmentPercent: allocationMode === 'split' ? split.investmentPercent : 0,
                              });
                            }}
                          >
                            <Pencil className="h-4 w-4 text-muted-foreground" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Remover ${item.description}`}
                            title="Remover renda extra"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            disabled={readOnly}
                            onClick={() => {
                              const snapshot = {
                                description: item.description,
                                amount: item.amount,
                                date: item.date,
                                destination: item.destination,
                                investmentPercent: item.investmentPercent,
                              };
                              if (mutate(plan => removeExtraIncome(plan, item.id))) {
                                let undone = false;
                                toast.success('Renda extra removida.', {
                                  duration: 5000,
                                  action: {
                                    label: 'Desfazer',
                                    onClick: () => {
                                      if (undone) return;
                                      undone = true;
                                      mutateRef.current(plan => addExtraIncome(plan, snapshot));
                                    },
                                  },
                                });
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <CardSaveFooter
            dirty={incomeDirty}
            readOnly={readOnly}
            errorMessage={incomeError}
            onSave={handleSaveSalary}
            onCancel={handleCancelSalary}
          />
        </div>

        {/* Card: Meta de investimento vs Realizado */}
        <div data-tour="investment-card" className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="space-y-4">
            <div className="flex min-h-[2.75rem] flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-investment/10">
                  <PiggyBank className="h-4 w-4 text-investment" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">Meta de investimento</h2>
                  <p className="text-xs text-muted-foreground">Planejado vs. investido de fato no ciclo</p>
                </div>
              </div>
              {invGoal > 0 && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                    investedDraft <= 0
                      ? 'bg-secondary text-muted-foreground'
                      : invDiff > 0
                        ? 'bg-success/10 text-success'
                        : invDiff === 0
                          ? 'bg-investment/15 text-investment'
                          : 'bg-warning/15 text-warning'
                  }`}
                >
                  {investedDraft <= 0
                    ? 'Aguardando registro'
                    : invDiff > 0
                      ? `+${invDiffPct}% acima da meta`
                      : invDiff === 0
                        ? 'Meta atingida'
                        : `${invDiffPct}% abaixo da meta`}
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-end">
                <div>
                  <div className="flex min-h-8 items-center justify-between gap-2">
                    <label className="text-xs font-medium text-muted-foreground" htmlFor={`inv-pct-${cycleId}`}>
                      % do salário
                    </label>
                  </div>
                  <div className="mt-1.5">
                    <PercentInput
                      id={`inv-pct-${cycleId}`}
                      value={investmentSalaryPercent}
                      disabled={readOnly || salaryDraft <= 0}
                      ariaLabel="Percentual do salário para investimento"
                      onCommit={pct => {
                        if (salaryDraft <= 0) return;
                        setInvestmentBaseDraft(roundMoney((salaryDraft * pct) / 100));
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex min-h-8 items-center justify-between gap-2">
                    <label className="text-xs font-medium text-muted-foreground" htmlFor={`base-goal-${cycleId}`}>
                      Meta de investimento (R$)
                    </label>
                  </div>
                  <CurrencyInput
                    id={`base-goal-${cycleId}`}
                    value={investmentBaseDraft}
                    onChange={setInvestmentBaseDraft}
                    aria-invalid={Boolean(investmentError)}
                    className="mt-1.5 h-11 text-sm"
                    disabled={readOnly}
                  />
                </div>
              </div>
              {salaryDraft <= 0 && (
                <p className="text-xs text-muted-foreground">
                  Informe o salário do ciclo acima para calcular a meta em %.
                </p>
              )}

              <div>
                <div className="flex min-h-8 items-center justify-between gap-2">
                  <label className="text-xs font-medium text-muted-foreground" htmlFor={`invested-amount-${cycleId}`}>
                    Investido no ciclo (R$)
                  </label>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => setInvestedDraft(invGoal)}
                    className="min-h-11 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold text-investment transition-colors hover:bg-investment/10 disabled:opacity-50 sm:min-h-8 sm:px-2"
                  >
                    Igual à meta
                  </button>
                </div>
                <CurrencyInput
                  id={`invested-amount-${cycleId}`}
                  value={investedDraft}
                  onChange={setInvestedDraft}
                  className="mt-1.5 h-11 text-sm"
                  disabled={readOnly}
                />
              </div>

              {investmentPreview.investmentIncrement > 0 && (
                <div className="space-y-1.5 rounded-xl border border-investment/25 bg-investment/5 px-3.5 py-2.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>Meta-base</span>
                    <span className="font-medium text-foreground">{formatCurrency(investmentBaseDraft)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>(+) Rendas extras para investimento</span>
                    <span className="font-medium text-investment">+ {formatCurrency(investmentPreview.investmentIncrement)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-investment/20 pt-1.5 font-semibold text-foreground">
                    <span>(=) Meta total</span>
                    <span className="text-investment">{formatCurrency(invGoal)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="rounded-xl bg-secondary/50 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Disponível para investir (após gastos)</span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      availableToInvest >= invGoal
                        ? 'text-success'
                        : availableToInvest >= 0
                          ? 'text-warning'
                          : 'text-destructive'
                    }`}
                  >
                    {formatCurrency(availableToInvest)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Atingimento da meta</span>
                  <span className="font-bold tabular-nums">{invGoal > 0 ? `${invPct}% da meta` : 'Sem meta'}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Atingimento da meta de investimento"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.max(0, invPct))}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-foreground/10"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      invDiff > 0 ? 'bg-success' : invDiff === 0 ? 'bg-investment' : 'bg-warning'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, invPct))}%` }}
                  />
                </div>
                <p
                  className={`text-xs font-medium tabular-nums ${
                    invGoal <= 0 || investedDraft <= 0
                      ? 'text-muted-foreground'
                      : invDiff > 0
                        ? 'text-success'
                        : invDiff === 0
                          ? 'text-investment'
                          : 'text-warning'
                  }`}
                >
                  {invGoal <= 0
                    ? 'Defina uma meta para acompanhar o atingimento.'
                    : investedDraft <= 0
                      ? 'Informe o valor aplicado no fim do ciclo ou clique em "Igual à meta".'
                      : invDiff > 0
                        ? `Investimento extra: ${formatCurrency(invDiff)} acima da meta!`
                        : invDiff === 0
                          ? 'Meta exata de investimento atingida.'
                          : `Faltam ${formatCurrency(Math.abs(invDiff))} para atingir a meta.`}
                </p>
              </div>
            </div>
          </div>

          <CardSaveFooter
            dirty={investmentDirty}
            readOnly={readOnly}
            errorMessage={investmentError}
            onSave={handleSaveInvestment}
            onCancel={handleCancelInvestment}
          />
        </div>
      </div>

      {/* Card: Distribuição do orçamento com barra segmentada + Resumo do fluxo da renda */}
      <div data-tour="distribution-card" className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Target className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Distribuição do orçamento</h2>
              <p className="text-xs text-muted-foreground">
                Limite principal de despesas: <strong className="text-foreground tabular-nums">{formatCurrency(derived.mainExpenseGoal)}</strong> · Salário + extras para o saldo − meta-base de investimento
              </p>
            </div>
          </div>
          <span
            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
              distributionOver100
                ? 'bg-destructive/10 text-destructive'
                : derived.mainExpenseGoal <= 0
                  ? 'bg-secondary text-muted-foreground'
                  : 'bg-primary/10 text-primary'
            }`}
          >
            {distributionOver100
              ? `${editablePercentSum}% (excede 100%)`
              : derived.mainExpenseGoal <= 0
                ? 'Aguardando renda'
                : `${totalPercent}% alocado`}
          </span>
        </div>

        {/* Barra Visual Segmentada */}
        <div className="mb-5 space-y-2">
          <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-foreground/10" role="img" aria-label="Distribuição percentual do orçamento por grupo">
            {(derived.mainExpenseGoal > 0 || editablePercentSum > 0) && visibleGroups.map(group => {
              const pct = Math.max(0, subgoals[group.id]?.percent ?? 0);
              if (pct <= 0) return null;
              const styles = getGroupColorStyles(group.color);
              return (
                <div
                  key={group.id}
                  title={`${group.name}: ${pct}%`}
                  className={`h-full transition-all ${styles.dotClass}`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {visibleGroups.map(group => {
              const styles = getGroupColorStyles(group.color);
              return (
                <span key={group.id} className="inline-flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${styles.dotClass}`} />
                  {group.name} ({Math.max(0, subgoals[group.id]?.percent ?? 0)}%)
                </span>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* Esquerda: Tabela de % e R$ */}
          <div className="space-y-3">
            {derived.mainExpenseGoal <= 0 && (
              <p className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                Defina o salário do ciclo (ou adicione uma renda extra para o saldo) para distribuir por valor em R$. Enquanto isso, você já pode pré-configurar os percentuais (%).
              </p>
            )}
            <div className="hidden gap-3 border-b border-border pb-2 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[minmax(0,1.2fr)_7.5rem_9.5rem]">
              <span>Grupo</span>
              <span className="text-right">Percentual (%)</span>
              <span className="text-right">Limite no ciclo (R$)</span>
            </div>
            {editableGroups.map(group => {
              const styles = getGroupColorStyles(group.color);
              const pct = distributionDraft[group.id] ?? 0;
              const amt = subgoals[group.id]?.amount ?? 0;
              const pctInputId = `dist-pct-${cycleId}-${group.id}`;
              const amtInputId = `dist-amt-${cycleId}-${group.id}`;
              return (
                <div
                  key={group.id}
                  className="grid grid-cols-1 items-center gap-2 rounded-xl border border-border p-3 sm:grid-cols-[minmax(0,1.2fr)_7.5rem_9.5rem] sm:gap-3 sm:rounded-none sm:border-0 sm:p-0"
                >
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    <span className={`h-2 w-2 rounded-full ${styles.dotClass}`} />
                    <span>{group.name}</span>
                    {!group.active && (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        Inativo
                      </span>
                    )}
                  </span>
                  <div className="grid grid-cols-1 items-end gap-2.5 min-[360px]:grid-cols-2 sm:contents">
                    <div>
                      <label htmlFor={pctInputId} className="mb-1 block whitespace-nowrap text-xs text-muted-foreground sm:hidden">
                        Percentual (%)
                      </label>
                      <PercentInput
                        id={pctInputId}
                        value={pct}
                        disabled={readOnly}
                        ariaLabel={`Percentual de ${group.name}`}
                        onCommit={val =>
                          setDistributionDraft(prev => ({ ...prev, [group.id]: roundMoney(val) }))
                        }
                      />
                    </div>
                    <div>
                      <label htmlFor={amtInputId} className="mb-1 block whitespace-nowrap text-xs text-muted-foreground sm:hidden">
                        Limite (R$)
                      </label>
                      <DistributionAmountInput
                        id={amtInputId}
                        value={amt}
                        disabled={readOnly || derived.mainExpenseGoal <= 0}
                        ariaLabel={`Limite em reais de ${group.name}`}
                        onCommit={amount => {
                          if (derived.mainExpenseGoal <= 0) return;
                          const nextPct = roundMoney((amount / derived.mainExpenseGoal) * 100);
                          setDistributionDraft(prev => ({ ...prev, [group.id]: nextPct }));
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="grid grid-cols-1 items-center gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(0,1.2fr)_7.5rem_9.5rem] sm:gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className={`h-2 w-2 rounded-full ${getGroupColorStyles(residualGroup?.color ?? 'emerald').dotClass}`} />
                  {residualGroup?.name ?? 'Gastos diários'}
                </span>
                <span className="whitespace-nowrap rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                  Residual automático
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-medium text-muted-foreground tabular-nums sm:justify-end">
                <span className="text-xs sm:hidden">Percentual:</span>
                <span>{Math.max(0, subgoals.diarias?.percent ?? 0)}%</span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold tabular-nums sm:justify-end">
                <span className="text-xs font-normal text-muted-foreground sm:hidden">Limite no ciclo:</span>
                <span>{formatCurrency(Math.max(0, subgoals.diarias?.amount ?? 0))}</span>
              </div>
            </div>
          </div>

          {/* Direita: Resumo do fluxo da renda */}
          <aside className="space-y-4 rounded-2xl border border-border bg-secondary/40 p-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Resumo do fluxo da renda</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Como o limite de despesas é formado (Gastos diários recebe o restante)
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Salário do ciclo</span>
                <span className="whitespace-nowrap font-semibold tabular-nums">{formatCurrency(planning.plannedSalary)}</span>
              </div>
              {derived.extraIncomeToBalanceTotal > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">(+) Rendas extras para o saldo</span>
                  <span className="whitespace-nowrap font-semibold text-success tabular-nums">+ {formatCurrency(derived.extraIncomeToBalanceTotal)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">(-) Meta-base de investimento</span>
                <span className="whitespace-nowrap font-semibold text-investment tabular-nums">- {formatCurrency(planning.investmentBaseGoal)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <span className="font-semibold text-foreground">(=) Limite de despesas</span>
                <span className="whitespace-nowrap text-sm font-bold tabular-nums">{formatCurrency(derived.mainExpenseGoal)}</span>
              </div>
              {derived.investmentIncrement > 0 && (
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">(+) Rendas extras p/ investimento</span>
                    <span className="whitespace-nowrap font-semibold text-investment tabular-nums">+ {formatCurrency(derived.investmentIncrement)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">Meta total de investimento</span>
                    <span className="whitespace-nowrap font-bold text-investment tabular-nums">{formatCurrency(derived.totalInvestmentGoal)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3">
              <div className="flex flex-wrap justify-between gap-2 text-xs font-medium">
                <span className="whitespace-nowrap text-investment tabular-nums">{incomeInvestPct}% investimento</span>
                <span className="whitespace-nowrap text-muted-foreground tabular-nums">{incomeExpensePct}% despesas</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-border">
                <div className="h-full bg-investment transition-all" style={{ width: `${incomeInvestPct}%` }} />
                <div className="h-full bg-primary transition-all" style={{ width: `${incomeExpensePct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">Média prevista em Gastos diários ({totalDays} dias)</p>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-base font-bold tabular-nums">
                  {formatCurrency(dailyAvg)} <span className="text-xs font-normal text-muted-foreground">/ dia</span>
                </p>
                <p className="text-sm font-semibold text-muted-foreground tabular-nums">
                  {formatCurrency(weeklyAvg)} <span className="text-xs font-normal">/ semana</span>
                </p>
              </div>
            </div>
          </aside>
        </div>

        <CardSaveFooter
          dirty={distributionDirty}
          readOnly={readOnly}
          errorMessage={distributionError}
          onSave={handleSaveDistribution}
          onCancel={handleCancelDistribution}
        />
      </div>

      {/* Card opcional recolhível: Conferência de fechamento (DEC-014, oculto por padrão) */}
      {closingCheckEnabled && (() => {
        const expectedBalance = closingSummary?.expectedClosingBalance ?? 0;
        const hasSavedActual = planning.actualClosingBalance !== undefined;
        const liveActual = closingTouched ? closingDraft : planning.actualClosingBalance;
        const diff = liveActual !== undefined ? roundMoney(liveActual - expectedBalance) : null;
        const canSaveClosing =
          !readOnly &&
          closingTouched &&
          (!hasSavedActual || roundMoney(closingDraft) !== roundMoney(planning.actualClosingBalance ?? 0));
        const canClearClosing = !readOnly && (hasSavedActual || closingTouched);

        return (
          <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-card">
            <button
              type="button"
              aria-expanded={closingExpanded}
              onClick={() => setClosingExpanded(prev => !prev)}
              className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                  <Scale className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-foreground">Conferência de fechamento</h2>
                  <p className="text-xs text-muted-foreground">
                    Compare o saldo esperado no app com o valor real da sua conta
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-foreground tabular-nums sm:inline-flex">
                  Esperado: {formatCurrency(expectedBalance)}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${closingExpanded ? 'rotate-180' : ''}`}
                />
              </div>
            </button>

            {closingExpanded && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                <div className="space-y-2 rounded-xl bg-secondary/45 p-3.5 text-xs tabular-nums">
                  {closingSummary && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                      <span>Renda total: <strong className="text-foreground">{formatCurrency(closingSummary.income)}</strong></span>
                      <span>− Despesas: <strong className="text-foreground">{formatCurrency(closingSummary.expenses)}</strong></span>
                      <span>− Investido registrado: <strong className="text-foreground">{formatCurrency(derived.investedAmount)}</strong></span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                    <span className="font-medium text-muted-foreground">Saldo esperado no app</span>
                    <span className="text-sm font-bold text-foreground">{formatCurrency(expectedBalance)}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Label htmlFor={`closing-actual-${cycleId}`}>Valor real na conta</Label>
                    <CurrencyInput
                      id={`closing-actual-${cycleId}`}
                      value={closingDraft}
                      disabled={readOnly}
                      onChange={value => {
                        setClosingDraft(value);
                        setClosingTouched(true);
                      }}
                      className="h-11 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!canClearClosing}
                      onClick={() => {
                        if (mutate(plan => setActualClosingBalance(plan, undefined))) {
                          setClosingDraft(0);
                          setClosingTouched(false);
                          toast.success('Conferência de fechamento limpa.');
                        }
                      }}
                      className="h-11 flex-1 sm:h-11 sm:flex-initial"
                    >
                      Limpar
                    </Button>
                    <Button
                      type="button"
                      disabled={!canSaveClosing}
                      onClick={() => {
                        if (mutate(plan => setActualClosingBalance(plan, closingDraft))) {
                          setClosingTouched(false);
                          toast.success('Conferência de fechamento salva.');
                        }
                      }}
                      className="h-11 flex-1 gap-1.5 sm:h-11 sm:flex-initial"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Salvar
                    </Button>
                  </div>
                </div>

                {diff !== null && (
                  <div
                    role="status"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium tabular-nums ${
                      Math.abs(diff) < 0.005
                        ? 'border-success/30 bg-success/10 text-success'
                        : diff < 0
                          ? 'border-warning/30 bg-warning/10 text-warning'
                          : 'border-primary/30 bg-primary/10 text-primary'
                    }`}
                  >
                    {Math.abs(diff) < 0.005
                      ? 'Valores batendo! O saldo da conta coincide com o esperado no app.'
                      : diff < 0
                        ? `Faltam ${formatCurrency(Math.abs(diff))} — verifique lançamentos não registrados.`
                        : `Sobram ${formatCurrency(diff)} em relação ao esperado no app.`}
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  Lembrete: compras no cartão de crédito entram no ciclo quando lançadas, antes do pagamento da fatura.
                </p>
              </div>
            )}
          </div>
        );
      })()}

      {/* Modal: Nova / Editar renda extra */}
      <Dialog open={extraEditor !== null} onOpenChange={open => { if (!open) setExtraEditor(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto p-4 sm:p-6" onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{extraEditor?.id ? 'Editar renda extra' : 'Nova renda extra'}</DialogTitle>
            <DialogDescription>
              Escolha como distribuir a entrada entre o orçamento de gastos do ciclo e a meta de investimentos.
            </DialogDescription>
          </DialogHeader>
          {extraEditor && (() => {
            const modalSplit = extraIncomeSplit({
              amount: extraEditor.amount,
              investmentPercent:
                extraEditor.allocationMode === 'balance'
                  ? 0
                  : extraEditor.allocationMode === 'investment'
                    ? 100
                    : extraEditor.investmentPercent,
            });
            return (
            <form className="finance-form" onSubmit={handleSaveExtraModal}>
              <div className="form-wide">
                <Label htmlFor="extra-income-description">Descrição</Label>
                <Input
                  id="extra-income-description"
                  required
                  placeholder="Ex.: Freelance, 13º, Venda"
                  value={extraEditor.description}
                  onChange={e => setExtraEditor({ ...extraEditor, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="extra-income-amount">Valor recebido</Label>
                <CurrencyInput
                  id="extra-income-amount"
                  required
                  value={extraEditor.amount}
                  onChange={amount => setExtraEditor({ ...extraEditor, amount })}
                />
              </div>
              <div>
                <Label htmlFor="extra-income-date">Data do recebimento</Label>
                <Input
                  id="extra-income-date"
                  type="date"
                  value={extraEditor.date}
                  onChange={e => setExtraEditor({ ...extraEditor, date: e.target.value })}
                />
              </div>
              <div className="form-wide space-y-2.5">
                <Label id="extra-income-destination-label">Destino desta renda extra</Label>
                <div
                  role="radiogroup"
                  aria-labelledby="extra-income-destination-label"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                >
                  {([
                    ['balance', '100% Orçamento de gastos', 'Soma ao saldo e ao limite'],
                    ['investment', '100% Investimentos', 'Soma só à meta de investimento'],
                    ['split', 'Dividir (%)', 'Parte para gastos e investir'],
                  ] as const).map(([modeKey, title, hint]) => {
                    const active = extraEditor.allocationMode === modeKey;
                    return (
                      <button
                        key={modeKey}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          setExtraEditor({
                            ...extraEditor,
                            allocationMode: modeKey,
                            investmentPercent:
                              modeKey === 'balance'
                                ? 0
                                : modeKey === 'investment'
                                  ? 100
                                  : extraEditor.investmentPercent > 0 && extraEditor.investmentPercent < 100
                                    ? extraEditor.investmentPercent
                                    : 30,
                          })
                        }
                        className={`min-h-11 rounded-xl border p-2.5 text-left transition-colors ${
                          active
                            ? modeKey === 'investment'
                              ? 'border-investment bg-investment/10 text-investment'
                              : 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span className="block text-xs font-semibold text-foreground">{title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
                      </button>
                    );
                  })}
                </div>
                {extraEditor.allocationMode === 'split' && (
                  <div className="space-y-2.5 rounded-xl border border-border bg-secondary/30 p-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="extra-split-balance-pct" className="text-xs">
                          % para gastos
                        </Label>
                        <PercentInput
                          id="extra-split-balance-pct"
                          ariaLabel="Porcentagem para orçamento de gastos"
                          value={roundMoney(100 - extraEditor.investmentPercent)}
                          onCommit={next => {
                            const clampedBalance = Math.min(100, Math.max(0, roundMoney(next)));
                            setExtraEditor(prev =>
                              prev
                                ? { ...prev, investmentPercent: roundMoney(100 - clampedBalance) }
                                : null
                            );
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="extra-split-invest-pct" className="text-xs">
                          % para investimento
                        </Label>
                        <PercentInput
                          id="extra-split-invest-pct"
                          ariaLabel="Porcentagem para meta de investimentos"
                          value={extraEditor.investmentPercent}
                          onCommit={next => {
                            const clampedInvest = Math.min(100, Math.max(0, roundMoney(next)));
                            setExtraEditor(prev =>
                              prev ? { ...prev, investmentPercent: clampedInvest } : null
                            );
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                      <span className="text-muted-foreground tabular-nums">
                        Gastos:{' '}
                        <strong className="font-semibold text-foreground">
                          {formatCurrency(modalSplit.balanceAmount)}
                        </strong>
                      </span>
                      <span className="text-investment tabular-nums">
                        Investimentos:{' '}
                        <strong className="font-semibold">
                          {formatCurrency(modalSplit.investmentAmount)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter className="form-actions">
                <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setExtraEditor(null)}>
                  Cancelar
                </Button>
                <Button type="submit" className="h-11 sm:h-10" disabled={readOnly}>
                  Salvar renda extra
                </Button>
              </DialogFooter>
            </form>
            );
          })()}
        </DialogContent>
      </Dialog>
    </section>
  );
}
