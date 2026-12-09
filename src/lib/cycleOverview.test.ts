import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCycleOverview, computeCycleReport, getCyclePace } from './cycleOverview';
import { createEmptyPlanning } from './cyclePlanning';
import {
  createExpenseDomainState,
  deleteUnusedCatalogRecord,
  getOrderedBudgetGroups,
  saveBudgetGroup,
  type ExpenseOccurrence,
} from './expenseDomain';

const local = (year: number, month: number, day: number) => new Date(year, month - 1, day, 22, 30);
test('04–03 inclui hoje e exclui o limite dia 04; semanal é limitado aos dias restantes', () => {
  assert.equal(getCyclePace('2026-11-04', 300, 0, local(2026, 11, 4)).daysRemaining, 30);
  const pace = getCyclePace('2026-11-04', 300, 60, local(2026, 11, 22));
  assert.equal(pace.daysRemaining, 12);
  assert.equal(pace.remaining, 240);
  assert.equal(pace.daily, 20);
  assert.equal(pace.weekly, 140);
  const last = getCyclePace('2026-11-04', 300, 260, local(2026, 12, 3));
  assert.equal(last.daysRemaining, 1);
  assert.equal(last.weekly, 40);
  const closed = getCyclePace('2026-11-04', 300, 260, local(2026, 12, 4));
  assert.equal(closed.daysRemaining, 0);
  assert.equal(closed.daily, 0);
  assert.equal(closed.weekly, 0);
  assert.equal(closed.status, 'closed');
});
test('ciclo futuro usa período inteiro; fevereiro bissexto e virada do ano', () => {
  assert.equal(getCyclePace('2028-02-04', 290, 0, local(2028, 1, 1)).daysRemaining, 29);
  assert.equal(getCyclePace('2027-02-04', 280, 0, local(2027, 2, 4)).daysRemaining, 28);
  assert.equal(getCyclePace('2026-12-04', 310, 0, local(2026, 12, 31)).daysRemaining, 4);
  assert.equal(getCyclePace('2028-02-04', 290, 0, local(2028, 1, 1)).status, 'future');
});
test('meta ultrapassada preserva excesso e não permite disponibilidade negativa; sem meta', () => {
  const over = getCyclePace('2026-11-04', 100, 150, local(2026, 11, 22));
  assert.equal(over.remaining, -50);
  assert.equal(over.daily, 0);
  assert.equal(over.weekly, 0);
  const unset = getCyclePace('2026-11-04', 0, 50, local(2026, 11, 22));
  assert.equal(unset.hasGoal, false);
  assert.equal(unset.daily, 0);
});
test('indicadores usam só o ciclo indexado, suas cinco metas e reserva, sem projeções ou realizações mensais', () => {
  const plan = { ...createEmptyPlanning('2026-11-04'), plannedSalary: 3000, receivedSalary: 2800,
    investmentBaseGoal: 600, extraIncomes: [{ id: 'extra', description: 'Extra', amount: 200 }],
    distribution: { carro: 10, casa: 20, fixos: 10, parcelados: 10 } };
  const domain = createExpenseDomainState();
  const item: ExpenseOccurrence = { id: 'a', cycleId: plan.cycleId, description: 'Compra', amount: 60,
    group: 'diarias', nature: 'avulso', origin: 'manual', date: '2027-01-01', categoryId: 'category-alimentacao', paymentMethodId: 'payment-credito' };
  domain.cycles[plan.cycleId] = [item, { ...item, id: 'b', group: 'casa', amount: 300 }];
  domain.cycles['2026-10-04'] = [{ ...item, id: 'c', cycleId: '2026-10-04', amount: 999 }];
  const summary = computeCycleOverview(plan, domain, local(2026, 11, 22));
  assert.equal(summary.income, 3000);
  assert.equal(summary.expenses, 360);
  assert.equal(summary.mainExpenseGoal, 2600);
  assert.equal(summary.expenseRemaining, 2240);
  assert.equal(summary.totalInvestmentGoal, 600);
  assert.equal(summary.availableToInvest, 2640);
  assert.equal(summary.balanceAfterReserve, 2040);
  assert.deepEqual(summary.groupTotals, { carro: 0, casa: 300, fixos: 0, parcelados: 0, diarias: 60 });
  assert.equal(summary.subgoals.diarias.amount, 1300);
  assert.equal(summary.pace.daily, 103.33);
  assert.equal(summary.pace.weekly, 723.33);
  assert.equal(domain.cycles[plan.cycleId][0].date, '2027-01-01');
});

