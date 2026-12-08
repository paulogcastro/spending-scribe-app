import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, CalendarRange, HelpCircle, Pencil, Plus, Save, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { useExpenseDomain } from '@/hooks/useExpenseDomain';
import {
  deleteUnusedCatalogRecord,
  getOrderedBudgetGroups,
  isCatalogRecordUsed,
  reorderBudgetGroups,
  saveBudgetGroup,
  saveExpenseCatalogRecord,
  type BudgetGroupRecord,
  type ExpenseNature,
  type PaymentMethod,
} from '@/lib/expenseDomain';
import { MAX_CYCLE_START_DAY, MIN_CYCLE_START_DAY, getFinancialCycle } from '@/lib/financialCycles';
import { financialPeriods } from '@/lib/financialPeriods';
import type { FinanceBackup } from '@/lib/backup';
import { BackupControls } from '@/components/BackupControls';
import { getGroupColorStyles, getGroupIcon, groupColorOptions, groupIconOptions } from '@/components/budgetGroupStyles';

const CYCLE_DAY_OPTIONS = Array.from(
  { length: MAX_CYCLE_START_DAY - MIN_CYCLE_START_DAY + 1 },
  (_, index) => MIN_CYCLE_START_DAY + index
);

const paymentTypes: Record<NonNullable<PaymentMethod['type']>, string> = {
  cartao_credito: 'Cartão de crédito',
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  outros: 'Outros',
};

const natureLabels = {
  avulso: 'Avulso',
  recorrente: 'Recorrente',
  parcelado: 'Parcelado',
} as const;

type PendingDeleteTarget =
  | { kind: 'budgetGroups'; id: string; name: string }
  | { kind: 'categories'; id: string; name: string }
  | { kind: 'paymentMethods'; id: string; name: string };

