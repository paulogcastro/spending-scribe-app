import { useMemo, useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { useFinancialCycles } from '@/hooks/useFinancialCycles';
import { CycleSelector } from '@/components/CycleSelector';
import { CyclePlanningSection } from '@/components/CyclePlanningSection';
import { financialPeriods } from '@/lib/financialPeriods';
import { useCyclePlanning } from '@/hooks/useCyclePlanning';
import { Receipt, Target, Plus, Settings2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CycleExpenses } from '@/components/CycleExpenses';
import { CycleOverview } from '@/components/CycleOverview';
import { SettingsSection } from '@/components/SettingsSection';
import { CycleExpenseDialog, type CycleExpenseEditor } from '@/components/CycleExpenseDialog';
import { useExpenseDomain } from '@/hooks/useExpenseDomain';
import {
  getBudgetGroupsMap,
  getOrderedBudgetGroups,
  isExpenseNatureCompatible,
  localExpenseDate,
  materializePendingCommitments,
  type ManualExpenseGroup,
  type ExpenseOccurrence,
} from '@/lib/expenseDomain';
import { computeCycleOverview } from '@/lib/cycleOverview';
import { getFinancialCycle } from '@/lib/financialCycles';
import { applyBackup, buildBackup, MONTHS_STORAGE_KEY, type FinanceBackup } from '@/lib/backup';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AuthControls } from '@/components/AuthControls';
import { AuthGateScreen } from '@/components/AuthGateScreen';
import { BrandLogo } from '@/components/BrandLogo';
import { InstallAppButton } from '@/components/InstallAppButton';
import { OnboardingDialog, ONBOARDING_STORAGE_KEY } from '@/components/OnboardingDialog';
import { GuidedTour, PENDING_TOUR_STORAGE_KEY } from '@/components/GuidedTour';
import { useCloudAuth } from '@/hooks/useCloudAuth';
import { hasMeaningfulLocalData, readLocalFinanceSnapshot } from '@/lib/cloudSync';
import { consumePostReloadNotice } from '@/lib/postReloadNotice';
import type { MonthlyData } from '@/types/finance';

const CLOSING_CHECK_FEATURE_KEY = 'dindin-feature-closing-check-v1';
const DIARIAS_OVERRUN_FEATURE_KEY = 'dindin-feature-diarias-overrun-v1';

type MainTab = 'cycle-expenses' | 'planning' | 'settings';

const navItems: { id: MainTab; label: string; icon: typeof Receipt }[] = [
  { id: 'cycle-expenses', label: 'Despesas', icon: Receipt },
  { id: 'planning', label: 'Planejamento', icon: Target },
  { id: 'settings', label: 'Configurações', icon: Settings2 },
];

