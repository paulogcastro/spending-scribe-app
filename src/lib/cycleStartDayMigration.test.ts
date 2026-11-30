import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CYCLE_STORAGE_KEY,
  adjacentCycle,
  cycleDisplayEndDate,
  getFinancialCycle,
  loadCycleState,
  saveCycleState,
  selectFinancialCycle,
} from './financialCycles';
import {
  PLANNING_STORAGE_KEY,
  createEmptyPlanning,
  loadPlanningState,
  savePlanningState,
  setDistributionPercent,
  setInvestmentBaseGoal,
  setPlannedSalary,
  setReceivedSalary,
  upsertPlanning,
} from './cyclePlanning';
import {
  EXPENSE_DOMAIN_STORAGE_KEY,
  addCommitment,
  addManualExpense,
  createExpenseDomainState,
  loadExpenseDomainState,
  materializePendingCommitments,
  plannedCommitments,
  saveExpenseDomainState,
} from './expenseDomain';
import { computeCycleOverview, computeCycleReport } from './cycleOverview';
import { applyCycleStartDayChange } from './cycleStartDayMigration';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('Cenário 1: novo usuário configura ciclo dia 16 (16 a 15) com planejamento, recorrência dia 10 e parcelamento 3x', () => {
  const storage = memoryStorage();
  const today = new Date(2026, 10, 30, 12, 0, 0); // 30/11/2026

  // Usuário cria conta e escolhe dia 16 no onboarding
  const initialCycles = loadCycleState(storage, today, 16);
  saveCycleState(storage, initialCycles);
  assert.equal(initialCycles.selectedCycleId, '2026-11-16');
  assert.equal(initialCycles.startDay, 16);
  assert.equal(cycleDisplayEndDate('2026-11-16'), '2026-12-15');
  assert.equal(getFinancialCycle(new Date(2026, 10, 15), 16).id, '2026-10-16');
  assert.equal(getFinancialCycle(new Date(2026, 11, 16), 16).id, '2026-12-16');

  // Planejamento no ciclo 16/11 a 15/12
  let plan = createEmptyPlanning('2026-11-16');
  plan = setPlannedSalary(plan, 6000);
  plan = setReceivedSalary(plan, 6000);
  plan = setInvestmentBaseGoal(plan, 1000);
  plan = setDistributionPercent(plan, 'fixos', 20);
  plan = setDistributionPercent(plan, 'parcelados', 20);
  savePlanningState(storage, upsertPlanning({ version: 1, plans: {} }, plan));

  // Despesa avulsa + Recorrência (vencimento dia 10 -> cai em 10/12!) + Parcelado 3x
  let domain = createExpenseDomainState();
  domain = addManualExpense(domain, '2026-11-16', 'diarias', {
    description: 'Supermercado',
    amount: 400,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-11-25',
  });
  domain = addCommitment(domain, 'recorrente', {
    description: 'Internet',
    amount: 150,
    group: 'fixos',
    categoryId: 'category-moradia',
    paymentMethodId: 'payment-pix',
    startCycleId: '2026-11-16',
    dayOfMonth: 10,
    totalInstallments: 1,
  });
  domain = addCommitment(domain, 'parcelado', {
    description: 'Tênis',
    amount: 200,
    group: 'parcelados',
    categoryId: 'category-lazer',
    paymentMethodId: 'payment-credito',
    startCycleId: '2026-11-16',
    dayOfMonth: 16,
    totalInstallments: 3,
  });
  domain = materializePendingCommitments(domain, '2026-11-16', '2026-11-16');
  saveExpenseDomainState(storage, domain);

  const novItems = domain.cycles['2026-11-16'];
  assert.equal(novItems.length, 3);
  const internet = novItems.find(i => i.description === 'Internet');
  const tenis = novItems.find(i => i.description === 'Tênis');
  assert.equal(internet?.date, '2026-12-10'); // dia 10 < 16 cai no mês seguinte (dezembro)
  assert.deepEqual(tenis?.installment, { number: 1, total: 3 });

  // Projeção nos ciclos seguintes (16/12 e 16/01)
  const decPlanned = plannedCommitments(domain, '2026-12-16');
  const janPlanned = plannedCommitments(domain, '2027-01-16');
  const febPlanned = plannedCommitments(domain, '2027-02-16');
  assert.deepEqual(decPlanned.find(i => i.description === 'Tênis')?.installment, { number: 2, total: 3 });
  assert.deepEqual(janPlanned.find(i => i.description === 'Tênis')?.installment, { number: 3, total: 3 });
  assert.equal(febPlanned.find(i => i.description === 'Tênis'), undefined);

  // Ritmo diário em 30/11 dentro do ciclo 16/11–15/12 (30 dias totais, 16 dias restantes: 30/11 a 15/12)
  const overview = computeCycleOverview(plan, domain, today);
  assert.equal(overview.pace.totalDays, 30);
  assert.equal(overview.pace.daysRemaining, 16);
  assert.equal(overview.expenses, 750);
  assert.equal(overview.balanceAfterReserve, 4250);
});

