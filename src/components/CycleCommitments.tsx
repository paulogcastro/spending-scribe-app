import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Repeat2, CreditCard, Pencil, Pause, Play, CircleStop, FastForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencyInput } from '@/components/ui/currency-input';
import { CycleMonthSelect } from '@/components/CycleMonthSelect';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useExpenseDomain } from '@/hooks/useExpenseDomain';
import { addCommitment, anticipateInstallment, reviseCommitment, definitionAtCycle, commitmentStatus, futureChangeCycle, futureCommitmentCycles, installmentProgress, getBudgetGroupsMap, getOrderedBudgetGroups, isExpenseNatureCompatible, type CommitmentKind, type CommitmentInput, type CommitmentStatus, type CommitmentDefinition } from '@/lib/expenseDomain';
import { roundMoney } from '@/lib/cyclePlanning';
import { cycleDayFromId, getFinancialCycle, cycleStartDate } from '@/lib/financialCycles';
import { formatCurrency } from '@/lib/format';

const statusLabels = { ativa: 'Ativo', suspensa: 'Suspenso', concluida: 'Concluído' };
const statusFilterLabels = { ativa: 'Ativos', suspensa: 'Suspensos', concluida: 'Concluídos' };
const cycleLabel = (value: string) => cycleStartDate(value).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
interface Editor { kind: CommitmentKind; id?: string; input: CommitmentInput; totalAmount: number; lastEditedAmount: 'total' | 'installment'; oldCategory?: string; oldPayment?: string }
interface Pending { kind: CommitmentKind; id: string; description: string; status: CommitmentStatus }
interface AnticipationState {
  id: string;
  description: string;
  installmentAmount: number;
  remaining: number;
  count: number;
  countText: string;
  paidAmount: number;
  targetCycleId: string;
  note: string;
}