const Index = () => {
  const [pendingTourFromOnboarding] = useState(() => {
    if (typeof sessionStorage === 'undefined') return false;
    if (sessionStorage.getItem(PENDING_TOUR_STORAGE_KEY) !== '1') return false;
    sessionStorage.removeItem(PENDING_TOUR_STORAGE_KEY);
    return true;
  });
  const [postReloadNotice] = useState(() => consumePostReloadNotice());
  const [activeTab, setActiveTab] = useState<MainTab>(() =>
    pendingTourFromOnboarding ? 'planning' : postReloadNotice?.tab ?? 'cycle-expenses'
  );
  const [tourOpen, setTourOpen] = useState(pendingTourFromOnboarding);
  const [expenseEditor, setExpenseEditor] = useState<CycleExpenseEditor | null>(null);
  const [planningDirty, setPlanningDirty] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<{ source: 'planning' | 'settings'; action: () => void } | null>(null);
  const [closingCheckEnabled, setClosingCheckEnabled] = useState<boolean>(() => {
    try {
      const value = localStorage.getItem(CLOSING_CHECK_FEATURE_KEY);
      return value === '1' || value === 'true';
    } catch {
      return false;
    }
  });
  const [absorbOverrunInDiarias, setAbsorbOverrunInDiarias] = useState<boolean>(() => {
    try {
      const value = localStorage.getItem(DIARIAS_OVERRUN_FEATURE_KEY);
      return value === '1' || value === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleClosingCheck = useCallback((enabled: boolean) => {
    try {
      if (enabled) localStorage.setItem(CLOSING_CHECK_FEATURE_KEY, '1');
      else localStorage.removeItem(CLOSING_CHECK_FEATURE_KEY);
    } catch {
      // ignore storage errors
    }
    setClosingCheckEnabled(enabled);
    toast.success(
      enabled
        ? 'Conferência de fechamento ativada na aba Planejamento.'
        : 'Conferência de fechamento ocultada.'
    );
  }, []);

  const handleToggleAbsorbOverrun = useCallback((enabled: boolean) => {
    try {
      if (enabled) localStorage.setItem(DIARIAS_OVERRUN_FEATURE_KEY, '1');
      else localStorage.removeItem(DIARIAS_OVERRUN_FEATURE_KEY);
    } catch {
      // ignore storage errors
    }
    setAbsorbOverrunInDiarias(enabled);
    toast.success(
      enabled
        ? 'Gastos diários agora absorvem estouros de outros grupos.'
        : 'Ajuste automático de Gastos diários desativado.'
    );
  }, []);

  useEffect(() => {
    if (postReloadNotice?.message) {
      toast.success(postReloadNotice.message);
    }
  }, [postReloadNotice]);
  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1') return false;
    try {
      return !hasMeaningfulLocalData(readLocalFinanceSnapshot());
    } catch {
      return false;
    }
  });
  const { cycle, startDay, navigate, goToCurrent, changeStartDay } = useFinancialCycles();
  const periods = financialPeriods(cycle.id);
  const cyclePlanning = useCyclePlanning(cycle.id);
  const domain = useExpenseDomain();
  const { mutate: mutateDomain } = domain;
  const syncTriggerKey = useMemo(
    () => JSON.stringify([cycle.id, startDay, cyclePlanning.plans, domain.state]),
    [cycle.id, startDay, cyclePlanning.plans, domain.state]
  );
  const cloudAuth = useCloudAuth(syncTriggerKey);
  const todayCycle = getFinancialCycle(new Date(), startDay).id;
  useEffect(() => {
    mutateDomain(state => materializePendingCommitments(state, cycle.id, todayCycle));
  }, [mutateDomain, cycle.id, todayCycle, domain.state.recurringDefinitions, domain.state.installmentDefinitions]);

  const guardUnsavedLeave = useCallback((action: () => void) => {
    if (activeTab === 'planning' && planningDirty) {
      setPendingLeave({ source: 'planning', action });
      return;
    }
    if (activeTab === 'settings' && settingsDirty) {
      setPendingLeave({ source: 'settings', action });
      return;
    }
    action();
  }, [activeTab, planningDirty, settingsDirty]);

  const selectTab = useCallback((nextTab: MainTab) => {
    if (nextTab === activeTab) return;
    guardUnsavedLeave(() => {
      setPlanningDirty(false);
      setSettingsDirty(false);
      setActiveTab(nextTab);
    });
  }, [activeTab, guardUnsavedLeave]);

  const navigateCycle = (direction: -1 | 1) => {
    guardUnsavedLeave(() => {
      setExpenseEditor(null);
      setPlanningDirty(false);
      setSettingsDirty(false);
      navigate(direction);
    });
  };
  const startExpense = useCallback((group: ManualExpenseGroup = 'diarias') => setExpenseEditor({ group, input: { description: '', amount: 0, categoryId: '', paymentMethodId: '', date: localExpenseDate(), note: '' } }), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (activeTab !== 'cycle-expenses' || expenseEditor || onboardingOpen || tourOpen || domain.readOnly) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.toLowerCase() !== 'n') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.getAttribute('role') === 'combobox')) return;
      event.preventDefault();
      startExpense();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, expenseEditor, onboardingOpen, tourOpen, domain.readOnly, startExpense]);
  const editExpense = (item: ExpenseOccurrence) => {
    const groupsMap = getBudgetGroupsMap(domain.state);
    if (item.nature !== 'avulso' || !isExpenseNatureCompatible(item.group, 'avulso', groupsMap)) return;
    setExpenseEditor({ group: item.group, id: item.id, input: { description: item.description, amount: item.amount, categoryId: item.categoryId, paymentMethodId: item.paymentMethodId, date: item.date, note: item.note ?? '' } });
  };

  const exportBackup = useCallback((): FinanceBackup => {
    let legacyMonths: Record<string, MonthlyData> = {};
    try {
      const raw = localStorage.getItem(MONTHS_STORAGE_KEY);
      if (raw) legacyMonths = JSON.parse(raw);
    } catch {
      legacyMonths = {};
    }
    return buildBackup(localStorage, legacyMonths);
  }, []);

  const restoreBackup = useCallback(
    (backup: FinanceBackup, options?: { allowCorruptedOverwrite?: boolean }) =>
      applyBackup(localStorage, backup, options),
    []
  );

  if (cloudAuth.isConfigured && cloudAuth.loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm">Verificando sua sessão...</p>
      </div>
    );
  }

  if (cloudAuth.isConfigured && !cloudAuth.user) {
    return <AuthGateScreen auth={cloudAuth} />;
  }

  const overview = computeCycleOverview(cyclePlanning.planning, domain.state, new Date(), {
    absorbOverrunInDiarias,
  });
  const allOrderedGroups = getOrderedBudgetGroups(domain.state, true);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container py-3 sm:py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <BrandLogo size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">DinDin Flow</h1>
                  <span className="hidden rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary min-[420px]:inline-flex">
                    Por ciclos
                  </span>
                </div>
                <p className="hidden text-xs text-muted-foreground sm:block sm:text-sm">
                  Controle de gastos pessoais
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <InstallAppButton />
              <AuthControls auth={cloudAuth} />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="container space-y-5 pb-36 pt-4 sm:space-y-6 sm:pb-8 sm:pt-6">
        {/* Barra superior: Seletor de ciclo + Segmented Control (Desktop) + Nova despesa */}
        <div className="sticky top-0 z-20 flex flex-col gap-3 border-b border-border/60 bg-background py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <div className="lg:justify-self-start">
            <CycleSelector
              cycle={cycle}
              onNavigate={navigateCycle}
              onSelectCurrent={() => {
                guardUnsavedLeave(() => {
                  setExpenseEditor(null);
                  setPlanningDirty(false);
                  setSettingsDirty(false);
                  goToCurrent();
                });
              }}
            />
          </div>

          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-1 rounded-2xl border border-border bg-card p-1 shadow-card sm:order-3 sm:inline-flex sm:w-full sm:justify-center lg:order-none lg:w-auto lg:justify-self-center"
          >
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => selectTab(id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="lg:justify-self-end">
            {activeTab === 'cycle-expenses' && (
              <Button
                data-tour="new-expense-btn"
                className="fixed bottom-20 right-4 z-30 h-12 gap-2 rounded-full px-5 shadow-lg sm:static sm:bottom-auto sm:right-auto sm:z-auto sm:h-11 sm:w-auto sm:rounded-xl sm:px-4 sm:shadow-sm"
                disabled={domain.readOnly}
                onClick={() => startExpense()}
              >
                <Plus className="h-4 w-4" />
                Nova despesa
              </Button>
            )}
          </div>
        </div>

        {activeTab === 'cycle-expenses' && (
          <div className="space-y-6">
            <CycleOverview
              planning={cyclePlanning.planning}
              domain={domain.state}
              periodLabel={periods.cycle.label}
              readOnly={cyclePlanning.readOnly || domain.readOnly}
              overview={overview}
              onGoToPlanning={() => setActiveTab('planning')}
            />
            <CycleExpenses
              key={cycle.id}
              cycleId={cycle.id}
              periodLabel={periods.cycle.label}
              domain={domain}
              subgoals={overview.subgoals}
              diariasOverrun={
                overview.diariasOverrunDiscount > 0
                  ? {
                      discount: overview.diariasOverrunDiscount,
                      effectiveGoal: overview.effectiveDiariasGoal,
                      remaining: overview.pace.remaining,
                    }
                  : undefined
              }
              onAdd={startExpense}
              onEdit={editExpense}
            />
          </div>
        )}

        {activeTab === 'planning' && (
          <CyclePlanningSection
            key={cycle.id}
            cycleId={cycle.id}
            cyclePlanning={cyclePlanning}
            budgetGroups={allOrderedGroups}
            availableToInvest={overview.availableToInvest}
            totalDays={overview.pace.totalDays}
            closingCheckEnabled={closingCheckEnabled}
            closingSummary={{
              income: overview.income,
              expenses: overview.expenses,
              expectedClosingBalance: overview.expectedClosingBalance,
            }}
            onDirtyChange={setPlanningDirty}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsSection
            domain={domain}
            planningPlans={cyclePlanning.plans}
            cycleStartDay={startDay}
            onChangeCycleStartDay={day => changeStartDay(day, { returnToSettings: true })}
            exportBackup={exportBackup}
            restoreBackup={restoreBackup}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onDirtyChange={setSettingsDirty}
            closingCheckEnabled={closingCheckEnabled}
            onToggleClosingCheck={handleToggleClosingCheck}
            absorbOverrunEnabled={absorbOverrunInDiarias}
            onToggleAbsorbOverrun={handleToggleAbsorbOverrun}
          />
        )}
      </main>

      {/* Bottom Navigation Bar fixa no celular */}
      <nav
        aria-label="Navegação principal mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 gap-1 border-t border-border bg-card/95 px-2 py-1.5 backdrop-blur-md pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-xs transition-colors ${
                active
                  ? 'bg-primary/15 font-semibold text-primary'
                  : 'font-medium text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <CycleExpenseDialog
        key={cycle.id}
        editor={expenseEditor}
        onChange={setExpenseEditor}
        onClose={() => setExpenseEditor(null)}
        cycleId={cycle.id}
        periodLabel={periods.cycle.label}
        domain={domain}
      />

      <OnboardingDialog
        open={onboardingOpen && !cloudAuth.pendingMigration}
        cycleStartDay={startDay}
        onSaveCycleStartDay={changeStartDay}
        onClose={() => setOnboardingOpen(false)}
        onStartPlanning={() => {
          setActiveTab('planning');
          setTourOpen(true);
        }}
      />

      <GuidedTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onSelectTab={setActiveTab}
      />

      <Dialog open={pendingLeave !== null} onOpenChange={open => { if (!open) setPendingLeave(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingLeave?.source === 'settings'
                ? 'Alterações pendentes nas configurações'
                : 'Alterações pendentes no planejamento'}
            </DialogTitle>
            <DialogDescription>
              {pendingLeave?.source === 'settings'
                ? 'Você alterou o dia de abertura do ciclo e ainda não salvou. Se sair agora, essa escolha será descartada.'
                : 'Você editou valores no planejamento deste ciclo e ainda não salvou. Se sair agora, essas alterações serão descartadas.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={() => setPendingLeave(null)}>
              Continuar editando
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11 sm:h-10"
              onClick={() => {
                const action = pendingLeave?.action;
                setPendingLeave(null);
                setPlanningDirty(false);
                setSettingsDirty(false);
                action?.();
              }}
            >
              Descartar e sair
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Index;
