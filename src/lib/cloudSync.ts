import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { CYCLE_STORAGE_KEY, parseCycleState } from '@/lib/financialCycles';
import { PLANNING_STORAGE_KEY, parsePlanningState } from '@/lib/cyclePlanning';
import { DIARIAS_COLOR_MIGRATION_FLAG, EXPENSE_DOMAIN_STORAGE_KEY, parseExpenseDomainState, type ExpenseDomainState } from '@/lib/expenseDomain';
import type { CyclePlanningState, FinancialCycleState } from '@/types/finance';

export const CLOUD_FORCE_PUSH_KEY = 'dindin-cloud-force-push-v1';
export const CLOUD_DIRTY_KEY = 'dindin-cloud-dirty-v1';
export const CLOUD_CONFLICT_BACKUP_KEY = 'dindin-cloud-conflict-backup-v1';

export interface PendingCloudSync {
  userId: string;
  baseUpdatedAt: string | null;
  markedAt: string;
}

export interface CloudFinanceSnapshot {
  cycleState: FinancialCycleState | null;
  cyclePlanning: CyclePlanningState | null;
  expenseDomain: ExpenseDomainState | null;
  updatedAt?: string;
}

export function markCloudPushPending(): void {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(CLOUD_FORCE_PUSH_KEY, '1');
  }
}

export function markLocalCloudDirty(userId: string, baseUpdatedAt: string | null): void {
  if (typeof localStorage === 'undefined' || !userId) return;
  // Preserva o baseUpdatedAt original se já houver pendência para o mesmo usuário.
  const existing = readLocalCloudDirty(userId);
  const payload: PendingCloudSync = {
    userId,
    baseUpdatedAt: existing ? existing.baseUpdatedAt : baseUpdatedAt,
    markedAt: new Date().toISOString(),
  };
  localStorage.setItem(CLOUD_DIRTY_KEY, JSON.stringify(payload));
}

export function readLocalCloudDirty(userId?: string): PendingCloudSync | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(CLOUD_DIRTY_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingCloudSync>;
    if (typeof parsed.userId !== 'string' || !parsed.userId) return null;
    if (userId && parsed.userId !== userId) return null;
    return {
      userId: parsed.userId,
      baseUpdatedAt: typeof parsed.baseUpdatedAt === 'string' ? parsed.baseUpdatedAt : null,
      markedAt: typeof parsed.markedAt === 'string' ? parsed.markedAt : '',
    };
  } catch {
    return null;
  }
}

export function clearLocalCloudDirty(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(CLOUD_DIRTY_KEY);
  }
}

export function saveCloudConflictBackup(snapshot: CloudFinanceSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      CLOUD_CONFLICT_BACKUP_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), snapshot })
    );
  } catch {
    // Não bloquear a recuperação de conflito se o armazenamento estiver cheio.
  }
}

export function isNewerTimestamp(serverUpdatedAt?: string | null, localUpdatedAt?: string | null): boolean {
  if (!serverUpdatedAt || !localUpdatedAt || serverUpdatedAt === localUpdatedAt) return false;
  const serverMs = Date.parse(serverUpdatedAt);
  const localMs = Date.parse(localUpdatedAt);
  if (Number.isFinite(serverMs) && Number.isFinite(localMs)) {
    return serverMs > localMs;
  }
  return serverUpdatedAt > localUpdatedAt;
}

export function readLocalFinanceSnapshot(): CloudFinanceSnapshot {
  const rawCycle = localStorage.getItem(CYCLE_STORAGE_KEY);
  const rawPlanning = localStorage.getItem(PLANNING_STORAGE_KEY);
  const rawDomain = localStorage.getItem(EXPENSE_DOMAIN_STORAGE_KEY);

  return {
    cycleState: rawCycle ? parseCycleState(rawCycle) : null,
    cyclePlanning: rawPlanning ? parsePlanningState(rawPlanning) : null,
    expenseDomain: rawDomain ? parseExpenseDomainState(rawDomain) : null,
  };
}

export function hasMeaningfulLocalData(snapshot: CloudFinanceSnapshot): boolean {
  const hasPlans = Object.keys(snapshot.cyclePlanning?.plans ?? {}).length > 0;
  const hasCycles = Object.keys(snapshot.expenseDomain?.cycles ?? {}).length > 0;
  const hasRecurring = Object.keys(snapshot.expenseDomain?.recurringDefinitions ?? {}).length > 0;
  const hasInstallments = Object.keys(snapshot.expenseDomain?.installmentDefinitions ?? {}).length > 0;
  return hasPlans || hasCycles || hasRecurring || hasInstallments;
}