test('computeCycleReport compara com ciclo anterior, filtra por grupo/pagamento e consolida formas de pagamento', () => {
  const domain = createExpenseDomainState();
  const base: ExpenseOccurrence = {
    id: '1', cycleId: '2026-11-04', description: 'Mercado', amount: 240,
    group: 'diarias', nature: 'avulso', origin: 'manual', date: '2026-11-10',
    categoryId: 'category-alimentacao', paymentMethodId: 'payment-credito',
  };
  domain.cycles['2026-11-04'] = [
    base,
    { ...base, id: '2', description: 'Padaria', amount: 60, paymentMethodId: 'payment-pix' },
    { ...base, id: '3', description: 'Aluguel', amount: 1200, group: 'fixos', nature: 'recorrente', categoryId: 'category-moradia', paymentMethodId: 'payment-pix' },
  ];
  domain.cycles['2026-10-04'] = [
    { ...base, id: 'p1', cycleId: '2026-10-04', amount: 200 },
    { ...base, id: 'p2', cycleId: '2026-10-04', group: 'fixos', nature: 'recorrente', amount: 1200, categoryId: 'category-moradia', paymentMethodId: 'payment-pix' },
  ];

  const full = computeCycleReport(domain, '2026-11-04');
  assert.equal(full.total, 1500);
  assert.equal(full.previousTotal, 1400);
  assert.equal(full.deltaAmount, 100);
  assert.equal(full.deltaPercent, 7);
  assert.equal(full.categories[0].categoryId, 'category-moradia');
  assert.equal(full.categories[0].deltaAmount, 0);
  assert.equal(full.categories[1].categoryId, 'category-alimentacao');
  assert.equal(full.categories[1].deltaAmount, 100);
  assert.equal(full.categories[1].deltaPercent, 50);
  assert.equal(full.paymentMethods[0].paymentMethodId, 'payment-pix');
  assert.equal(full.paymentMethods[0].amount, 1260);

  const filtered = computeCycleReport(domain, '2026-11-04', { groupId: 'diarias', paymentMethodId: 'payment-credito' });
  assert.equal(filtered.total, 240);
  assert.equal(filtered.previousTotal, 200);
  assert.equal(filtered.deltaAmount, 40);
  assert.equal(filtered.deltaPercent, 20);
  assert.equal(filtered.categories.length, 1);
});

test('computeCycleOverview usa salário planejado no saldo quando salário recebido ainda está zerado', () => {
  const plan = {
    ...createEmptyPlanning('2026-11-04'),
    plannedSalary: 5000,
    receivedSalary: 0,
    investmentBaseGoal: 1000,
    extraIncomes: [{ id: 'extra-1', description: 'Bônus', amount: 300 }],
  };
  const domain = createExpenseDomainState();
  domain.cycles['2026-11-04'] = [
    {
      id: 'exp-1',
      cycleId: '2026-11-04',
      description: 'Mercado',
      amount: 800,
      group: 'diarias',
      nature: 'avulso',
      origin: 'manual',
      date: '2026-11-10',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-pix',
    },
  ];
  const summary = computeCycleOverview(plan, domain, local(2026, 11, 15));
  assert.equal(summary.income, 5300);
  assert.equal(summary.balanceAfterReserve, 3500);
  assert.equal(summary.availableToInvest, 4500);
});