export function SettingsSection({
  domain,
  planningPlans,
  cycleStartDay,
  onChangeCycleStartDay,
  exportBackup,
  restoreBackup,
  onOpenOnboarding,
  onDirtyChange,
  closingCheckEnabled = false,
  onToggleClosingCheck,
  absorbOverrunEnabled = false,
  onToggleAbsorbOverrun,
}: {
  domain: ReturnType<typeof useExpenseDomain>;
  planningPlans: Record<string, { distribution: Record<string, number> }>;
  cycleStartDay: number;
  onChangeCycleStartDay: (day: number) => void;
  exportBackup: () => FinanceBackup;
  restoreBackup: (backup: FinanceBackup, options?: { allowCorruptedOverwrite?: boolean }) => { legacy: boolean };
  onOpenOnboarding?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  closingCheckEnabled?: boolean;
  onToggleClosingCheck?: (enabled: boolean) => void;
  absorbOverrunEnabled?: boolean;
  onToggleAbsorbOverrun?: (enabled: boolean) => void;
}) {
  const [subTab, setSubTab] = useState<'groups' | 'categories' | 'paymentMethods' | 'backup'>('groups');
  const [cycleDayDraft, setCycleDayDraft] = useState(cycleStartDay);
  const [confirmCycleDayOpen, setConfirmCycleDayOpen] = useState(false);

  useEffect(() => {
    setCycleDayDraft(cycleStartDay);
  }, [cycleStartDay]);

  const cyclePreviewLabel = financialPeriods(getFinancialCycle(new Date(), cycleDayDraft).id).cycle.label;
  const cycleDayDirty = cycleDayDraft !== cycleStartDay;

  useEffect(() => {
    onDirtyChange?.(cycleDayDirty);
  }, [cycleDayDirty, onDirtyChange]);

  const [groupDraft, setGroupDraft] = useState<{
    id?: string;
    name: string;
    icon: string;
    color: BudgetGroupRecord['color'];
    active: boolean;
    allowedNatures: ExpenseNature[];
  } | null>(null);

  const [catalogDraft, setCatalogDraft] = useState<{
    kind: 'categories' | 'paymentMethods';
    id?: string;
    name: string;
    active: boolean;
    type: PaymentMethod['type'];
  } | null>(null);

  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget | null>(null);

  const allGroups = getOrderedBudgetGroups(domain.state, true);
  const editableGroups = allGroups.filter(g => !g.isResidual && g.id !== 'diarias');
  const residualGroup = allGroups.find(g => g.isResidual || g.id === 'diarias');

  const moveGroup = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= editableGroups.length) return;
    const ids = editableGroups.map(g => g.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    if (domain.mutate(state => reorderBudgetGroups(state, ids))) {
      toast.success('Ordem dos grupos atualizada.');
    }
  };

  const selectedIconOption = groupIconOptions.find(opt => opt.value === groupDraft?.icon);
  const SelectedGroupIcon = selectedIconOption?.icon ?? getGroupIcon(groupDraft?.icon ?? 'package');
  const selectedColorOption = groupColorOptions.find(opt => opt.value === groupDraft?.color);
  const editingGroupUsed = groupDraft?.id
    ? isCatalogRecordUsed(domain.state, 'budgetGroups', groupDraft.id, planningPlans)
    : false;

  return (
    <section aria-label="Configurações" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
            <Settings2 className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Configurações</h2>
            <p className="text-xs text-muted-foreground">Gerencie grupos, categorias, pagamentos e cópias de segurança</p>
          </div>
        </div>
        {onOpenOnboarding && (
          <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={onOpenOnboarding}>
            <HelpCircle className="mr-1.5 h-4 w-4" />
            Como funciona
          </Button>
        )}
      </div>

      {domain.readOnly && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Não foi possível recuperar as despesas. Os dados originais foram preservados; alterações estão suspensas.
        </div>
      )}

      {/* Card: Dia de abertura do ciclo financeiro */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <CalendarRange className="h-4 w-4 text-primary" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold">Ciclo financeiro</h3>
              <p className="text-xs text-muted-foreground">
                Escolha o dia de abertura do seu ciclo (1 a 28). Prévia atual:{' '}
                <strong className="text-foreground">{cyclePreviewLabel}</strong>
              </p>
              <p className="text-xs text-muted-foreground">
                Ao alterar o dia, os ciclos já cadastrados são ajustados automaticamente sem perder lançamentos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <Select
              value={String(cycleDayDraft)}
              onValueChange={val => setCycleDayDraft(Number(val))}
              disabled={domain.readOnly}
            >
              <SelectTrigger aria-label="Dia de abertura do ciclo" className="h-11 w-28 text-xs sm:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CYCLE_DAY_OPTIONS.map(day => (
                  <SelectItem key={day} value={String(day)}>
                    Dia {day}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant={cycleDayDirty ? 'default' : 'outline'}
              disabled={domain.readOnly || !cycleDayDirty}
              onClick={() => setConfirmCycleDayOpen(true)}
              className="h-11 gap-1.5 px-3 sm:h-9"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar dia
            </Button>
          </div>
        </div>
      </div>

      <Tabs
        value={subTab}
        onValueChange={v => setSubTab(v as typeof subTab)}
        className="space-y-4"
      >
        <TabsList className="grid h-auto w-full max-w-lg grid-cols-2 gap-1 rounded-2xl border border-border bg-card p-1 shadow-card sm:grid-cols-4">
          <TabsTrigger value="groups" className="min-h-11 rounded-xl py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm hover:bg-secondary/70 sm:min-h-9">
            Grupos
          </TabsTrigger>
          <TabsTrigger value="categories" className="min-h-11 rounded-xl py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm hover:bg-secondary/70 sm:min-h-9">
            Categorias
          </TabsTrigger>
          <TabsTrigger value="paymentMethods" className="min-h-11 rounded-xl py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm hover:bg-secondary/70 sm:min-h-9">
            Pagamentos
          </TabsTrigger>
          <TabsTrigger value="backup" className="min-h-11 rounded-xl py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm hover:bg-secondary/70 sm:min-h-9">
            Backup
          </TabsTrigger>
        </TabsList>

        {/* Sub-aba 1: Grupos Orçamentários */}
        <TabsContent value="groups">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Grupos orçamentários</h3>
                <p className="text-xs text-muted-foreground">
                  Reordene, inative, crie novos grupos e escolha quais tipos de gasto cada grupo aceita.
                </p>
              </div>
              <Button
                className="h-11 sm:h-9"
                disabled={domain.readOnly}
                onClick={() =>
                  setGroupDraft({
                    name: '',
                    icon: 'paw',
                    color: 'cyan',
                    active: true,
                    allowedNatures: ['avulso', 'recorrente', 'parcelado'],
                  })
                }
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Novo grupo
              </Button>
            </div>

            <ul className="divide-y divide-border">
              {editableGroups.map((group, index) => {
                const Icon = getGroupIcon(group.icon);
                const styles = getGroupColorStyles(group.color);
                return (
                  <li key={group.id} className={`flex flex-wrap items-center justify-between gap-3 py-3.5 ${group.active ? '' : 'opacity-60'}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.badgeClass}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{group.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {group.allowedNatures.map(n => natureLabels[n]).join(', ')} · {group.active ? 'Ativo' : 'Inativo'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 sm:h-9 sm:w-9"
                        disabled={domain.readOnly || index === 0}
                        aria-label={`Subir ${group.name}`}
                        title="Subir na ordem"
                        onClick={() => moveGroup(index, -1)}
                      >
                        <ArrowUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 sm:h-9 sm:w-9"
                        disabled={domain.readOnly || index === editableGroups.length - 1}
                        aria-label={`Descer ${group.name}`}
                        title="Descer na ordem"
                        onClick={() => moveGroup(index, 1)}
                      >
                        <ArrowDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 sm:h-9 sm:w-9"
                        disabled={domain.readOnly}
                        aria-label={`Editar ${group.name}`}
                        title={`Editar ${group.name}`}
                        onClick={() =>
                          setGroupDraft({
                            id: group.id,
                            name: group.name,
                            icon: group.icon,
                            color: group.color,
                            active: group.active,
                            allowedNatures: [...group.allowedNatures],
                          })
                        }
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <div className="flex min-h-11 items-center pl-1 sm:min-h-9">
                        <Switch
                          checked={group.active}
                          aria-label={`Ativar ${group.name}`}
                          disabled={domain.readOnly}
                          onCheckedChange={active => {
                            if (domain.mutate(state => saveBudgetGroup(state, { id: group.id, name: group.name, icon: group.icon, color: group.color, active }))) {
                              toast.success(active ? `Grupo "${group.name}" ativado.` : `Grupo "${group.name}" inativado.`);
                            }
                          }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {residualGroup && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    {(() => {
                      const ResidualIcon = getGroupIcon(residualGroup.icon);
                      return <ResidualIcon className="h-4 w-4" />;
                    })()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">{residualGroup.name}</span>
                      <span className="whitespace-nowrap rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                        Obrigatório · Residual
                      </span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">Absorve automaticamente o restante do limite e alimenta o ritmo diário.</p>
                  </div>
                </div>
                <span className="font-medium text-muted-foreground">Sempre por último</span>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Sub-abas 2 e 3: Categorias e Pagamentos */}
        {(['categories', 'paymentMethods'] as const).map(key => {
          const records = Object.values(key === 'paymentMethods' ? domain.state.paymentMethods : domain.state.categories)
            .map(record => ({
              id: record.id,
              name: record.name,
              active: record.active,
              type: key === 'paymentMethods' ? domain.state.paymentMethods[record.id]?.type : undefined,
            }))
            .sort((a, b) => {
              if (a.active !== b.active) return a.active ? -1 : 1;
              return a.name.localeCompare(b.name, 'pt-BR');
            });

          return (
            <TabsContent key={key} value={key}>
              <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold">{key === 'categories' ? 'Categorias de gastos' : 'Formas de pagamento'}</h3>
                    <p className="text-xs text-muted-foreground">
                      {key === 'categories'
                        ? 'Registros já usados em lançamentos podem ser inativados para preservar o histórico.'
                        : 'Cartões, Pix e contas disponíveis nos lançamentos.'}
                    </p>
                  </div>
                  <Button
                    className="h-11 sm:h-9"
                    disabled={domain.readOnly}
                    onClick={() => setCatalogDraft({ kind: key, name: '', active: true, type: 'cartao_credito' })}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    {key === 'categories' ? 'Nova categoria' : 'Nova forma'}
                  </Button>
                </div>

                <div className="divide-y divide-border">
                  {records.map(record => {
                    const used = isCatalogRecordUsed(domain.state, key, record.id);
                    const isInvestmentCategory = record.id === 'category-investimento';
                    return (
                      <div key={record.id} className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${record.active ? '' : 'opacity-60'}`}>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium">{record.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {record.active ? 'Ativo' : 'Inativo'}
                            {record.type && record.type !== 'outros' ? ` · ${paymentTypes[record.type]}` : ''}
                            {isInvestmentCategory
                              ? ' · Obrigatória para investimentos'
                              : used
                                ? ' · Em uso no histórico'
                                : ''}
                          </p>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 sm:shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            aria-label={`Editar ${record.name}`}
                            title={`Editar ${record.name}`}
                            disabled={domain.readOnly}
                            onClick={() => setCatalogDraft({ kind: key, id: record.id, name: record.name, active: record.active, type: record.type ?? 'cartao_credito' })}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            aria-label={`Excluir ${record.name}`}
                            title={used ? 'Em uso no histórico; use inativar' : `Excluir ${record.name}`}
                            disabled={domain.readOnly || used}
                            onClick={() => setPendingDelete({ kind: key, id: record.id, name: record.name })}
                          >
                            <Trash2 className={`h-4 w-4 ${used ? 'text-muted-foreground/40' : 'text-destructive'}`} />
                          </Button>
                          <div className="flex min-h-11 items-center pl-1 sm:min-h-9">
                            <Switch
                              checked={record.active}
                              aria-label={`Ativar ${record.name}`}
                              disabled={domain.readOnly || isInvestmentCategory}
                              onCheckedChange={active => {
                                if (domain.mutate(state => saveExpenseCatalogRecord(state, key, { ...record, active }))) {
                                  toast.success(active ? `"${record.name}" ativado.` : `"${record.name}" inativado.`);
                                }
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </TabsContent>
          );
        })}

        {/* Sub-aba 4: Backup e Portabilidade */}
        <TabsContent value="backup">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card">
            <div>
              <h3 className="text-sm font-bold">Exportar e restaurar dados</h3>
              <p className="text-xs text-muted-foreground">
                Baixe uma cópia de segurança com todos os seus ciclos, metas e lançamentos ou restaure um arquivo salvo anteriormente.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <BackupControls exportBackup={exportBackup} restoreBackup={restoreBackup} />
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Recursos avançados (ocultos por padrão — DEC-014 / DEC-017) */}
      {(onToggleClosingCheck || onToggleAbsorbOverrun) && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold">Recursos avançados</h3>
              <p className="text-xs text-muted-foreground">
                Opções extras de conferência e ajuste automático que ficam ocultas por padrão.
              </p>
            </div>
            {onToggleClosingCheck && (
              <label
                htmlFor="settings-closing-check-toggle"
                className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-border/80 bg-secondary/20 px-3.5 py-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    Conferência de fechamento de ciclo
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Mostra um comparativo opcional entre o saldo esperado no app e o valor real da sua conta na aba Planejamento.
                  </span>
                </div>
                <Switch
                  id="settings-closing-check-toggle"
                  checked={closingCheckEnabled}
                  onCheckedChange={onToggleClosingCheck}
                  aria-label="Conferência de fechamento de ciclo"
                />
              </label>
            )}
            {onToggleAbsorbOverrun && (
              <label
                htmlFor="settings-diarias-overrun-toggle"
                className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-border/80 bg-secondary/20 px-3.5 py-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    Ajustar Gastos diários com estouros
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Estouros de outros grupos reduzem o ritmo disponível de Gastos diários sem alterar os % salvos no Planejamento.
                  </span>
                </div>
                <Switch
                  id="settings-diarias-overrun-toggle"
                  checked={absorbOverrunEnabled}
                  onCheckedChange={onToggleAbsorbOverrun}
                  aria-label="Ajustar Gastos diários com estouros"
                />
              </label>
            )}
          </div>
        </div>
      )}

      {/* Modal: Confirmar alteração do dia de abertura do ciclo (F1 / DEC-011) */}
      <Dialog open={confirmCycleDayOpen} onOpenChange={setConfirmCycleDayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Alterar início do ciclo financeiro?</DialogTitle>
            <DialogDescription>
              Seu ciclo passará a abrir no <strong>Dia {cycleDayDraft}</strong> (atualmente Dia {cycleStartDay}). Prévia: <strong>{cyclePreviewLabel}</strong>.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
            Seus planejamentos, lançamentos, recorrências e parcelamentos serão ajustados para as novas datas sem perda de histórico. A página será recarregada ao confirmar.
          </p>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setConfirmCycleDayOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="h-11 sm:h-10"
              disabled={domain.readOnly}
              onClick={() => {
                setConfirmCycleDayOpen(false);
                onChangeCycleStartDay(cycleDayDraft);
              }}
            >
              Confirmar e aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Criar / Editar Grupo Orçamentário (F7, F8, F9, F17, F18) */}
      <Dialog open={groupDraft !== null} onOpenChange={open => { if (!open) setGroupDraft(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto p-4 sm:p-6" onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{groupDraft?.id ? 'Editar grupo' : 'Novo grupo'}</DialogTitle>
            <DialogDescription>
              Defina o nome, aparência e os tipos de despesa aceitos neste grupo.
            </DialogDescription>
          </DialogHeader>
          {groupDraft && (
            <form
              className="space-y-4"
              onSubmit={event => {
                event.preventDefault();
                const isEdit = Boolean(groupDraft.id);
                if (domain.mutate(state => saveBudgetGroup(state, groupDraft))) {
                  toast.success(isEdit ? 'Grupo atualizado.' : 'Grupo criado.');
                  setGroupDraft(null);
                }
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="group-name">Nome do grupo</Label>
                <Input
                  id="group-name"
                  required
                  className="h-11"
                  placeholder="Ex: Pet, Educação, Lazer"
                  value={groupDraft.name}
                  onChange={e => setGroupDraft({ ...groupDraft, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="group-icon">Ícone</Label>
                  <Select value={groupDraft.icon} onValueChange={icon => setGroupDraft({ ...groupDraft, icon })}>
                    <SelectTrigger id="group-icon" aria-label="Ícone" className="h-11">
                      <SelectValue>
                        <span className="flex items-center gap-2">
                          <SelectedGroupIcon className="h-4 w-4 shrink-0" />
                          <span>{selectedIconOption?.label ?? 'Selecionar'}</span>
                        </span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {groupIconOptions.map(opt => {
                        const OptIcon = opt.icon;
                        return (
                          <SelectItem key={opt.value} value={opt.value}>
                            <span className="flex items-center gap-2">
                              <OptIcon className="h-4 w-4 shrink-0" />
                              <span>{opt.label}</span>
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="group-color">Cor do card</Label>
                  <Select
                    value={groupDraft.color}
                    onValueChange={color => setGroupDraft({ ...groupDraft, color: color as BudgetGroupRecord['color'] })}
                  >
                    <SelectTrigger id="group-color" aria-label="Cor do card" className="h-11">
                      <SelectValue>
                        <span className="flex items-center gap-2">
                          <span className={`h-3 w-3 shrink-0 rounded-full ${selectedColorOption?.dotClass ?? 'bg-primary'}`} />
                          <span>{selectedColorOption?.label ?? 'Selecionar'}</span>
                        </span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {groupColorOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <span className="flex items-center gap-2">
                            <span className={`h-3 w-3 shrink-0 rounded-full ${opt.dotClass}`} />
                            <span>{opt.label}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tipos de gasto aceitos neste grupo</Label>
                <div className="flex flex-wrap gap-2">
                  {(['avulso', 'recorrente', 'parcelado'] as const).map(natureKey => {
                    const checked = groupDraft.allowedNatures.includes(natureKey);
                    const isOnlyOne = checked && groupDraft.allowedNatures.length === 1;
                    return (
                      <label
                        key={natureKey}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium transition-colors hover:bg-secondary/50 sm:min-h-9"
                      >
                        <Checkbox
                          aria-label={natureLabels[natureKey]}
                          checked={checked}
                          disabled={isOnlyOne}
                          onCheckedChange={next => {
                            const shouldAdd = next === true;
                            const updated = shouldAdd
                              ? [...groupDraft.allowedNatures, natureKey]
                              : groupDraft.allowedNatures.filter(n => n !== natureKey);
                            if (updated.length > 0) {
                              setGroupDraft({ ...groupDraft, allowedNatures: updated });
                            }
                          }}
                        />
                        <span>{natureLabels[natureKey]}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Selecione pelo menos 1 tipo. O botão + Adicionar do grupo abrirá os campos conforme essa escolha.
                </p>
              </div>

              {groupDraft.id && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    {editingGroupUsed
                      ? 'Grupo já utilizado no histórico; use inativar na lista para preservá-lo.'
                      : 'Este grupo não possui lançamentos nem metas vinculados.'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 gap-1.5 text-destructive hover:text-destructive"
                    disabled={domain.readOnly || editingGroupUsed}
                    onClick={() => {
                      const target = { kind: 'budgetGroups' as const, id: groupDraft.id!, name: groupDraft.name };
                      setGroupDraft(null);
                      setPendingDelete(target);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                    Excluir grupo
                  </Button>
                </div>
              )}

              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setGroupDraft(null)}>
                  Cancelar
                </Button>
                <Button type="submit" className="h-11 sm:h-10" disabled={domain.readOnly}>
                  Salvar grupo
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Criar / Editar Categoria ou Forma de Pagamento (F7, F5) */}
      <Dialog open={catalogDraft !== null} onOpenChange={open => { if (!open) setCatalogDraft(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto p-4 sm:p-6" onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>
              {catalogDraft?.id
                ? catalogDraft.kind === 'categories' ? 'Editar categoria' : 'Editar forma de pagamento'
                : catalogDraft?.kind === 'categories' ? 'Nova categoria' : 'Nova forma de pagamento'}
            </DialogTitle>
            <DialogDescription>
              {catalogDraft?.kind === 'categories'
                ? 'Escolha um nome claro para organizar seus gastos.'
                : 'Informe o nome e o tipo para facilitar o filtro nos relatórios.'}
            </DialogDescription>
          </DialogHeader>
          {catalogDraft && (
            <form
              className="space-y-4"
              onSubmit={event => {
                event.preventDefault();
                const isEdit = Boolean(catalogDraft.id);
                const label = catalogDraft.kind === 'categories' ? 'Categoria' : 'Forma de pagamento';
                if (domain.mutate(state => saveExpenseCatalogRecord(state, catalogDraft.kind, catalogDraft))) {
                  toast.success(isEdit ? `${label} atualizada.` : `${label} criada.`);
                  setCatalogDraft(null);
                }
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="settings-catalog-name">Nome</Label>
                <Input
                  id="settings-catalog-name"
                  className="h-11"
                  value={catalogDraft.name}
                  onChange={e => setCatalogDraft({ ...catalogDraft, name: e.target.value })}
                  required
                />
              </div>
              {catalogDraft.kind === 'paymentMethods' && (
                <div className="space-y-1.5">
                  <Label htmlFor="settings-payment-type">Tipo de pagamento</Label>
                  <Select
                    value={catalogDraft.type}
                    onValueChange={type => setCatalogDraft({ ...catalogDraft, type: type as PaymentMethod['type'] })}
                  >
                    <SelectTrigger id="settings-payment-type" aria-label="Tipo de pagamento" className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(paymentTypes).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setCatalogDraft(null)}>
                  Cancelar
                </Button>
                <Button type="submit" className="h-11 sm:h-10" disabled={domain.readOnly}>
                  Salvar
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Confirmação explícita de exclusão (F3) */}
      <Dialog open={pendingDelete !== null} onOpenChange={open => { if (!open) setPendingDelete(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir &ldquo;{pendingDelete?.name}&rdquo;?</DialogTitle>
            <DialogDescription>
              Esta ação remove o registro permanentemente e não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setPendingDelete(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11 sm:h-10"
              disabled={domain.readOnly}
              onClick={() => {
                if (!pendingDelete) return;
                const target = pendingDelete;
                const ok = domain.mutate(state =>
                  target.kind === 'budgetGroups'
                    ? deleteUnusedCatalogRecord(state, 'budgetGroups', target.id, planningPlans)
                    : deleteUnusedCatalogRecord(state, target.kind, target.id)
                );
                if (ok) {
                  toast.success(`"${target.name}" excluído.`);
                  setPendingDelete(null);
                }
              }}
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