test('Cenário 2: usuário existente no dia 4 migra para dia 16 preservando histórico, parcelas, comparativo e rollback', () => {
  const storage = memoryStorage();
  const today = new Date(2026, 10, 30, 12, 0, 0); // 30/11/2026

  // Setup inicial no padrão dia 4 (outubro e novembro preenchidos)
  let cycles = loadCycleState(storage, new Date(2026, 9, 20)); // 2026-10-04
  cycles = selectFinancialCycle(cycles, adjacentCycle('2026-10-04', 1)); // 2026-11-04
  saveCycleState(storage, cycles);

  const planOct = setPlannedSalary(createEmptyPlanning('2026-10-04'), 5000);
  const planNov = setPlannedSalary(createEmptyPlanning('2026-11-04'), 5500);
  let planningState = upsertPlanning({ version: 1, plans: {} }, planOct);
  planningState = upsertPlanning(planningState, planNov);
  savePlanningState(storage, planningState);

  let domain = createExpenseDomainState();
  domain = addManualExpense(domain, '2026-10-04', 'diarias', {
    description: 'Padaria Out',
    amount: 100,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-10-18',
  });
  domain = addManualExpense(domain, '2026-11-04', 'diarias', {
    description: 'Mercado Nov',
    amount: 150,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-11-20',
  });
  domain = addCommitment(domain, 'parcelado', {
    description: 'Notebook',
    amount: 500,
    group: 'parcelados',
    categoryId: 'category-outros',
    paymentMethodId: 'payment-credito',
    startCycleId: '2026-10-04',
    dayOfMonth: 4,
    totalInstallments: 4,
  });
  domain = materializePendingCommitments(domain, '2026-11-04', '2026-11-04');
  saveExpenseDomainState(storage, domain);

  // Executa a migração do dia 4 para o dia 16
  const migrated = applyCycleStartDayChange(storage, 16, today);

  assert.equal(migrated.cycleState.startDay, 16);
  assert.equal(migrated.cycleState.selectedCycleId, '2026-11-16');
  assert.ok(migrated.cycleState.cycles['2026-10-16']);
  assert.ok(migrated.cycleState.cycles['2026-11-16']);

  // Planejamentos preservados nas novas chaves
  const loadedPlanning = loadPlanningState(storage);
  assert.equal(loadedPlanning.plans['2026-10-16'].plannedSalary, 5000);
  assert.equal(loadedPlanning.plans['2026-11-16'].plannedSalary, 5500);

  // Despesas e parcelas preservadas + parcela 3/4 projetada em dezembro
  const loadedDomain = loadExpenseDomainState(storage);
  assert.equal(loadedDomain.cycles['2026-10-16'].length, 2);
  assert.equal(loadedDomain.cycles['2026-11-16'].length, 2);
  assert.deepEqual(
    loadedDomain.cycles['2026-11-16'].find(i => i.description === 'Notebook')?.installment,
    { number: 2, total: 4 }
  );
  assert.deepEqual(
    plannedCommitments(loadedDomain, '2026-12-16').find(i => i.description === 'Notebook')?.installment,
    { number: 3, total: 4 }
  );

  // Relatório comparativo continua funcionando entre 2026-11-16 e 2026-10-16
  const report = computeCycleReport(loadedDomain, '2026-11-16');
  assert.equal(report.total, 650);
  assert.equal(report.previousTotal, 600);
  assert.equal(report.deltaAmount, 50);

  // Simula falha de gravação na última chave -> rollback integral
  const failingStorage = {
    getItem: storage.getItem,
    removeItem: storage.removeItem,
    setItem: (key: string, value: string) => {
      if (key === EXPENSE_DOMAIN_STORAGE_KEY && value.includes('2026-11-20')) {
        throw new Error('QuotaExceededError');
      }
      storage.setItem(key, value);
    },
  };
  const beforeCycleRaw = storage.getItem(CYCLE_STORAGE_KEY);
  const beforePlanRaw = storage.getItem(PLANNING_STORAGE_KEY);
  assert.throws(() => applyCycleStartDayChange(failingStorage, 20, today), /QuotaExceededError/);
  assert.equal(storage.getItem(CYCLE_STORAGE_KEY), beforeCycleRaw);
  assert.equal(storage.getItem(PLANNING_STORAGE_KEY), beforePlanRaw);
});

test('migração preserva salário e metas quando o novo dia ainda não chegou no mês atual (ex.: dia 10 mudando de 4 para 16)', () => {
  const storage = memoryStorage();
  const todayDay10 = new Date(2026, 10, 10, 12, 0, 0); // 10/11/2026

  const cycles = loadCycleState(storage, todayDay10); // 2026-11-04
  saveCycleState(storage, cycles);

  let plan = createEmptyPlanning('2026-11-04');
  plan = setPlannedSalary(plan, 6000);
  plan = setInvestmentBaseGoal(plan, 1200);
  plan = setDistributionPercent(plan, 'casa', 30);
  savePlanningState(storage, upsertPlanning({ version: 1, plans: {} }, plan));
  saveExpenseDomainState(storage, createExpenseDomainState());

  const migrated = applyCycleStartDayChange(storage, 16, todayDay10);
  assert.equal(migrated.cycleState.selectedCycleId, '2026-10-16');

  const loadedPlanning = loadPlanningState(storage);
  assert.equal(loadedPlanning.plans['2026-10-16'].plannedSalary, 6000);
  assert.equal(loadedPlanning.plans['2026-10-16'].investmentBaseGoal, 1200);
  assert.equal(loadedPlanning.plans['2026-10-16'].distribution.casa, 30);
  assert.equal(loadedPlanning.plans['2026-11-16'].plannedSalary, 6000);
});