test('D7: excluir grupo padrão não usado e criar grupo customizado preserva submetas e residual sem distorção', () => {
  let domain = createExpenseDomainState();
  const plan = {
    ...createEmptyPlanning('2026-11-04'),
    plannedSalary: 4000,
    receivedSalary: 4000,
    investmentBaseGoal: 1000,
    distribution: { carro: 0, casa: 20, fixos: 10, parcelados: 0 },
  };

  domain = deleteUnusedCatalogRecord(domain, 'budgetGroups', 'carro', { [plan.cycleId]: plan });
  domain = saveBudgetGroup(domain, {
    name: 'Pet',
    icon: 'paw',
    color: 'cyan',
    active: true,
    allowedNatures: ['avulso', 'recorrente'],
  });
  const petGroup = getOrderedBudgetGroups(domain).find(g => g.name === 'Pet');
  assert.ok(petGroup);
  assert.equal(getOrderedBudgetGroups(domain).some(g => g.id === 'carro'), false);

  const planWithPet = {
    ...plan,
    distribution: { ...plan.distribution, [petGroup.id]: 15 },
  };
  domain.cycles['2026-11-04'] = [
    {
      id: 'exp-pet',
      cycleId: '2026-11-04',
      description: 'Ração',
      amount: 150,
      group: petGroup.id,
      nature: 'avulso',
      origin: 'manual',
      date: '2026-11-10',
      categoryId: 'category-outros',
      paymentMethodId: 'payment-pix',
    },
  ];

  const summary = computeCycleOverview(planWithPet, domain, local(2026, 11, 15));
  assert.equal(summary.mainExpenseGoal, 3000);
  assert.equal(summary.subgoals[petGroup.id].percent, 15);
  assert.equal(summary.subgoals[petGroup.id].amount, 450);
  // 100% - (casa 20% + fixos 10% + pet 15%) = 55% residual em diárias
  assert.equal(summary.subgoals.diarias.percent, 55);
  assert.equal(summary.subgoals.diarias.amount, 1650);
  assert.equal(summary.groupTotals[petGroup.id], 150);
  assert.equal(summary.expenses, 150);
});

