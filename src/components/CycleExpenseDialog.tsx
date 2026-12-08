import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencyInput } from '@/components/ui/currency-input';
import { CycleMonthSelect } from '@/components/CycleMonthSelect';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { useExpenseDomain } from '@/hooks/useExpenseDomain';
import {
  addCommitment,
  addManualExpense,
  getOrderedBudgetGroups,
  updateManualExpense,
  type CommitmentKind,
  type ManualExpenseGroup,
  type ManualExpenseInput,
} from '@/lib/expenseDomain';

export interface CycleExpenseEditor {
  group: ManualExpenseGroup; id?: string; input: ManualExpenseInput;
  nature?: 'avulso' | CommitmentKind;
  schedule?: { startCycleId: string; dayOfMonth: number; totalInstallments: number };
}

function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount * 100);
}

export function CycleExpenseDialog({ editor, onChange, onClose, cycleId, periodLabel, domain }: {
  editor: CycleExpenseEditor | null; onChange: (editor: CycleExpenseEditor) => void; onClose: () => void;
  cycleId: string; periodLabel: string; domain: ReturnType<typeof useExpenseDomain>;
}) {
  const orderedGroups = getOrderedBudgetGroups(domain.state);
  const allGroups = getOrderedBudgetGroups(domain.state, true);
  const selectedGroupRecord = allGroups.find(g => g.id === editor?.group);
  const allowedNatures = selectedGroupRecord?.allowedNatures ?? ['avulso'];

  type FieldErrors = Partial<Record<'amount' | 'categoryId' | 'paymentMethodId', string>>;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [keepOpenOnSave, setKeepOpenOnSave] = useState(false);
  const change = (updates: Partial<ManualExpenseInput>) => {
    if (!editor) return;
    setErrors(current => {
      const next = { ...current };
      for (const key of Object.keys(updates)) delete next[key as keyof FieldErrors];
      return next;
    });
    onChange({ ...editor, input: { ...editor.input, ...updates } });
  };
  const natureOptions = ([['avulso', 'Avulsa'], ['recorrente', 'Recorrente'], ['parcelado', 'Parcelada']] as const)
    .filter(([value]) => orderedGroups.some(g => g.allowedNatures.includes(value)));
  // Ao escolher um tipo que o grupo atual não aceita, move para o primeiro grupo compatível.
  const pickNature = (value: 'avulso' | CommitmentKind) => {
    if (!editor) return;
    const keep = orderedGroups.find(g => g.id === editor.group && g.allowedNatures.includes(value));
    const target = keep ?? orderedGroups.find(g => g.allowedNatures.includes(value));
    if (target) onChange({ ...editor, group: target.id, nature: value });
  };
  const rawNature = editor && !editor.id ? editor.nature ?? allowedNatures[0] : 'avulso';
  const nature: 'avulso' | CommitmentKind = allowedNatures.includes(rawNature) ? rawNature : allowedNatures[0];
  const schedule = editor?.schedule ?? { startCycleId: cycleId, dayOfMonth: 5, totalInstallments: 2 };
  const changeSchedule = (updates: Partial<typeof schedule>) => { if (editor) onChange({ ...editor, schedule: { ...schedule, ...updates } }); };
  const editingItem = editor?.id ? domain.state.cycles[cycleId]?.find(item => item.id === editor.id) : undefined;

  const numericCount = nature === 'recorrente' ? schedule.dayOfMonth : schedule.totalInstallments;
  const [countText, setCountText] = useState(String(numericCount));
  const [countFocused, setCountFocused] = useState(false);

  // Sincronização bidirecional entre Valor total da compra e Valor da parcela
  const [totalAmount, setTotalAmount] = useState(0);
  const [lastEditedAmount, setLastEditedAmount] = useState<'total' | 'installment'>('total');

  useEffect(() => {
    if (!countFocused) setCountText(String(numericCount));
  }, [numericCount, countFocused, editor]);

  const effectiveInstallments = Math.max(1, schedule.totalInstallments || 1);

  useEffect(() => {
    if (!editor) {
      setErrors({});
      setTotalAmount(0);
      setLastEditedAmount('total');
      return;
    }
    if (nature === 'parcelado') {
      if (editor.input.amount === 0) {
        setTotalAmount(0);
      } else if (totalAmount === 0) {
        // F15: sincroniza totalAmount ao alternar para parcelado com valor já preenchido
        setLastEditedAmount('installment');
        setTotalAmount(Math.round(toCents(editor.input.amount) * effectiveInstallments) / 100);
      }
    }
  }, [editor, nature, totalAmount, effectiveInstallments]);

  const handleTotalAmountChange = (nextTotal: number) => {
    setLastEditedAmount('total');
    setTotalAmount(nextTotal);
    const perInstallment = Math.round(toCents(nextTotal) / effectiveInstallments) / 100;
    change({ amount: perInstallment });
  };

  const handleInstallmentAmountChange = (nextInstallment: number) => {
    setLastEditedAmount('installment');
    change({ amount: nextInstallment });
    const nextTotal = Math.round(toCents(nextInstallment) * effectiveInstallments) / 100;
    setTotalAmount(nextTotal);
  };

  const handleInstallmentsCountUpdate = (nextCount: number) => {
    if (!editor) return;
    const nextSchedule = { ...schedule, totalInstallments: nextCount };
    if (lastEditedAmount === 'total') {
      const perInstallment = Math.round(toCents(totalAmount) / nextCount) / 100;
      onChange({ ...editor, schedule: nextSchedule, input: { ...editor.input, amount: perInstallment } });
    } else {
      onChange({ ...editor, schedule: nextSchedule });
      const nextTotal = Math.round(toCents(editor.input.amount) * nextCount) / 100;
      setTotalAmount(nextTotal);
    }
  };

  return (
    <Dialog open={editor !== null} onOpenChange={open => { if (!open) onClose(); }}>
      {/* Sem foco automático: o teclado só abre quando a pessoa toca em um campo */}
      <DialogContent className="max-h-[90dvh] overflow-y-auto" onOpenAutoFocus={event => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{editor?.id ? 'Editar despesa' : 'Nova despesa'}</DialogTitle>
          <DialogDescription>
            {periodLabel} · {nature === 'avulso' ? 'Despesa avulsa' : nature === 'recorrente' ? 'Recorrente' : 'Parcelado'}
          </DialogDescription>
        </DialogHeader>
        {editor && (
          <form
            className="finance-form"
            onSubmit={event => {
              event.preventDefault();
              const { id, group, input } = editor;
              const found: FieldErrors = {};
              if (!(input.amount > 0)) found.amount = 'Informe um valor maior que R$ 0,00.';
              if (!input.categoryId) found.categoryId = 'Selecione uma categoria.';
              if (!input.paymentMethodId) found.paymentMethodId = 'Selecione a forma de pagamento.';
              if (Object.keys(found).length) {
                setErrors(found);
                const first = found.amount ? 'cycle-expense-amount' : found.categoryId ? 'cycle-expense-category' : 'cycle-expense-payment';
                document.getElementById(first)?.focus();
                return;
              }
              if (domain.mutate(state => {
                if (id) return updateManualExpense(state, cycleId, id, { ...input, group });
                if (nature === 'avulso') return addManualExpense(state, cycleId, group, input);
                return addCommitment(state, nature, {
                  description: input.description,
                  amount: input.amount,
                  categoryId: input.categoryId,
                  paymentMethodId: input.paymentMethodId,
                  note: input.note,
                  group,
                  ...schedule,
                });
              })) {
                toast.success(id ? 'Despesa atualizada.' : 'Despesa salva.');
                if (keepOpenOnSave && !id && nature === 'avulso') {
                  setKeepOpenOnSave(false);
                  // DEC-005: limpa classificação para exigir escolha explícita em cada novo lançamento
                  onChange({
                    ...editor,
                    input: {
                      description: '',
                      amount: 0,
                      categoryId: '',
                      paymentMethodId: '',
                      date: input.date,
                      note: '',
                    },
                  });
                } else {
                  setKeepOpenOnSave(false);
                  onClose();
                }
              } else {
                setKeepOpenOnSave(false);
              }
            }}
          >
            {/* 1. Valor (avulsa) e descrição primeiro: é o que se digita no celular */}
            {nature === 'avulso' && (
              <div className="form-wide space-y-2">
                <Label htmlFor="cycle-expense-amount">Valor</Label>
                <CurrencyInput className="h-11" id="cycle-expense-amount" value={editor.input.amount} onChange={amount => change({ amount })} aria-invalid={Boolean(errors.amount)} />
                {errors.amount && <p role="alert" className="text-xs text-destructive">{errors.amount}</p>}
              </div>
            )}
            <div className="form-wide">
              <Label htmlFor="cycle-expense-description">Descrição</Label>
              <Input
                className="h-11"
                id="cycle-expense-description"
                required
                placeholder="Ex.: Supermercado, Notebook, Internet"
                value={editor.input.description}
                onChange={event => change({ description: event.target.value })}
              />
            </div>

            {/* 2. Tipo sempre visível; o grupo compatível é escolhido automaticamente */}
            {!editor.id && natureOptions.length > 1 && (
              <div className="form-wide space-y-2">
                <Label id="cycle-expense-nature-label">Tipo de despesa</Label>
                <div role="radiogroup" aria-labelledby="cycle-expense-nature-label" className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/50 p-1">
                  {natureOptions.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={nature === value}
                      onClick={() => pickNature(value)}
                      className={`h-10 rounded-lg text-sm font-medium transition-colors ${nature === value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="form-wide space-y-2">
              <Label htmlFor="cycle-expense-group">Grupo</Label>
              <Select
                value={editor.group}
                onValueChange={groupId => {
                  const target = allGroups.find(item => item.id === groupId);
                  if (!target) return;
                  const nextNature = target.allowedNatures.includes(nature) ? nature : target.allowedNatures[0];
                  onChange({ ...editor, group: target.id, nature: nextNature });
                }}
              >
                <SelectTrigger className="h-11" id="cycle-expense-group" aria-label="Grupo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(editor.id
                    ? allGroups.filter(
                        item =>
                          (item.active && item.allowedNatures.includes('avulso')) ||
                          item.id === editingItem?.group
                      )
                    : orderedGroups
                  ).map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}{item.active ? '' : ' (inativo)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 3. Classificação (Categoria + Forma de pagamento) */}
            <div className="space-y-2">
              <Label htmlFor="cycle-expense-category">Categoria</Label>
              <Select value={editor.input.categoryId} onValueChange={categoryId => change({ categoryId })}>
                <SelectTrigger className="h-11" id="cycle-expense-category" aria-label="Categoria" aria-invalid={Boolean(errors.categoryId)}><SelectValue placeholder="Selecionar categoria" /></SelectTrigger>
                <SelectContent>
                  {Object.values(domain.state.categories)
                    .filter(item => item.active || item.id === editingItem?.categoryId)
                    .map(item => (
                      <SelectItem key={item.id} value={item.id}>{item.name}{item.active ? '' : ' (inativa)'}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {errors.categoryId && <p role="alert" className="text-xs text-destructive">{errors.categoryId}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cycle-expense-payment">Forma de pagamento</Label>
              <Select value={editor.input.paymentMethodId} onValueChange={paymentMethodId => change({ paymentMethodId })}>
                <SelectTrigger className="h-11" id="cycle-expense-payment" aria-label="Forma de pagamento" aria-invalid={Boolean(errors.paymentMethodId)}><SelectValue placeholder="Selecionar pagamento" /></SelectTrigger>
                <SelectContent>
                  {Object.values(domain.state.paymentMethods)
                    .filter(item => item.active || item.id === editingItem?.paymentMethodId)
                    .map(item => (
                      <SelectItem key={item.id} value={item.id}>{item.name}{item.active ? '' : ' (inativa)'}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {errors.paymentMethodId && <p role="alert" className="text-xs text-destructive">{errors.paymentMethodId}</p>}
            </div>

            {/* 4. Valores e prazo conforme a natureza */}
            {nature === 'avulso' && (
              <div className="space-y-2">
                <Label htmlFor="cycle-expense-date">Data</Label>
                <Input className="h-11" id="cycle-expense-date" type="date" required value={editor.input.date} onChange={event => change({ date: event.target.value })} />
                <p className="text-xs text-muted-foreground">Apenas referência da compra; o gasto continua no ciclo selecionado.</p>
              </div>
            )}

            {nature === 'recorrente' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-amount">Valor por ciclo</Label>
                  <CurrencyInput className="h-11" id="cycle-expense-amount" value={editor.input.amount} onChange={amount => change({ amount })} aria-invalid={Boolean(errors.amount)} />
                  {errors.amount && <p role="alert" className="text-xs text-destructive">{errors.amount}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-count">Dia do vencimento</Label>
                  <Input
                    className="h-11"
                    id="cycle-expense-count"
                    type="text"
                    inputMode="numeric"
                    required
                    value={countText}
                    onFocus={event => {
                      setCountFocused(true);
                      event.currentTarget.select();
                    }}
                    onChange={event => {
                      const digits = event.target.value.replace(/\D/g, '');
                      setCountText(digits);
                      if (!digits) return;
                      const parsed = Number(digits);
                      if (Number.isInteger(parsed) && parsed >= 1) {
                        changeSchedule({ dayOfMonth: Math.min(31, parsed) });
                      }
                    }}
                    onBlur={() => {
                      setCountFocused(false);
                      const parsed = Number(countText);
                      if (!countText || !Number.isInteger(parsed) || parsed < 1) {
                        setCountText('5');
                        changeSchedule({ dayOfMonth: 5 });
                        return;
                      }
                      const clamped = Math.min(31, parsed);
                      setCountText(String(clamped));
                      changeSchedule({ dayOfMonth: clamped });
                    }}
                  />
                </div>
                <div className="form-wide space-y-2">
                  <Label htmlFor="cycle-expense-start">Primeiro ciclo</Label>
                  <CycleMonthSelect
                    id="cycle-expense-start"
                    ariaLabel="Primeiro ciclo"
                    value={schedule.startCycleId}
                    referenceCycleId={cycleId}
                    onChange={startCycleId => changeSchedule({ startCycleId })}
                  />
                </div>
              </>
            )}

            {nature === 'parcelado' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-count">Quantidade de parcelas</Label>
                  <Input
                    className="h-11"
                    id="cycle-expense-count"
                    type="text"
                    inputMode="numeric"
                    required
                    value={countText}
                    onFocus={event => {
                      setCountFocused(true);
                      event.currentTarget.select();
                    }}
                    onChange={event => {
                      const digits = event.target.value.replace(/\D/g, '');
                      setCountText(digits);
                      if (!digits) return;
                      const parsed = Number(digits);
                      if (Number.isInteger(parsed) && parsed >= 1) {
                        handleInstallmentsCountUpdate(parsed);
                      }
                    }}
                    onBlur={() => {
                      setCountFocused(false);
                      const parsed = Number(countText);
                      if (!countText || !Number.isInteger(parsed) || parsed < 1) {
                        setCountText('2');
                        handleInstallmentsCountUpdate(2);
                        return;
                      }
                      setCountText(String(parsed));
                      handleInstallmentsCountUpdate(parsed);
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-start">Ciclo da primeira parcela</Label>
                  <CycleMonthSelect
                    id="cycle-expense-start"
                    ariaLabel="Ciclo da primeira parcela"
                    value={schedule.startCycleId}
                    referenceCycleId={cycleId}
                    onChange={startCycleId => changeSchedule({ startCycleId })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-total-amount">Valor total da compra</Label>
                  <CurrencyInput
                    className="h-11"
                    id="cycle-expense-total-amount"
                    value={totalAmount}
                    onChange={handleTotalAmountChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cycle-expense-amount">Valor da parcela</Label>
                  <CurrencyInput
                    className="h-11"
                    id="cycle-expense-amount"
                    value={editor.input.amount}
                    onChange={handleInstallmentAmountChange}
                    aria-invalid={Boolean(errors.amount)}
                  />
                  {errors.amount && <p role="alert" className="text-xs text-destructive">{errors.amount}</p>}
                </div>
              </>
            )}

            {/* 5. Complemento */}
            <div className="form-wide">
              <Label htmlFor="cycle-expense-note">Observação (opcional)</Label>
              <Input className="h-11" id="cycle-expense-note" value={editor.input.note ?? ''} onChange={event => change({ note: event.target.value })} />
            </div>

            <DialogFooter className="form-actions sticky bottom-0 bg-card pb-1">
              <Button className="h-11" type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              {!editor.id && nature === 'avulso' && (
                <Button
                  className="h-11"
                  type="submit"
                  variant="secondary"
                  disabled={domain.readOnly}
                  onClick={() => setKeepOpenOnSave(true)}
                >
                  Salvar e lançar outra
                </Button>
              )}
              <Button className="h-11" type="submit" disabled={domain.readOnly} onClick={() => setKeepOpenOnSave(false)}>
                Salvar despesa
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}