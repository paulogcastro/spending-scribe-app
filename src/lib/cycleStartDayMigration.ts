import type { CyclePlanningState, FinancialCycleState } from '../types/finance';
import {
  CYCLE_STORAGE_KEY,
  createFinancialCycle,
  cycleIdForMonth,
  getCycleStartDay,
  getFinancialCycle,
  loadCycleState,
  normalizeCycleStartDay,
  parseCycleState,
} from './financialCycles';
import {
  PLANNING_STORAGE_KEY,
  copyConfigFrom,
  loadPlanningState,
  parsePlanningState,
} from './cyclePlanning';
import {
  EXPENSE_DOMAIN_STORAGE_KEY,
  loadExpenseDomainState,
  parseExpenseDomainState,
  type ExpenseDomainState,
  type ExpenseOccurrence,
  type InstallmentDefinition,
  type RecurringDefinition,
} from './expenseDomain';

function remapCycleId(oldId: string, newStartDay: number): string {
  return cycleIdForMonth(oldId.slice(0, 7), newStartDay);
}

function remapOptionalEndDate(endDate: string | undefined, newStartDay: number): string | undefined {
  if (!endDate) return undefined;
  return /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(endDate) ? remapCycleId(endDate, newStartDay) : endDate;
}

function remapRecurringDefinition(def: RecurringDefinition, newStartDay: number): RecurringDefinition {
  return {
    ...def,
    startDate: remapCycleId(def.startDate, newStartDay),
    ...(def.endDate ? { endDate: remapOptionalEndDate(def.endDate, newStartDay) } : {}),
    ...(def.revisions
      ? {
          revisions: def.revisions.map(rev => ({
            ...rev,
            effectiveCycleId: remapCycleId(rev.effectiveCycleId, newStartDay),
            startDate: remapCycleId(rev.startDate, newStartDay),
            ...(rev.endDate ? { endDate: remapOptionalEndDate(rev.endDate, newStartDay) } : {}),
          })),
        }
      : {}),
  };
}

function remapInstallmentDefinition(def: InstallmentDefinition, newStartDay: number): InstallmentDefinition {
  return {
    ...def,
    startDate: remapCycleId(def.startDate, newStartDay),
    ...(def.revisions
      ? {
          revisions: def.revisions.map(rev => ({
            ...rev,
            effectiveCycleId: remapCycleId(rev.effectiveCycleId, newStartDay),
            startDate: remapCycleId(rev.startDate, newStartDay),
          })),
        }
      : {}),
  };
}

function remapOccurrence(item: ExpenseOccurrence, oldCycleId: string, newCycleId: string): ExpenseOccurrence {
  const nextId =
    item.definitionId && item.id === `commitment:${item.definitionId}:${oldCycleId}`
      ? `commitment:${item.definitionId}:${newCycleId}`
      : item.id;
  return {
    ...item,
    id: nextId,
    cycleId: newCycleId,
  };
}

export interface CycleStartDayMigrationResult {
  cycleState: FinancialCycleState;
  planningState: CyclePlanningState;
  expenseDomain: ExpenseDomainState;
}