test('DEC-014/DEC-015: extra balance compõe limite e ritmo, extra investment fica fora, e expenseRemaining === balanceAfterReserve fecha no centavo', () => {
  const basePlan = {
    ...createEmptyPlanning('2026-11-04'),
    plannedSalary: 5000,
    receivedSalary: 5000,
    investmentBaseGoal: 1000,
    investedAmount: 1200,
    distribution: { carro: 10, casa: 20, fixos: 10, parcelados: 10 },
    extraIncomes: [
      { id: 'e1', description: 'Freela', amount: 300.45, destination: 'balance' as const },
      { id: 'e2', description: 'Bônus', amount: 500.55, destination: 'investment' as const },
    ],
  };
  const domain = createExpenseDomainState();
  domain.cycles['2026-11-04'] = [
    {
      id: 'exp-1',
      cycleId: '2026-11-04',
      description: 'Despesas do ciclo',
      amount: 2000.1,
      group: 'diarias',
      nature: 'avulso',
      origin: 'manual',
      date: '2026-11-10',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-pix',
    },
  ];

  // Sem actualClosingBalance informado -> diff é null
  const withoutActual = computeCycleOverview(basePlan, domain, local(2026, 11, 20));
  assert.equal(withoutActual.income, 5801);
  assert.equal(withoutActual.extraIncomeTotal, 801);
  assert.equal(withoutActual.extraIncomeToBalanceTotal, 300.45);
  assert.equal(withoutActual.investmentIncrement, 500.55);
  assert.equal(withoutActual.totalInvestmentGoal, 1500.55);
  // mainExpenseGoal = 5000 + 300.45 - 1000 = 4300.45 (extra investment de 500.55 fica fora)
  assert.equal(withoutActual.mainExpenseGoal, 4300.45);
  // expenseRemaining = 4300.45 - 2000.10 = 2300.35; balanceAfterReserve = 5801 - 2000.10 - 1500.55 = 2300.35
  assert.equal(withoutActual.expenseRemaining, 2300.35);
  assert.equal(withoutActual.balanceAfterReserve, 2300.35);
  assert.equal(withoutActual.expenseRemaining, withoutActual.balanceAfterReserve);
  // Submetas proporcionais e ritmo diário/semanal refletem os 4300.45 (fechando residual no centavo)
  assert.equal(withoutActual.subgoals.casa.amount, 860.09);
  assert.equal(withoutActual.subgoals.diarias.amount, 2150.21);
  assert.equal(withoutActual.pace.remaining, 150.11);

  // Adicionar nova extra 'investment' não altera mainExpenseGoal, submetas nem pace
  const withMoreInvestment = computeCycleOverview(
    {
      ...basePlan,
      extraIncomes: [...basePlan.extraIncomes, { id: 'e3', description: 'Dividendos', amount: 400, destination: 'investment' as const }],
    },
    domain,
    local(2026, 11, 20)
  );
  assert.equal(withMoreInvestment.mainExpenseGoal, withoutActual.mainExpenseGoal);
  assert.deepEqual(withMoreInvestment.subgoals, withoutActual.subgoals);
  assert.deepEqual(withMoreInvestment.pace, withoutActual.pace);
  assert.equal(withMoreInvestment.totalInvestmentGoal, 1900.55);
  assert.equal(withMoreInvestment.expenseRemaining, withMoreInvestment.balanceAfterReserve);

  // Adicionar nova extra 'balance' aumenta mainExpenseGoal, submetas e pace mantendo expenseRemaining === balanceAfterReserve
  const withMoreBalance = computeCycleOverview(
    {
      ...basePlan,
      extraIncomes: [...basePlan.extraIncomes, { id: 'e4', description: 'Consultoria', amount: 200, destination: 'balance' as const }],
    },
    domain,
    local(2026, 11, 20)
  );
  assert.equal(withMoreBalance.mainExpenseGoal, 4500.45);
  assert.ok(withMoreBalance.subgoals.diarias.amount > withoutActual.subgoals.diarias.amount);
  assert.ok(withMoreBalance.pace.daily > withoutActual.pace.daily);
  assert.equal(withMoreBalance.expenseRemaining, 2500.35);
  assert.equal(withMoreBalance.balanceAfterReserve, 2500.35);

  // expectedClosingBalance = 5801 - 2000.10 - 1200 (investedAmount) = 2600.90
  assert.equal(withoutActual.expectedClosingBalance, 2600.9);
  assert.equal(withoutActual.actualClosingBalance, undefined);
  assert.equal(withoutActual.closingBalanceDiff, null);

  // Diff positivo (sobra), negativo (falta) e zero (batendo)
  assert.equal(computeCycleOverview({ ...basePlan, actualClosingBalance: 2750.9 }, domain, local(2026, 11, 20)).closingBalanceDiff, 150);
  assert.equal(computeCycleOverview({ ...basePlan, actualClosingBalance: 2451.15 }, domain, local(2026, 11, 20)).closingBalanceDiff, -149.75);
  assert.equal(computeCycleOverview({ ...basePlan, actualClosingBalance: 2600.9 }, domain, local(2026, 11, 20)).closingBalanceDiff, 0);
});