export function CycleCommitments({
  domain,
  cycleId,
  initialAnticipateId,
  onCloseStandaloneAnticipate,
}: {
  domain: ReturnType<typeof useExpenseDomain>;
  cycleId: string;
  initialAnticipateId?: string | null;
  onCloseStandaloneAnticipate?: () => void;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [anticipation, setAnticipation] = useState<AnticipationState | null>(null);
  const [filter, setFilter] = useState('todas');
  const startDay = cycleDayFromId(cycleId);
  const today = getFinancialCycle(new Date(), startDay).id;
  const effective = futureChangeCycle(cycleId, today);
  const groupsMap = getBudgetGroupsMap(domain.state);
  const orderedGroups = getOrderedBudgetGroups(domain.state);
  const isStandaloneAnticipate = Boolean(initialAnticipateId);

  useEffect(() => {
    if (!initialAnticipateId) {
      setAnticipation(null);
      return;
    }
    const original = domain.state.installmentDefinitions[initialAnticipateId];
    if (!original) return;
    const value = definitionAtCycle(original, effective);
    const state = commitmentStatus(original, effective);
    if (!('totalInstallments' in value) || state === 'concluida') return;
    const progress = installmentProgress(value, effective);
    if (progress.remaining <= 0) return;
    setAnticipation({
      id: original.id,
      description: value.description,
      installmentAmount: value.amount,
      remaining: progress.remaining,
      count: progress.remaining,
      countText: String(progress.remaining),
      paidAmount: roundMoney(value.amount * progress.remaining),
      targetCycleId: cycleId,
      note: '',
    });
  }, [initialAnticipateId, domain.state.installmentDefinitions, effective, cycleId]);

  const closeAnticipation = () => {
    setAnticipation(null);
    onCloseStandaloneAnticipate?.();
  };
  const definitions: { kind: CommitmentKind; original: CommitmentDefinition }[] = [
    ...Object.values(domain.state.recurringDefinitions).map(original => ({ kind: 'recorrente' as const, original })),
    ...Object.values(domain.state.installmentDefinitions).map(original => ({ kind: 'parcelado' as const, original })),
  ];
  const start = (kind: CommitmentKind, original?: CommitmentDefinition) => {
    const value = original ? definitionAtCycle(original, effective) : undefined;
    const defaultGroup = orderedGroups.find(g => isExpenseNatureCompatible(g.id, kind, groupsMap))?.id ?? (kind === 'recorrente' ? 'fixos' : 'parcelados');
    const amount = value?.amount ?? 0;
    const totalInstallments = value && 'totalInstallments' in value ? value.totalInstallments : 2;
    setEditor({
      kind,
      id: original?.id,
      oldCategory: value?.categoryId,
      oldPayment: value?.paymentMethodId,
      totalAmount: roundMoney(amount * totalInstallments),
      lastEditedAmount: 'installment',
      input: {
        description: value?.description ?? '',
        amount,
        group: value?.group ?? defaultGroup,
        categoryId: value?.categoryId ?? '',
        paymentMethodId: value?.paymentMethodId ?? '',
        note: value?.note ?? '',
        startCycleId: original ? effective : cycleId,
        dayOfMonth: value && 'dayOfMonth' in value ? value.dayOfMonth : 5,
        totalInstallments,
      },
    });
  };
  const change = (updates: Partial<CommitmentInput>) => { if (editor) setEditor({ ...editor, input: { ...editor.input, ...updates } }); };
  const forecasts = futureCommitmentCycles(domain.state, cycleId > today ? cycleId : today);

  const renderAnticipationForm = () => anticipation && (
    <form
      className="finance-form"
      onSubmit={event => {
        event.preventDefault();
        if (
          domain.mutate(state =>
            anticipateInstallment(state, {
              definitionId: anticipation.id,
              selectedCycleId: cycleId,
              targetCycleId: anticipation.targetCycleId,
              count: anticipation.count,
              paidAmount: anticipation.paidAmount,
              note: anticipation.note,
              todayCycle: today,
            })
          )
        ) {
          toast.success(anticipation.count === anticipation.remaining ? 'Parcelamento quitado.' : 'Parcelas antecipadas.');
          closeAnticipation();
        }
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="anticipation-count">Parcelas a antecipar</Label>
          {anticipation.count !== anticipation.remaining && (
            <button
              type="button"
              className="text-xs font-medium text-primary hover:underline"
              onClick={() =>
                setAnticipation({
                  ...anticipation,
                  count: anticipation.remaining,
                  countText: String(anticipation.remaining),
                  paidAmount: roundMoney(anticipation.installmentAmount * anticipation.remaining),
                })
              }
            >
              Quitar tudo ({anticipation.remaining})
            </button>
          )}
        </div>
        <Input
          id="anticipation-count"
          type="text"
          inputMode="numeric"
          required
          value={anticipation.countText}
          onFocus={event => event.currentTarget.select()}
          onChange={event => {
            const digits = event.target.value.replace(/\D/g, '');
            if (!digits) {
              setAnticipation({ ...anticipation, countText: '' });
              return;
            }
            const parsed = Math.min(anticipation.remaining, Math.max(1, Number(digits)));
            setAnticipation({
              ...anticipation,
              count: parsed,
              countText: digits,
              paidAmount: roundMoney(anticipation.installmentAmount * parsed),
            });
          }}
          onBlur={() => {
            const parsed = Number(anticipation.countText);
            const clamped = Number.isInteger(parsed) && parsed >= 1
              ? Math.min(anticipation.remaining, parsed)
              : 1;
            setAnticipation({
              ...anticipation,
              count: clamped,
              countText: String(clamped),
              paidAmount: roundMoney(anticipation.installmentAmount * clamped),
            });
          }}
        />
      </div>

      <div>
        <Label htmlFor="anticipation-cycle">Ciclo do pagamento</Label>
        <CycleMonthSelect
          id="anticipation-cycle"
          ariaLabel="Ciclo do pagamento"
          value={anticipation.targetCycleId}
          referenceCycleId={cycleId}
          onChange={targetCycleId => setAnticipation({ ...anticipation, targetCycleId })}
        />
      </div>

      <div className="form-wide">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="anticipation-amount">Valor total pago (com ou sem desconto)</Label>
          {anticipation.paidAmount < roundMoney(anticipation.installmentAmount * anticipation.count) && (
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
              Economia de {formatCurrency(roundMoney(anticipation.installmentAmount * anticipation.count - anticipation.paidAmount))}
            </span>
          )}
        </div>
        <CurrencyInput
          id="anticipation-amount"
          required
          value={anticipation.paidAmount}
          onChange={paidAmount => setAnticipation({ ...anticipation, paidAmount })}
        />
      </div>

      <div className="form-wide">
        <Label htmlFor="anticipation-note">Observação (opcional)</Label>
        <Input
          id="anticipation-note"
          value={anticipation.note}
          placeholder="Ex.: Desconto por antecipação no cartão"
          onChange={event => setAnticipation({ ...anticipation, note: event.target.value })}
        />
      </div>

      <DialogFooter className="form-actions">
        <Button type="button" variant="outline" onClick={closeAnticipation}>
          Cancelar
        </Button>
        <Button type="submit" disabled={domain.readOnly}>
          {anticipation.count === anticipation.remaining ? 'Quitar parcelamento' : `Antecipar ${anticipation.count}x`}
        </Button>
      </DialogFooter>
    </form>
  );

  if (isStandaloneAnticipate) {
    return (
      <Dialog open={anticipation !== null} onOpenChange={open => { if (!open) closeAnticipation(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FastForward className="h-5 w-5 text-primary" />
              Antecipar ou quitar parcelas
            </DialogTitle>
            <DialogDescription>
              {anticipation?.description} · {anticipation?.remaining} parcela(s) futura(s) a partir de {cycleLabel(effective)}. O histórico passado será preservado.
            </DialogDescription>
          </DialogHeader>
          {renderAnticipationForm()}
        </DialogContent>
      </Dialog>
    );
  }

  if (editor) {
    const effectiveInstallments = Math.max(1, editor.input.totalInstallments || 1);
    return (
      <section aria-label="Formulário de compromisso" className="space-y-4 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5 px-2" onClick={() => setEditor(null)}>
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
          <span className="text-sm font-semibold">
            {editor.id ? 'Editar compromisso futuro' : editor.kind === 'recorrente' ? 'Nova recorrência' : 'Novo parcelamento'}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {editor.id ? `A partir de ${cycleLabel(effective)}. Histórico preservado.` : 'Será lançado automaticamente a partir do ciclo escolhido.'}
        </p>
        <form
          className="finance-form"
          onSubmit={event => {
            event.preventDefault();
            if (domain.mutate(state => editor.id ? reviseCommitment(state, editor.kind, editor.id, effective, editor.input) : addCommitment(state, editor.kind, editor.input))) {
              toast.success(editor.id ? 'Compromisso atualizado.' : 'Compromisso cadastrado.');
              setEditor(null);
            }
          }}
        >
          <div className="form-wide"><Label htmlFor="commitment-description">Descrição</Label><Input id="commitment-description" required value={editor.input.description} onChange={event => change({ description: event.target.value })} /></div>
          {editor.kind === 'recorrente' ? (
            <div><Label htmlFor="commitment-amount">Valor por ciclo</Label><CurrencyInput id="commitment-amount" required value={editor.input.amount} onChange={amount => change({ amount })} /></div>
          ) : (
            <>
              <div>
                <Label htmlFor="commitment-total-amount">Valor total da compra</Label>
                <CurrencyInput
                  id="commitment-total-amount"
                  value={editor.totalAmount}
                  onChange={nextTotal => {
                    const perInstallment = roundMoney(nextTotal / effectiveInstallments);
                    setEditor({ ...editor, totalAmount: nextTotal, lastEditedAmount: 'total', input: { ...editor.input, amount: perInstallment } });
                  }}
                />
              </div>
              <div>
                <Label htmlFor="commitment-amount">Valor de cada parcela</Label>
                <CurrencyInput
                  id="commitment-amount"
                  required
                  value={editor.input.amount}
                  onChange={nextAmount => {
                    setEditor({
                      ...editor,
                      totalAmount: roundMoney(nextAmount * effectiveInstallments),
                      lastEditedAmount: 'installment',
                      input: { ...editor.input, amount: nextAmount },
                    });
                  }}
                />
              </div>
            </>
          )}
          <div><Label htmlFor="commitment-group">Grupo</Label><Select value={editor.input.group} onValueChange={group => change({ group: group as CommitmentInput['group'] })}><SelectTrigger id="commitment-group" aria-label="Grupo"><SelectValue /></SelectTrigger><SelectContent>{orderedGroups.filter(g => isExpenseNatureCompatible(g.id, editor.kind, groupsMap) || g.id === editor.input.group).map(group => <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>)}</SelectContent></Select></div>
          <div><Label htmlFor="commitment-category">Categoria</Label><Select value={editor.input.categoryId} onValueChange={categoryId => change({ categoryId })}><SelectTrigger id="commitment-category" aria-label="Categoria"><SelectValue placeholder="Selecionar categoria" /></SelectTrigger><SelectContent>{Object.values(domain.state.categories).filter(value => value.active || value.id === editor.oldCategory).map(value => <SelectItem key={value.id} value={value.id}>{value.name}{value.active ? '' : ' (inativa)'}</SelectItem>)}</SelectContent></Select></div>
          <div><Label htmlFor="commitment-payment">Forma de pagamento</Label><Select value={editor.input.paymentMethodId} onValueChange={paymentMethodId => change({ paymentMethodId })}><SelectTrigger id="commitment-payment" aria-label="Forma de pagamento"><SelectValue placeholder="Selecionar pagamento" /></SelectTrigger><SelectContent>{Object.values(domain.state.paymentMethods).filter(value => value.active || value.id === editor.oldPayment).map(value => <SelectItem key={value.id} value={value.id}>{value.name}{value.active ? '' : ' (inativa)'}</SelectItem>)}</SelectContent></Select></div>
          {(!editor.id || editor.kind === 'parcelado') && (
            <div>
              <Label htmlFor="commitment-start">{editor.id ? 'Ciclo da próxima parcela' : editor.kind === 'parcelado' ? 'Ciclo da primeira parcela' : 'Primeiro ciclo'}</Label>
              <CycleMonthSelect
                id="commitment-start"
                ariaLabel={editor.id ? 'Ciclo da próxima parcela' : editor.kind === 'parcelado' ? 'Ciclo da primeira parcela' : 'Primeiro ciclo'}
                value={editor.input.startCycleId}
                referenceCycleId={cycleId}
                minCycleId={editor.id ? effective : undefined}
                onChange={startCycleId => change({ startCycleId })}
              />
            </div>
          )}
          <div>
            <Label htmlFor="commitment-count">{editor.kind === 'recorrente' ? 'Dia do vencimento' : 'Quantidade total de parcelas'}</Label>
            <Input
              id="commitment-count"
              type="text"
              inputMode="numeric"
              required
              value={editor.kind === 'recorrente' ? (editor.input.dayOfMonth || '') : (editor.input.totalInstallments || '')}
              onFocus={event => event.currentTarget.select()}
              onChange={event => {
                const digits = event.target.value.replace(/\D/g, '');
                const parsed = digits ? Number(digits) : 0;
                if (editor.kind === 'recorrente') {
                  change({ dayOfMonth: Math.min(31, parsed) });
                  return;
                }
                const count = Math.max(1, parsed || 1);
                if (editor.lastEditedAmount === 'total') {
                  setEditor({
                    ...editor,
                    input: { ...editor.input, totalInstallments: parsed, amount: roundMoney(editor.totalAmount / count) },
                  });
                } else {
                  setEditor({
                    ...editor,
                    totalAmount: roundMoney(editor.input.amount * count),
                    input: { ...editor.input, totalInstallments: parsed },
                  });
                }
              }}
            />
          </div>
          <div className="form-wide"><Label htmlFor="commitment-note">Observação (opcional)</Label><Input id="commitment-note" value={editor.input.note ?? ''} onChange={event => change({ note: event.target.value })} /></div>
          <DialogFooter className="form-actions"><Button type="button" variant="outline" onClick={() => setEditor(null)}>Cancelar</Button><Button type="submit" disabled={domain.readOnly}>Salvar</Button></DialogFooter>
        </form>
      </section>
    );
  }

  if (pending) {
    return (
      <section aria-label="Confirmar alteração de compromisso" className="space-y-4 border-t border-border pt-4">
        <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5 px-2" onClick={() => setPending(null)}>
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">
            {pending.status === 'suspensa' ? 'Suspender recorrência?' : pending.status === 'ativa' ? 'Retomar recorrência?' : 'Encerrar compromisso?'}
          </h3>
          <p className="text-sm text-muted-foreground">
            {pending.description} · A partir de {cycleLabel(effective)}. Histórico preservado.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setPending(null)}>Cancelar</Button>
          <Button
            disabled={domain.readOnly}
            onClick={() => {
              if (domain.mutate(state => reviseCommitment(state, pending.kind, pending.id, effective, undefined, pending.status))) {
                toast.success(pending.status === 'suspensa' ? 'Recorrência suspensa.' : pending.status === 'ativa' ? 'Recorrência retomada.' : 'Compromisso encerrado.');
                setPending(null);
              }
            }}
          >
            Confirmar alteração
          </Button>
        </div>
      </section>
    );
  }

  if (anticipation) {
    return (
      <section aria-label="Antecipar ou quitar parcelas" className="space-y-4 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5 px-2" onClick={closeAnticipation}>
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <FastForward className="h-4 w-4 text-primary" />
            Antecipar ou quitar parcelas
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {anticipation.description} · {anticipation.remaining} parcela(s) futura(s) a partir de {cycleLabel(effective)}. O histórico passado será preservado.
        </p>
        {renderAnticipationForm()}
      </section>
    );
  }

  return <section aria-label="Recorrências e parcelamentos" className="space-y-4 border-t border-border pt-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Alterações futuras a partir de {cycleLabel(effective)}</p><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={domain.readOnly} onClick={() => start('recorrente')}><Repeat2 className="mr-2 h-4 w-4" />Nova recorrência</Button><Button variant="outline" size="sm" disabled={domain.readOnly} onClick={() => start('parcelado')}><CreditCard className="mr-2 h-4 w-4" />Novo parcelamento</Button></div></div>
    <div className="flex flex-wrap items-center justify-end gap-3"><Select value={filter} onValueChange={setFilter}><SelectTrigger aria-label="Filtrar compromissos" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todas">Todos os estados</SelectItem>{Object.entries(statusFilterLabels).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
    <ul className="divide-y divide-border">{definitions.filter(({ original }) => filter === 'todas' || commitmentStatus(original, effective) === filter).map(({ kind, original }) => {
      const value = definitionAtCycle(original, effective);
      const state = commitmentStatus(original, effective);
      let remaining: number | undefined; let end: string | undefined;
      if ('totalInstallments' in value) {
        const progress = installmentProgress(value, effective);
        remaining = progress.remaining; end = progress.finalCycleId;
      }
      return <li key={original.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 flex-1"><p className="break-words font-medium">{value.description}</p><p className="mt-1 text-xs text-muted-foreground">{kind === 'recorrente' ? 'Recorrente' : 'Parcelado'} · {groupsMap[value.group]?.name ?? value.group} · {formatCurrency(value.amount)}{kind === 'parcelado' ? ' / parcela' : ' / ciclo'}</p><p className={`mt-2 inline-flex items-center rounded-sm px-2 py-1 text-xs font-medium ${state === 'ativa' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{statusLabels[state]}{original.revisions?.some(revision => revision.effectiveCycleId === effective) ? ` a partir de ${cycleLabel(effective)}` : ''}</p>{remaining !== undefined && <p className="mt-1 text-xs text-muted-foreground">{remaining} parcela(s) após o ciclo atual · Última: {end ? cycleLabel(end) : '—'}</p>}</div><div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">{kind === 'parcelado' && remaining !== undefined && remaining > 0 && state !== 'concluida' && <Button variant="outline" size="sm" className="h-9 gap-1.5 text-primary" disabled={domain.readOnly} onClick={() => setAnticipation({ id: original.id, description: value.description, installmentAmount: value.amount, remaining, count: remaining, countText: String(remaining), paidAmount: roundMoney(value.amount * remaining), targetCycleId: cycleId, note: '' })}><FastForward className="h-3.5 w-3.5" />Antecipar</Button>}<Button variant="outline" size="sm" className="h-9 gap-1.5" disabled={domain.readOnly || state === 'concluida'} onClick={() => start(kind, original)}><Pencil className="h-3.5 w-3.5" />Editar</Button>{kind === 'recorrente' && <Button variant="outline" size="sm" className="h-9 gap-1.5" disabled={domain.readOnly || state === 'concluida'} onClick={() => setPending({ kind, id: original.id, description: value.description, status: state === 'suspensa' ? 'ativa' : 'suspensa' })}>{state === 'suspensa' ? <><Play className="h-3.5 w-3.5" />Retomar</> : <><Pause className="h-3.5 w-3.5" />Suspender</>}</Button>}<Button variant="outline" size="sm" className="h-9 gap-1.5 text-destructive hover:text-destructive" disabled={domain.readOnly || state === 'concluida'} onClick={() => setPending({ kind, id: original.id, description: value.description, status: 'concluida' })}><CircleStop className="h-3.5 w-3.5" />Encerrar</Button></div></li>;
    })}</ul>
    {!definitions.length && <p className="text-sm text-muted-foreground">Nenhum compromisso cadastrado.</p>}
    <details className="border-t border-border pt-4"><summary className="cursor-pointer text-sm font-semibold">Previsão dos próximos 12 ciclos</summary><div className="mt-3 space-y-3">{forecasts.filter(value => value.items.length).map(value => <section key={value.cycleId} aria-label={`Previsão ${value.cycleId}`} className="border-l-2 border-border pl-3"><h4 className="text-sm font-medium">{cycleLabel(value.cycleId)} · Previsto: {formatCurrency(value.items.reduce((sum, item) => sum + item.amount, 0))}</h4><ul>{value.items.map(item => <li key={item.id} className="mt-1 break-words text-xs text-muted-foreground">{item.description} · {formatCurrency(item.amount)} · {item.installment ? `Parcela ${item.installment.number}/${item.installment.total}` : 'Recorrente'}</li>)}</ul></section>)}{!forecasts.some(value => value.items.length) && <p className="text-sm text-muted-foreground">Nenhum compromisso previsto neste período.</p>}</div></details>
  </section>;
}