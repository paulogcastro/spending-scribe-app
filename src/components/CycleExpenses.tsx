import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Repeat2, CreditCard, PieChart, Receipt, FastForward, Upload, CheckCircle2, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import type { useExpenseDomain } from '@/hooks/useExpenseDomain';
import {
  addManualExpense,
  cancelCommitmentFromCycle,
  getBudgetGroupsMap,
  getOrderedBudgetGroups,
  isExpenseNatureCompatible,
  plannedCommitments,
  removeCommitmentOccurrenceInCycle,
  removeManualExpense,
  setRecurringOccurrencePaid,
  updateCommitmentFromCycle,
  updateCommitmentOccurrenceInCycle,
  type BudgetGroupRecord,
  type ExpenseOccurrence,
  type ManualExpenseGroup,
} from '@/lib/expenseDomain';
import { formatCurrency, formatDate } from '@/lib/format';
import { BudgetProgressBar } from '@/components/BudgetProgressBar';
import { CycleCommitments } from '@/components/CycleCommitments';
import { CycleCategoryReportDialog } from '@/components/CycleCategoryReportDialog';
import { CycleCsvImportDialog } from '@/components/CycleCsvImportDialog';
import { getGroupColorStyles, getGroupIcon } from '@/components/budgetGroupStyles';
import { cycleDayFromId, getFinancialCycle } from '@/lib/financialCycles';

interface CommitmentEditState {
  item: ExpenseOccurrence;
  scope: 'single' | 'future';
  group: string;
  description: string;
  amount: number;
  categoryId: string;
  paymentMethodId: string;
  note: string;
  totalInstallmentsText: string;
}