test('DEC-016: computeCycleReport filtra por nature isolado e combinado (atual e anterior) e paid não altera overview', () => {
  const domain = createExpenseDomainState();
  domain.cycles['2026-11-04'] = [
    {
      id: 'av-1', cycleId: '2026-11-04', description: 'Mercado', amount: 250,
      group: 'diarias', nature: 'avulso', origin: 'manual', date: '2026-11-08',
      categoryId: 'category-alimentacao', paymentMethodId: 'payment-pix',
    },
    {
      id: 'rec-1', cycleId: '2026-11-04', description: 'Internet', amount: 120,
      group: 'casa', nature: 'recorrente', origin: 'importacao', date: '2026-11-10',
      categoryId: 'category-moradia', paymentMethodId: 'payment-credito', definitionId: 'def-rec-1', paid: true,
    },
    {
      id: 'rec-2', cycleId: '2026-11-04', description: 'Aluguel', amount: 1200,
      group: 'fixos', nature: 'recorrente', origin: 'manual', date: '2026-11-05',
      categoryId: 'category-moradia', paymentMethodId: 'payment-pix', definitionId: 'def-rec-2',
    },
    {
      id: 'parc-1', cycleId: '2026-11-04', description: 'Celular', amount: 300,
      group: 'casa', nature: 'parcelado', origin: 'manual', date: '2026-11-12',
      categoryId: 'category-outros', paymentMethodId: 'payment-credito', definitionId: 'def-parc-1',
      installment: { number: 2, total: 6 },
    },
  ];
  domain.cycles['2026-10-04'] = [
    {
      id: 'prev-av-1', cycleId: '2026-10-04', description: 'Mercado', amount: 200,
      group: 'diarias', nature: 'avulso', origin: 'manual', date: '2026-10-08',
      categoryId: 'category-alimentacao', paymentMethodId: 'payment-pix',
    },
    {
      id: 'prev-rec-1', cycleId: '2026-10-04', description: 'Internet', amount: 100,
      group: 'casa', nature: 'recorrente', origin: 'manual', date: '2026-10-10',
      categoryId: 'category-moradia', paymentMethodId: 'payment-credito', definitionId: 'def-rec-1',
    },
    {
      id: 'prev-rec-2', cycleId: '2026-10-04', description: 'Aluguel', amount: 1200,
      group: 'fixos', nature: 'recorrente', origin: 'manual', date: '2026-10-05',
      categoryId: 'category-moradia', paymentMethodId: 'payment-pix', definitionId: 'def-rec-2',
    },
    {
      id: 'prev-parc-1', cycleId: '2026-10-04', description: 'Celular', amount: 300,
      group: 'casa', nature: 'parcelado', origin: 'manual', date: '2026-10-12',
      categoryId: 'category-outros', paymentMethodId: 'payment-credito', definitionId: 'def-parc-1',
      installment: { number: 1, total: 6 },
    },
  ];

  const onlyRecurring = computeCycleReport(domain, '2026-11-04', { nature: 'recorrente' });
  assert.equal(onlyRecurring.total, 1320);
  assert.equal(onlyRecurring.previousTotal, 1300);
  assert.equal(onlyRecurring.deltaAmount, 20);
  assert.equal(onlyRecurring.count, 2);

  const onlyInstallments = computeCycleReport(domain, '2026-11-04', { nature: 'parcelado' });
  assert.equal(onlyInstallments.total, 300);
  assert.equal(onlyInstallments.previousTotal, 300);
  assert.equal(onlyInstallments.deltaAmount, 0);
  assert.equal(onlyInstallments.count, 1);

  const onlyAvulso = computeCycleReport(domain, '2026-11-04', { nature: 'avulso' });
  assert.equal(onlyAvulso.total, 250);
  assert.equal(onlyAvulso.previousTotal, 200);
  assert.equal(onlyAvulso.deltaAmount, 50);
  assert.equal(onlyAvulso.deltaPercent, 25);

  // Combinado: nature + groupId + paymentMethodId
  const combined = computeCycleReport(domain, '2026-11-04', {
    nature: 'recorrente',
    groupId: 'casa',
    paymentMethodId: 'payment-credito',
  });
  assert.equal(combined.total, 120);
  assert.equal(combined.previousTotal, 100);
  assert.equal(combined.deltaAmount, 20);
  assert.equal(combined.deltaPercent, 20);
  assert.equal(combined.count, 1);

  // paid: true é checklist visual e não altera nenhum cálculo de computeCycleOverview
  const plan = { ...createEmptyPlanning('2026-11-04'), plannedSalary: 5000, receivedSalary: 5000, investmentBaseGoal: 1000 };
  const withPaid = computeCycleOverview(plan, domain, local(2026, 11, 15));
  const domainWithoutPaid = {
    ...domain,
    cycles: {
      ...domain.cycles,
      '2026-11-04': domain.cycles['2026-11-04'].map(({ paid: ignored, ...rest }) => {
        void ignored;
        return rest;
      }),
    },
  };
  const withoutPaid = computeCycleOverview(plan, domainWithoutPaid, local(2026, 11, 15));
  assert.deepEqual(withPaid, withoutPaid);
});