export function migrateCycleStartDay(
  cycleState: FinancialCycleState,
  planningState: CyclePlanningState,
  expenseDomain: ExpenseDomainState,
  newStartDay: number,
  today: Date = new Date()
): CycleStartDayMigrationResult {
  const day = normalizeCycleStartDay(newStartDay);
  const currentDay = getCycleStartDay(cycleState);
  const wasOnCurrentCycle = cycleState.selectedCycleId === getFinancialCycle(today, currentDay).id;

  const currentCycleInNewDay = getFinancialCycle(today, day);
  const nextCyclesMap: FinancialCycleState['cycles'] = {
    [currentCycleInNewDay.id]: currentCycleInNewDay,
  };
  for (const oldId of Object.keys(cycleState.cycles)) {
    const newId = remapCycleId(oldId, day);
    nextCyclesMap[newId] = createFinancialCycle(newId, day);
  }
  const remappedSelected = remapCycleId(cycleState.selectedCycleId, day);
  nextCyclesMap[remappedSelected] = createFinancialCycle(remappedSelected, day);

  const nextSelectedId = wasOnCurrentCycle ? currentCycleInNewDay.id : remappedSelected;
  const nextCycleState = parseCycleState(
    JSON.stringify({
      version: 1,
      startDay: day,
      selectedCycleId: nextSelectedId,
      cycles: nextCyclesMap,
    })
  );

  const nextPlans: CyclePlanningState['plans'] = {};
  for (const [oldId, plan] of Object.entries(planningState.plans)) {
    const newId = remapCycleId(oldId, day);
    nextPlans[newId] = { ...plan, cycleId: newId };
  }
  if (!nextPlans[nextSelectedId] && nextPlans[remappedSelected]) {
    nextPlans[nextSelectedId] = copyConfigFrom(nextPlans[remappedSelected], nextSelectedId);
  }
  const nextPlanningState = parsePlanningState(
    JSON.stringify({
      version: 1,
      plans: nextPlans,
    })
  );

  const nextDomainCycles: ExpenseDomainState['cycles'] = {};
  for (const [oldId, items] of Object.entries(expenseDomain.cycles)) {
    const newId = remapCycleId(oldId, day);
    nextDomainCycles[newId] = items.map(item => remapOccurrence(item, oldId, newId));
  }

  const nextSkipped: Record<string, string[]> = {};
  for (const [oldId, ids] of Object.entries(expenseDomain.skippedCommitments ?? {})) {
    nextSkipped[remapCycleId(oldId, day)] = [...ids];
  }

  const nextRecurring: ExpenseDomainState['recurringDefinitions'] = {};
  for (const [id, def] of Object.entries(expenseDomain.recurringDefinitions)) {
    nextRecurring[id] = remapRecurringDefinition(def, day);
  }

  const nextInstallments: ExpenseDomainState['installmentDefinitions'] = {};
  for (const [id, def] of Object.entries(expenseDomain.installmentDefinitions)) {
    nextInstallments[id] = remapInstallmentDefinition(def, day);
  }

  const nextExpenseDomain = parseExpenseDomainState(
    JSON.stringify({
      ...expenseDomain,
      cycles: nextDomainCycles,
      recurringDefinitions: nextRecurring,
      installmentDefinitions: nextInstallments,
      ...(Object.keys(nextSkipped).length > 0 ? { skippedCommitments: nextSkipped } : { skippedCommitments: undefined }),
    })
  );

  return {
    cycleState: nextCycleState,
    planningState: nextPlanningState,
    expenseDomain: nextExpenseDomain,
  };
}

type MigrationStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function applyCycleStartDayChange(
  storage: MigrationStorage,
  newStartDay: number,
  today: Date = new Date()
): CycleStartDayMigrationResult {
  const prevCycleRaw = storage.getItem(CYCLE_STORAGE_KEY);
  const prevPlanningRaw = storage.getItem(PLANNING_STORAGE_KEY);
  const prevDomainRaw = storage.getItem(EXPENSE_DOMAIN_STORAGE_KEY);

  const currentCycleState = loadCycleState(storage, today);
  const currentPlanningState = loadPlanningState(storage);
  const currentExpenseDomain = loadExpenseDomainState(storage);

  const migrated = migrateCycleStartDay(
    currentCycleState,
    currentPlanningState,
    currentExpenseDomain,
    newStartDay,
    today
  );

  try {
    storage.setItem(CYCLE_STORAGE_KEY, JSON.stringify(migrated.cycleState));
    storage.setItem(PLANNING_STORAGE_KEY, JSON.stringify(migrated.planningState));
    storage.setItem(EXPENSE_DOMAIN_STORAGE_KEY, JSON.stringify(migrated.expenseDomain));
    return migrated;
  } catch (error) {
    if (prevCycleRaw === null) storage.removeItem(CYCLE_STORAGE_KEY);
    else storage.setItem(CYCLE_STORAGE_KEY, prevCycleRaw);

    if (prevPlanningRaw === null) storage.removeItem(PLANNING_STORAGE_KEY);
    else storage.setItem(PLANNING_STORAGE_KEY, prevPlanningRaw);

    if (prevDomainRaw === null) storage.removeItem(EXPENSE_DOMAIN_STORAGE_KEY);
    else storage.setItem(EXPENSE_DOMAIN_STORAGE_KEY, prevDomainRaw);

    throw error;
  }
}