export function CycleExpenses({
  cycleId,
  periodLabel,
  domain,
  subgoals,
  diariasOverrun,
  onAdd,
  onEdit,
}: {
  cycleId: string;
  periodLabel: string;
  domain: ReturnType<typeof useExpenseDomain>;
  subgoals?: Record<string, { percent: number; amount: number }>;
  diariasOverrun?: { discount: number; effectiveGoal: number; remaining: number };
  onAdd: (group: ManualExpenseGroup) => void;
  onEdit: (item: ExpenseOccurrence) => void;
}) {
  const [pendingManual, setPendingManual] = useState<ExpenseOccurrence | null>(null);
  const [pendingCommitmentDelete, setPendingCommitmentDelete] = useState<ExpenseOccurrence | null>(null);
  const [commitmentEdit, setCommitmentEdit] = useState<CommitmentEditState | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const [commitmentsOpen, setCommitmentsOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [initialAnticipateId, setInitialAnticipateId] = useState<string | null>(null);

  const todayCycle = getFinancialCycle(new Date(), cycleDayFromId(cycleId)).id;
  const realized = domain.state.cycles[cycleId] ?? [];
  const projected = cycleId > todayCycle
    ? plannedCommitments(domain.state, cycleId).filter(item => !realized.some(value => value.definitionId === item.definitionId))
    : [];
  const allItems = [...realized, ...projected];

  const groupsMap = getBudgetGroupsMap(domain.state);
  const activeOrdered = getOrderedBudgetGroups(domain.state);
  const inactiveWithItems: BudgetGroupRecord[] = Object.values(groupsMap).filter(
    g => !g.active && allItems.some(item => item.group === g.id)
  );
  const visibleGroups = [...activeOrdered, ...inactiveWithItems];

  const openCommitmentEdit = (item: ExpenseOccurrence) => {
    setCommitmentEdit({
      item,
      scope: 'single',
      group: item.group,
      description: item.description,
      amount: item.amount,
      categoryId: item.categoryId,
      paymentMethodId: item.paymentMethodId,
      note: item.note ?? '',
      totalInstallmentsText: String(item.installment?.total ?? 1),
    });
  };

  return (
    <section aria-label="Despesas do ciclo" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Lançamentos do ciclo</h2>
          <p className="text-xs text-muted-foreground">{periodLabel}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <Button variant="outline" className="h-11 w-full whitespace-nowrap px-2 text-xs sm:w-auto sm:px-3 sm:text-sm" onClick={() => setChartOpen(true)}>
            <PieChart className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5" />
            <span>Relatório</span>
          </Button>
          <Button variant="outline" className="h-11 w-full whitespace-nowrap px-2 text-xs sm:w-auto sm:px-3 sm:text-sm" onClick={() => setCommitmentsOpen(true)}>
            <Repeat2 className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5" />
            <span>Compromissos</span>
          </Button>
          <Button
            variant="outline"
            disabled={domain.readOnly}
            className="col-span-2 h-11 w-full whitespace-nowrap px-2 text-xs sm:col-span-1 sm:w-auto sm:px-3 sm:text-sm"
            onClick={() => setCsvImportOpen(true)}
          >
            <Upload className="mr-1 h-4 w-4 shrink-0 sm:mr-1.5" />
            <span>Importar CSV</span>
          </Button>
        </div>
      </div>

      {domain.readOnly && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Não foi possível recuperar as despesas. Os dados originais foram preservados; alterações estão suspensas.
        </div>
      )}

      {/* Cards por Grupo Orçamentário (dinâmicos e ordenados conforme Configurações) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visibleGroups.map((groupRecord, index) => {
          const Icon = getGroupIcon(groupRecord.icon);
          const styles = getGroupColorStyles(groupRecord.color);
          const items = allItems
            .filter(item => item.group === groupRecord.id)
            .sort((a, b) => b.date.localeCompare(a.date));
          const total = realized.filter(item => item.group === groupRecord.id).reduce((sum, value) => sum + value.amount, 0);
          const forecast = projected.filter(item => item.group === groupRecord.id).reduce((sum, value) => sum + value.amount, 0);
          const plannedGoal = subgoals?.[groupRecord.id]?.amount ?? 0;
          const hasDiariasDiscount = groupRecord.id === 'diarias' && (diariasOverrun?.discount ?? 0) > 0;
          const groupGoal = hasDiariasDiscount ? diariasOverrun!.effectiveGoal : plannedGoal;
          const groupPercent = subgoals?.[groupRecord.id]?.percent ?? 0;
          const isForceExceeded = hasDiariasDiscount && groupGoal === 0;
          const groupConsumedPercent = isForceExceeded
            ? 100
            : groupGoal > 0
              ? Math.round((total / groupGoal) * 100)
              : 0;
          const groupRemaining = hasDiariasDiscount ? diariasOverrun!.remaining : groupGoal - total;
          const isOverGroupGoal = isForceExceeded || (groupGoal > 0 && total > groupGoal);
          const isNearGroupGoal = !isOverGroupGoal && groupGoal > 0 && groupConsumedPercent >= 85;
          const isOddLast = visibleGroups.length % 2 === 1 && index === visibleGroups.length - 1;

          return (
            <section
              key={groupRecord.id}
              aria-label={`${groupRecord.name} do ciclo`}
              className={`overflow-hidden rounded-2xl border shadow-card transition-shadow hover:shadow-card-hover ${styles.cardClass} ${isOddLast ? 'lg:col-span-2' : ''}`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-3.5 sm:items-center sm:px-5 sm:py-4 lg:min-h-[6.5rem]">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm sm:h-10 sm:w-10 ${styles.badgeClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold">{groupRecord.name}</h3>
                      {plannedGoal > 0 && (
                        <span
                          title="Fatia do orçamento configurada no Planejamento"
                          className="shrink-0 whitespace-nowrap rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums"
                        >
                          {groupPercent}% do orçamento
                        </span>
                      )}
                      {!groupRecord.active && (
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">Inativo</span>
                      )}
                      {forecast > 0 && (
                        <span className="rounded-full bg-card/80 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                          Previsto: {formatCurrency(forecast)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {(groupGoal > 0 || isForceExceeded) && (
                        <>
                          <BudgetProgressBar
                            goal={groupGoal}
                            actual={total}
                            forceExceeded={isForceExceeded}
                            ariaLabel={`Uso da meta de ${groupRecord.name}`}
                            className="h-1.5 w-24 shrink-0"
                          />
                          <span
                            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                              isOverGroupGoal
                                ? 'bg-destructive/10 text-destructive'
                                : isNearGroupGoal
                                  ? 'bg-warning/15 text-warning'
                                  : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {isForceExceeded ? 'Excedido' : `${groupConsumedPercent}% usado`}
                          </span>
                        </>
                      )}
                      <span className={`text-xs tabular-nums ${isOverGroupGoal ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
                        <strong className="font-semibold text-foreground">{formatCurrency(total)}</strong>
                        {groupGoal > 0 || isForceExceeded
                          ? ` de ${formatCurrency(groupGoal)} · ${groupRemaining >= 0 ? `Restam ${formatCurrency(groupRemaining)}` : `Excedeu ${formatCurrency(Math.abs(groupRemaining))}`}`
                          : ' realizado'}
                      </span>
                    </div>
                    {hasDiariasDiscount && (
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                        Planejado {formatCurrency(plannedGoal)} · −{formatCurrency(diariasOverrun!.discount)} de estouros em outros grupos
                      </p>
                    )}
                  </div>
                </div>

                {groupRecord.active && (
                  <Button
                    variant="outline"
                    className="h-11 w-11 shrink-0 bg-card/85 px-0 hover:bg-card sm:w-auto sm:px-3"
                    disabled={domain.readOnly}
                    onClick={() => onAdd(groupRecord.id)}
                    aria-label={`Adicionar despesa em ${groupRecord.name}`}
                  >
                    <Plus className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Adicionar</span>
                  </Button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground sm:px-5">
                  Nenhum lançamento registrado em <strong className="font-medium text-foreground">{groupRecord.name}</strong> neste ciclo.
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {items.map(item => {
                    const isProjected = projected.includes(item);
                    const categoryName = domain.state.categories[item.categoryId]?.name;
                    const paymentName = domain.state.paymentMethods[item.paymentMethodId]?.name;
                    return (
                      <li key={item.id} className="flex flex-col gap-2.5 px-4 py-3 transition-colors hover:bg-card/50 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <p className="break-words text-sm font-semibold">{item.description}</p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                item.nature === 'avulso'
                                  ? 'bg-secondary/90 text-muted-foreground'
                                  : 'bg-primary/10 text-primary'
                              }`}
                            >
                              {item.nature === 'recorrente' ? (
                                <Repeat2 className="h-3 w-3" />
                              ) : item.nature === 'parcelado' ? (
                                <CreditCard className="h-3 w-3" />
                              ) : (
                                <Receipt className="h-3 w-3" />
                              )}
                              {item.installment
                                ? `Parcela ${item.installment.number}/${item.installment.total}`
                                : item.nature === 'recorrente'
                                  ? 'Recorrente'
                                  : 'Avulso'}
                            </span>
                            {item.nature === 'parcelado' &&
                              item.installment &&
                              item.installment.total > 1 &&
                              item.installment.number === item.installment.total && (
                                <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                                  Última parcela
                                </span>
                              )}
                            {isProjected && (
                              <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                                Previsto
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="tabular-nums">{formatDate(item.date)} {item.date.slice(0, 4)}</span>
                            {categoryName && (
                              <span className="rounded-md bg-card/90 px-1.5 py-0.5 font-medium text-foreground">
                                {categoryName}
                              </span>
                            )}
                            {paymentName && (
                              <span className="rounded-md bg-secondary/80 px-1.5 py-0.5">
                                {paymentName}
                              </span>
                            )}
                          </div>

                          {item.note && (
                            <p className="break-words text-xs text-muted-foreground">{item.note}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                          <span className={`text-sm font-bold tabular-nums sm:mr-1 ${isProjected ? 'text-muted-foreground' : 'text-foreground'}`}>
                            {formatCurrency(item.amount)}
                          </span>
                          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                            {!isProjected && item.nature === 'recorrente' && (
                              <button
                                type="button"
                                aria-pressed={Boolean(item.paid)}
                                disabled={domain.readOnly}
                                aria-label={
                                  item.paid
                                    ? `Marcar ${item.description} como não paga`
                                    : `Marcar ${item.description} como paga`
                                }
                                onClick={() => {
                                  const nextPaid = !item.paid;
                                  if (domain.mutate(state => setRecurringOccurrencePaid(state, cycleId, item.id, nextPaid))) {
                                    toast.success(nextPaid ? 'Recorrência marcada como paga.' : 'Recorrência marcada como não paga.');
                                  }
                                }}
                                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 sm:min-h-9 sm:px-2.5 ${
                                  item.paid
                                    ? 'border-success/40 bg-success/15 text-success hover:bg-success/20'
                                    : 'border-border bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground'
                                }`}
                              >
                                {item.paid ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <Circle className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span>{item.paid ? 'Paga' : 'Não paga'}</span>
                              </button>
                            )}
                            {!isProjected && item.nature === 'parcelado' && item.definitionId && item.installment && item.installment.number < item.installment.total && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-11 w-11 text-primary"
                                title="Antecipar ou quitar parcelas"
                                aria-label={`Antecipar parcelas de ${item.description}`}
                                disabled={domain.readOnly}
                                onClick={() => {
                                  setInitialAnticipateId(item.definitionId!);
                                }}
                              >
                                <FastForward className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11"
                              title={`Editar ${item.description}`}
                              aria-label={`Editar despesa ${item.description}`}
                              disabled={domain.readOnly || isProjected}
                              onClick={() => {
                                if (item.nature === 'avulso') onEdit(item);
                                else openCommitmentEdit(item);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11"
                              title={`Excluir ${item.description}`}
                              aria-label={`Excluir despesa ${item.description}`}
                              disabled={domain.readOnly || isProjected}
                              onClick={() => {
                                if (item.nature === 'avulso') setPendingManual(item);
                                else setPendingCommitmentDelete(item);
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
            </section>
          );
        })}
      </div>

      <CycleCategoryReportDialog
        open={chartOpen}
        onOpenChange={setChartOpen}
        cycleId={cycleId}
        periodLabel={periodLabel}
        domainState={domain.state}
      />

      {/* Modal: Gerenciar Recorrências e Parcelamentos */}
      <Dialog open={commitmentsOpen} onOpenChange={setCommitmentsOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Recorrências e parcelamentos</DialogTitle>
            <DialogDescription>
              Cadastre novos compromissos, ajuste valores futuros, suspenda ou consulte a previsão dos próximos 12 ciclos.
            </DialogDescription>
          </DialogHeader>
          <CycleCommitments domain={domain} cycleId={cycleId} />
        </DialogContent>
      </Dialog>

      {/* Antecipação direta a partir do card parcelado (sem modal empilhado) */}
      {initialAnticipateId && (
        <CycleCommitments
          domain={domain}
          cycleId={cycleId}
          initialAnticipateId={initialAnticipateId}
          onCloseStandaloneAnticipate={() => setInitialAnticipateId(null)}
        />
      )}

      {/* Modal: Editar Recorrente ou Parcelado com escolha de escopo */}
      <Dialog open={commitmentEdit !== null} onOpenChange={open => { if (!open) setCommitmentEdit(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Editar {commitmentEdit?.item.nature === 'parcelado' ? 'parcelamento' : 'recorrência'}
            </DialogTitle>
            <DialogDescription>
              {commitmentEdit?.item.description} · {periodLabel}
            </DialogDescription>
          </DialogHeader>
          {commitmentEdit && (
            <form
              className="space-y-4"
              onSubmit={event => {
                event.preventDefault();
                const { item, scope, group, description, amount, categoryId, paymentMethodId, note, totalInstallmentsText } = commitmentEdit;
                const parsedTotal = Number(totalInstallmentsText);
                const totalChanged = item.nature === 'parcelado' && item.installment && parsedTotal !== item.installment.total;
                const groupChanged = scope === 'future' && group !== item.group;
                const updates = {
                  description,
                  amount,
                  categoryId,
                  paymentMethodId,
                  note: note || undefined,
                  ...(groupChanged ? { group } : {}),
                  ...(totalChanged ? { totalInstallments: parsedTotal } : {}),
                };
                const ok = domain.mutate(state => {
                  if ((scope === 'single' && !totalChanged) || !item.definitionId) {
                    return updateCommitmentOccurrenceInCycle(state, cycleId, item.id, updates);
                  }
                  const kind = item.nature === 'parcelado' ? 'parcelado' : 'recorrente';
                  return updateCommitmentFromCycle(state, kind, item.definitionId, cycleId, updates);
                });
                if (ok) {
                  toast.success('Alteração salva.');
                  setCommitmentEdit(null);
                }
              }}
            >
              <div className="space-y-2">
                <Label id="edit-comm-scope-label">Aplicar alteração em</Label>
                <div role="radiogroup" aria-labelledby="edit-comm-scope-label" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={commitmentEdit.scope === 'single'}
                    onClick={() =>
                      setCommitmentEdit({
                        ...commitmentEdit,
                        scope: 'single',
                        group: commitmentEdit.item.group,
                        totalInstallmentsText: String(commitmentEdit.item.installment?.total ?? 1),
                      })
                    }
                    className={`min-h-11 rounded-xl border p-3 text-left text-xs transition ${
                      commitmentEdit.scope === 'single'
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border bg-secondary/40 text-muted-foreground'
                    }`}
                  >
                    Apenas neste ciclo
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={commitmentEdit.scope === 'future'}
                    onClick={() => setCommitmentEdit({ ...commitmentEdit, scope: 'future' })}
                    className={`min-h-11 rounded-xl border p-3 text-left text-xs transition ${
                      commitmentEdit.scope === 'future'
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border bg-secondary/40 text-muted-foreground'
                    }`}
                  >
                    {commitmentEdit.item.nature === 'parcelado'
                      ? 'Esta e as próximas parcelas'
                      : 'Este ciclo e os próximos'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-comm-desc">Descrição</Label>
                <Input
                  id="edit-comm-desc"
                  required
                  value={commitmentEdit.description}
                  onChange={e => setCommitmentEdit({ ...commitmentEdit, description: e.target.value })}
                />
              </div>

              <div className={commitmentEdit.item.nature === 'parcelado' && commitmentEdit.item.definitionId ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : ''}>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-comm-amount">
                    {commitmentEdit.item.nature === 'parcelado' ? 'Valor da parcela' : 'Valor'}
                  </Label>
                  <CurrencyInput
                    id="edit-comm-amount"
                    value={commitmentEdit.amount}
                    onChange={amount => setCommitmentEdit({ ...commitmentEdit, amount })}
                    required
                  />
                </div>

                {commitmentEdit.item.nature === 'parcelado' && commitmentEdit.item.definitionId && (
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-comm-total">Total de parcelas</Label>
                    <Input
                      id="edit-comm-total"
                      type="text"
                      inputMode="numeric"
                      required
                      disabled={commitmentEdit.scope !== 'future'}
                      value={commitmentEdit.totalInstallmentsText}
                      onFocus={e => e.currentTarget.select()}
                      onChange={e => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setCommitmentEdit({
                          ...commitmentEdit,
                          totalInstallmentsText: digits,
                        });
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      {commitmentEdit.scope === 'future'
                        ? `Parcela atual: ${commitmentEdit.item.installment?.number ?? 1}/${commitmentEdit.totalInstallmentsText || '?'} · Ajusta esta e as próximas.`
                        : "Para alterar o total de parcelas, selecione 'Esta e as próximas parcelas'."}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-comm-group">Grupo</Label>
                <Select
                  disabled={commitmentEdit.scope !== 'future' || !commitmentEdit.item.definitionId}
                  value={commitmentEdit.group}
                  onValueChange={group => setCommitmentEdit({ ...commitmentEdit, group })}
                >
                  <SelectTrigger id="edit-comm-group" aria-label="Grupo" className="h-11 sm:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {getOrderedBudgetGroups(domain.state, true)
                      .filter(
                        g =>
                          (g.active && g.allowedNatures.includes(commitmentEdit.item.nature)) ||
                          g.id === commitmentEdit.item.group
                      )
                      .map(g => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}{g.active ? '' : ' (inativo)'}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {commitmentEdit.scope !== 'future' && (
                  <p className="text-xs text-muted-foreground">
                    Para alterar o grupo, selecione &apos;{commitmentEdit.item.nature === 'parcelado' ? 'Esta e as próximas parcelas' : 'Este ciclo e os próximos'}&apos;.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-comm-cat">Categoria</Label>
                  <Select
                    value={commitmentEdit.categoryId}
                    onValueChange={categoryId => setCommitmentEdit({ ...commitmentEdit, categoryId })}
                  >
                    <SelectTrigger id="edit-comm-cat" aria-label="Categoria"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.values(domain.state.categories)
                        .filter(c => c.active || c.id === commitmentEdit.item.categoryId)
                        .map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (inativa)'}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-comm-pay">Forma de pagamento</Label>
                  <Select
                    value={commitmentEdit.paymentMethodId}
                    onValueChange={paymentMethodId => setCommitmentEdit({ ...commitmentEdit, paymentMethodId })}
                  >
                    <SelectTrigger id="edit-comm-pay" aria-label="Forma de pagamento"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.values(domain.state.paymentMethods)
                        .filter(p => p.active || p.id === commitmentEdit.item.paymentMethodId)
                        .map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}{p.active ? '' : ' (inativa)'}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-comm-note">Observação (opcional)</Label>
                <Input
                  id="edit-comm-note"
                  value={commitmentEdit.note}
                  onChange={e => setCommitmentEdit({ ...commitmentEdit, note: e.target.value })}
                />
              </div>

              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" onClick={() => setCommitmentEdit(null)}>Cancelar</Button>
                <Button type="submit" disabled={domain.readOnly}>Salvar alteração</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Excluir Recorrente ou Parcelado com escolha de escopo */}
      <Dialog open={pendingCommitmentDelete !== null} onOpenChange={open => { if (!open) setPendingCommitmentDelete(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Excluir {pendingCommitmentDelete?.nature === 'parcelado' ? 'parcelamento' : 'gasto recorrente'}?
            </DialogTitle>
            <DialogDescription>
              {pendingCommitmentDelete?.description} · {formatCurrency(pendingCommitmentDelete?.amount ?? 0)}. Escolha como deseja excluir:
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              disabled={domain.readOnly}
              onClick={() => {
                if (!pendingCommitmentDelete) return;
                if (domain.mutate(state => removeCommitmentOccurrenceInCycle(state, cycleId, pendingCommitmentDelete.id))) {
                  toast.success('Ocorrência excluída deste ciclo.');
                  setPendingCommitmentDelete(null);
                }
              }}
            >
              Excluir apenas deste ciclo
            </Button>
            <Button
              variant="destructive"
              disabled={domain.readOnly}
              onClick={() => {
                if (!pendingCommitmentDelete?.definitionId) return;
                const kind = pendingCommitmentDelete.nature === 'parcelado' ? 'parcelado' : 'recorrente';
                if (domain.mutate(state => cancelCommitmentFromCycle(state, kind, pendingCommitmentDelete.definitionId!, cycleId))) {
                  toast.success('Compromisso excluído a partir deste ciclo.');
                  setPendingCommitmentDelete(null);
                }
              }}
            >
              {pendingCommitmentDelete?.nature === 'parcelado'
                ? 'Excluir esta e todas as próximas parcelas'
                : 'Excluir deste ciclo e dos próximos'}
            </Button>
            <Button variant="ghost" onClick={() => setPendingCommitmentDelete(null)}>
              Cancelar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Excluir despesa avulsa */}
      <Dialog open={pendingManual !== null} onOpenChange={open => { if (!open) setPendingManual(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir despesa?</DialogTitle>
            <DialogDescription>{pendingManual?.description} · {formatCurrency(pendingManual?.amount ?? 0)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingManual(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              disabled={domain.readOnly}
              onClick={() => {
                if (!pendingManual) return;
                const snapshot = pendingManual;
                if (domain.mutate(state => removeManualExpense(state, cycleId, snapshot.id))) {
                  setPendingManual(null);
                  toast.success('Despesa excluída.', {
                    duration: 5000,
                    action: {
                      label: 'Desfazer',
                      onClick: () => {
                        domain.mutate(state =>
                          addManualExpense(state, cycleId, snapshot.group, {
                            description: snapshot.description,
                            amount: snapshot.amount,
                            categoryId: snapshot.categoryId,
                            paymentMethodId: snapshot.paymentMethodId,
                            date: snapshot.date,
                            note: snapshot.note ?? '',
                          })
                        );
                      },
                    },
                  });
                }
              }}
            >
              Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CycleCsvImportDialog
        open={csvImportOpen}
        onOpenChange={setCsvImportOpen}
        cycleId={cycleId}
        domain={domain}
      />
    </section>
  );
}