test('DEC-017: absorção opcional de estouros de outros grupos em Gastos diários', () => {
  const cycleId = '2026-11-04';
  const today = local(2026, 11, 24); // 10 dias restantes (24/11..03/12)
  // mainExpenseGoal = 4000 -> carro 10% (400), casa 25% (1000), fixos 25% (1000), parcelados 0% (0), diarias 40% (1600)
  const plan = {
    ...createEmptyPlanning(cycleId),
    plannedSalary: 5000,
    receivedSalary: 5000,
    investmentBaseGoal: 1000,
    investedAmount: 500,
    distribution: { carro: 10, casa: 25, fixos: 25, parcelados: 0 },
  };
  const baseOcc = {
    cycleId,
    origin: 'manual' as const,
    date: '2026-11-10',
    categoryId: 'category-outros',
    paymentMethodId: 'payment-pix',
  };
  const domain = createExpenseDomainState();
  domain.cycles[cycleId] = [
    // carro: meta 400, gasto 650 -> estouro +250
    { ...baseOcc, id: 'c1', description: 'Oficina', amount: 650, group: 'carro', nature: 'avulso' },
    // casa: meta 1000, gasto 200 -> sobra de 800 (NÃO pode compensar estouro nem inflar diários)
    { ...baseOcc, id: 'h1', description: 'Luz', amount: 200, group: 'casa', nature: 'avulso' },
    // parcelados: meta 0%, gasto 150 -> estouro +150
    {
      ...baseOcc, id: 'p1', description: 'Parcela', amount: 150, group: 'parcelados',
      nature: 'parcelado', definitionId: 'def-p1', installment: { number: 1, total: 2 },
    },
    // diarias: meta 1600, gasto 200
    { ...baseOcc, id: 'd1', description: 'Mercado', amount: 200, group: 'diarias', nature: 'avulso' },
  ];

  // (a) Padrão (omitido / false): expõe otherGroupsOverrun = 400, mas não desconta nem altera pace
  const defaultOverview = computeCycleOverview(plan, domain, today);
  const explicitOff = computeCycleOverview(plan, domain, today, { absorbOverrunInDiarias: false });
  assert.deepEqual(defaultOverview, explicitOff);
  assert.equal(defaultOverview.otherGroupsOverrun, 400);
  assert.equal(defaultOverview.diariasOverrunDiscount, 0);
  assert.equal(defaultOverview.effectiveDiariasGoal, 1600);
  assert.equal(defaultOverview.pace.remaining, 1400);
  assert.equal(defaultOverview.pace.daily, 140);
  assert.equal(defaultOverview.pace.weekly, 980);

  // (b) e (c) Com absorbOverrunInDiarias: true -> desconta 400 (250 carro + 150 parcelados 0%), ignorando sobra de casa
  const absorbed = computeCycleOverview(plan, domain, today, { absorbOverrunInDiarias: true });
  assert.equal(absorbed.otherGroupsOverrun, 400);
  assert.equal(absorbed.diariasOverrunDiscount, 400);
  assert.equal(absorbed.effectiveDiariasGoal, 1200);
  assert.equal(absorbed.pace.hasGoal, true);
  assert.equal(absorbed.pace.remaining, 1000); // 1600 - 400 - 200
  assert.equal(absorbed.pace.daily, 100); // 1000 / 10 dias
  assert.equal(absorbed.pace.weekly, 700); // 100 * 7
  // Invariantes: nenhum outro indicador financeiro é alterado
  assert.deepEqual(absorbed.subgoals, defaultOverview.subgoals);
  assert.equal(absorbed.income, defaultOverview.income);
  assert.equal(absorbed.expenses, defaultOverview.expenses);
  assert.equal(absorbed.expenseRemaining, defaultOverview.expenseRemaining);
  assert.equal(absorbed.balanceAfterReserve, defaultOverview.balanceAfterReserve);
  assert.equal(absorbed.expectedClosingBalance, defaultOverview.expectedClosingBalance);

  // (d) Estouro > 100% da meta de diários: zera effectiveDiariasGoal/daily/weekly mantendo hasGoal=true e remaining negativo exato
  const heavyDomain = createExpenseDomainState();
  heavyDomain.cycles[cycleId] = [
    // carro: meta 400, gasto 2200 -> estouro 1800 (> 1600 meta de diários)
    { ...baseOcc, id: 'c2', description: 'Motor', amount: 2200, group: 'carro', nature: 'avulso' },
    { ...baseOcc, id: 'd2', description: 'Padaria', amount: 150, group: 'diarias', nature: 'avulso' },
  ];
  const heavy = computeCycleOverview(plan, heavyDomain, today, { absorbOverrunInDiarias: true });
  assert.equal(heavy.otherGroupsOverrun, 1800);
  assert.equal(heavy.diariasOverrunDiscount, 1800);
  assert.equal(heavy.effectiveDiariasGoal, 0);
  assert.equal(heavy.pace.hasGoal, true);
  assert.equal(heavy.pace.remaining, -350); // 1600 - 1800 - 150
  assert.equal(heavy.pace.daily, 0);
  assert.equal(heavy.pace.weekly, 0);

  // (e) Meta de diários zerada (100% alocado em outros grupos): diariasOverrunDiscount === 0 e hasGoal === false
  const zeroDiariasPlan = {
    ...plan,
    distribution: { carro: 25, casa: 25, fixos: 25, parcelados: 25 },
  };
  const zeroDiarias = computeCycleOverview(zeroDiariasPlan, heavyDomain, today, { absorbOverrunInDiarias: true });
  assert.equal(zeroDiarias.subgoals.diarias.amount, 0);
  assert.equal(zeroDiarias.otherGroupsOverrun, 1200); // carro 2200 - 1000
  assert.equal(zeroDiarias.diariasOverrunDiscount, 0);
  assert.equal(zeroDiarias.effectiveDiariasGoal, 0);
  assert.equal(zeroDiarias.pace.hasGoal, false);
});

