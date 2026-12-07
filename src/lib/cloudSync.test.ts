import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  applyCloudSnapshotToLocalStorage,
  clearLocalFinanceSession,
  hasMeaningfulLocalData,
  isNewerTimestamp,
  readLocalFinanceSnapshot,
  saveCloudFinanceData,
  type CloudFinanceSnapshot,
} from './cloudSync';
import { CYCLE_STORAGE_KEY, createFinancialCycle } from './financialCycles';
import { PLANNING_STORAGE_KEY, createEmptyPlanning } from './cyclePlanning';
import { EXPENSE_DOMAIN_STORAGE_KEY, createExpenseDomainState } from './expenseDomain';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
  return store;
}

function sampleSnapshot(): CloudFinanceSnapshot {
  const cycle = createFinancialCycle('2026-11-04');
  return {
    cycleState: { version: 1, selectedCycleId: cycle.id, cycles: { [cycle.id]: cycle } },
    cyclePlanning: { version: 1, plans: { [cycle.id]: { ...createEmptyPlanning(cycle.id), plannedSalary: 5000 } } },
    expenseDomain: createExpenseDomainState(),
  };
}

test('isNewerTimestamp compara instantes independentemente do formato ISO (+00:00 vs Z)', () => {
  assert.equal(isNewerTimestamp('2026-12-06T21:40:00.123456+00:00', '2026-12-06T21:40:00.123Z'), false);
  assert.equal(isNewerTimestamp('2026-12-06T21:40:01.000000+00:00', '2026-12-06T21:40:00.999Z'), true);
  assert.equal(isNewerTimestamp('2026-12-06T21:39:59+00:00', '2026-12-06T21:40:00.000Z'), false);
  assert.equal(isNewerTimestamp(null, '2026-12-06T21:40:00.000Z'), false);
});

test('hasMeaningfulLocalData, applyCloudSnapshotToLocalStorage e clearLocalFinanceSession funcionam de ponta a ponta', () => {
  const store = installMemoryLocalStorage();
  assert.equal(hasMeaningfulLocalData({ cycleState: null, cyclePlanning: null, expenseDomain: null }), false);

  const snapshot = sampleSnapshot();
  assert.equal(hasMeaningfulLocalData(snapshot), true);

  applyCloudSnapshotToLocalStorage(snapshot);
  const loaded = readLocalFinanceSnapshot();
  assert.equal(loaded.cycleState?.selectedCycleId, '2026-11-04');
  assert.equal(loaded.cyclePlanning?.plans['2026-11-04'].plannedSalary, 5000);
  assert.ok(loaded.expenseDomain);

  store.set('dindin-onboarding-done-v1', '1');
  store.set('dindin-tour-done-v1', '1');
  clearLocalFinanceSession();
  assert.equal(store.get(CYCLE_STORAGE_KEY), undefined);
  assert.equal(store.get(PLANNING_STORAGE_KEY), undefined);
  assert.equal(store.get(EXPENSE_DOMAIN_STORAGE_KEY), undefined);
  assert.equal(store.get('dindin-onboarding-done-v1'), undefined);
  assert.equal(store.get('dindin-tour-done-v1'), undefined);
});

test('saveCloudFinanceData usa update otimista atômico e retorna timestamp do servidor', async () => {
  let matchedExpected: string | undefined;
  const serverTimestamp = '2026-12-06T22:00:00.123456+00:00';

  const mockClient = {
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: (_col: string, val: string) => {
            matchedExpected = val;
            return {
              select: async () => ({ data: [{ updated_at: serverTimestamp }], error: null }),
            };
          },
        }),
      }),
    }),
  } as unknown as SupabaseClient;

  const result = await saveCloudFinanceData('user-1', sampleSnapshot(), '2026-12-06T21:59:00+00:00', mockClient);
  assert.equal(matchedExpected, '2026-12-06T21:59:00+00:00');
  assert.equal(result.conflict, false);
  if (!result.conflict) assert.equal(result.updatedAt, serverTimestamp);
});

test('saveCloudFinanceData detecta conflito quando outro dispositivo já atualizou a linha', async () => {
  const latestSnapshot = sampleSnapshot();
  const latestUpdatedAt = '2026-12-06T22:05:00+00:00';

  const mockClient = {
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: async () => ({ data: [], error: null }),
          }),
        }),
      }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              cycle_state: latestSnapshot.cycleState,
              cycle_planning: latestSnapshot.cyclePlanning,
              expense_domain: latestSnapshot.expenseDomain,
              updated_at: latestUpdatedAt,
            },
            error: null,
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;

  const result = await saveCloudFinanceData('user-1', sampleSnapshot(), '2026-12-06T21:59:00+00:00', mockClient);
  assert.equal(result.conflict, true);
  if (result.conflict) {
    assert.equal(result.latest.updatedAt, latestUpdatedAt);
    assert.equal(result.latest.cyclePlanning?.plans['2026-11-04'].plannedSalary, 5000);
  }
});

test('saveCloudFinanceData faz upsert quando não há expectedUpdatedAt (primeira gravação)', async () => {
  const serverTimestamp = '2026-12-06T22:10:00+00:00';
  const mockClient = {
    from: () => ({
      upsert: () => ({
        select: () => ({
          single: async () => ({ data: { updated_at: serverTimestamp }, error: null }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;

  const result = await saveCloudFinanceData('user-1', sampleSnapshot(), null, mockClient);
  assert.equal(result.conflict, false);
  if (!result.conflict) assert.equal(result.updatedAt, serverTimestamp);
});