export function clearLocalFinanceSession(): void {
  localStorage.removeItem(CYCLE_STORAGE_KEY);
  localStorage.removeItem(PLANNING_STORAGE_KEY);
  localStorage.removeItem(EXPENSE_DOMAIN_STORAGE_KEY);
  localStorage.removeItem(DIARIAS_COLOR_MIGRATION_FLAG);
  localStorage.removeItem(CLOUD_DIRTY_KEY);
  localStorage.removeItem('dindin-onboarding-done-v1');
  localStorage.removeItem('dindin-tour-done-v1');
}

export function applyCloudSnapshotToLocalStorage(snapshot: CloudFinanceSnapshot): void {
  if (snapshot.cycleState) {
    const valid = parseCycleState(JSON.stringify(snapshot.cycleState));
    localStorage.setItem(CYCLE_STORAGE_KEY, JSON.stringify(valid));
  }
  if (snapshot.cyclePlanning) {
    const valid = parsePlanningState(JSON.stringify(snapshot.cyclePlanning));
    localStorage.setItem(PLANNING_STORAGE_KEY, JSON.stringify(valid));
  }
  if (snapshot.expenseDomain) {
    const valid = parseExpenseDomainState(JSON.stringify(snapshot.expenseDomain));
    localStorage.setItem(EXPENSE_DOMAIN_STORAGE_KEY, JSON.stringify(valid));
  }
}

export async function fetchCloudFinanceData(
  userId: string,
  client: SupabaseClient | null = supabase
): Promise<CloudFinanceSnapshot | null> {
  if (!client) throw new Error('Supabase não configurado.');
  const { data, error } = await client
    .from('user_finance_data')
    .select('cycle_state, cycle_planning, expense_domain, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    cycleState: data.cycle_state ? parseCycleState(JSON.stringify(data.cycle_state)) : null,
    cyclePlanning: data.cycle_planning ? parsePlanningState(JSON.stringify(data.cycle_planning)) : null,
    expenseDomain: data.expense_domain ? parseExpenseDomainState(JSON.stringify(data.expense_domain)) : null,
    updatedAt: data.updated_at ?? undefined,
  };
}

export async function fetchCloudUpdatedAt(
  userId: string,
  client: SupabaseClient | null = supabase
): Promise<string | null> {
  if (!client) throw new Error('Supabase não configurado.');
  const { data, error } = await client
    .from('user_finance_data')
    .select('updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.updated_at ?? null;
}

export type SaveCloudResult =
  | { conflict: false; updatedAt: string }
  | { conflict: true; latest: CloudFinanceSnapshot };

export function isCloudConflict(
  result: SaveCloudResult
): result is { conflict: true; latest: CloudFinanceSnapshot } {
  return result.conflict === true;
}

export function isCloudSaveSuccess(
  result: SaveCloudResult
): result is { conflict: false; updatedAt: string } {
  return result.conflict === false;
}

export async function saveCloudFinanceData(
  userId: string,
  snapshot: CloudFinanceSnapshot,
  expectedUpdatedAt?: string | null,
  client: SupabaseClient | null = supabase
): Promise<SaveCloudResult> {
  if (!client) throw new Error('Supabase não configurado.');

  const expectedMs = expectedUpdatedAt ? Date.parse(expectedUpdatedAt) : NaN;
  const fallbackUpdatedAt = new Date(
    Number.isFinite(expectedMs) ? Math.max(Date.now(), expectedMs + 1) : Date.now()
  ).toISOString();

  const body = {
    cycle_state: snapshot.cycleState ? parseCycleState(JSON.stringify(snapshot.cycleState)) : null,
    cycle_planning: snapshot.cyclePlanning ? parsePlanningState(JSON.stringify(snapshot.cyclePlanning)) : null,
    expense_domain: snapshot.expenseDomain ? parseExpenseDomainState(JSON.stringify(snapshot.expenseDomain)) : null,
    updated_at: fallbackUpdatedAt,
  };

  // Atualização otimista atômica: só grava se o updated_at do servidor não mudou desde a última leitura.
  if (expectedUpdatedAt) {
    const { data, error } = await client
      .from('user_finance_data')
      .update(body)
      .eq('user_id', userId)
      .eq('updated_at', expectedUpdatedAt)
      .select('updated_at');

    if (error) throw error;
    if (data && data.length > 0) {
      return { conflict: false, updatedAt: data[0].updated_at ?? fallbackUpdatedAt };
    }

    const latest = await fetchCloudFinanceData(userId, client);
    if (latest) return { conflict: true, latest };
  }

  const { data, error } = await client
    .from('user_finance_data')
    .upsert({ user_id: userId, ...body }, { onConflict: 'user_id' })
    .select('updated_at')
    .single();

  if (error) throw error;
  return { conflict: false, updatedAt: data?.updated_at ?? fallbackUpdatedAt };
}