test('DEC-018: renda extra dividida (%) propaga para mainExpenseGoal, submetas, totalInvestmentGoal, balanceAfterReserve e pace', () => {
  const cycleId = '2026-11-04';
  const today = local(2026, 11, 24); // 10 dias restantes
  const plan = {
    ...createEmptyPlanning(cycleId),
    plannedSalary: 5000,
    receivedSalary: 5000,
    investmentBaseGoal: 1000,
    distribution: { carro: 10, casa: 20, fixos: 10, parcelados: 10 },
    extraIncomes: [
      // R$ 100,00 com 33.33% investimento -> R$ 33,33 investimento e R$ 66,67 orçamento de gastos
      { id: 'e-split', description: 'Freela', amount: 100, investmentPercent: 33.33 },
    ],
  };
  const domain = createExpenseDomainState();
  domain.cycles[cycleId] = [
    {
      id: 'd1',
      cycleId,
      description: 'Mercado',
      amount: 1000,
      group: 'diarias',
      nature: 'avulso',
      origin: 'manual',
      date: '2026-11-10',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-pix',
    },
  ];

  const summary = computeCycleOverview(plan, domain, today);
  assert.equal(summary.income, 5100);
  assert.equal(summary.extraIncomeTotal, 100);
  assert.equal(summary.extraIncomeToBalanceTotal, 66.67);
  assert.equal(summary.investmentIncrement, 33.33);
  assert.equal(summary.totalInvestmentGoal, 1033.33);
  assert.equal(summary.mainExpenseGoal, 4066.67); // 5000 + 66.67 - 1000
  // Fecha no centavo: expenseRemaining === balanceAfterReserve === 3066.67
  assert.equal(summary.expenseRemaining, 3066.67);
  assert.equal(summary.balanceAfterReserve, 3066.67);
  assert.equal(summary.subgoals.casa.amount, 813.33); // 20% de 4066.67
  assert.equal(summary.subgoals.diarias.amount, 2033.33); // residual exato
  assert.equal(summary.pace.remaining, 1033.33);
  assert.equal(summary.pace.daily, 103.33);
});