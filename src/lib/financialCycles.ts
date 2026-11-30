import type { FinancialCycle, FinancialCycleState } from '../types/finance';

export const CYCLE_STORAGE_KEY = 'spending-scribe-financial-cycles-v1';
export const CYCLE_START_DAY = 4;
export const MIN_CYCLE_START_DAY = 1;
export const MAX_CYCLE_START_DAY = 28;
export const CLOSING_REFERENCE_DAY = 9;

// Dates are local civil dates, never UTC instants. endDate is exclusive.
function localDateString(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function normalizeCycleStartDay(day?: number): number {
  if (day === undefined) return CYCLE_START_DAY;
  if (!Number.isInteger(day) || day < MIN_CYCLE_START_DAY || day > MAX_CYCLE_START_DAY) {
    throw new Error(`Dia de início do ciclo inválido. Informe um dia entre ${MIN_CYCLE_START_DAY} e ${MAX_CYCLE_START_DAY}.`);
  }
  return day;
}

export function cycleDayFromId(id: string): number {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|1\d|2[0-8])$/.test(id)) {
    throw new Error('Identificador de ciclo inválido.');
  }
  return Number(id.slice(8, 10));
}

export function cycleIdForMonth(yearMonth: string, startDay: number = CYCLE_START_DAY): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw new Error('Mês de ciclo inválido.');
  }
  const day = normalizeCycleStartDay(startDay);
  return `${yearMonth}-${String(day).padStart(2, '0')}`;
}

export function getCycleStartDay(state?: Pick<FinancialCycleState, 'startDay' | 'selectedCycleId'>): number {
  if (!state) return CYCLE_START_DAY;
  if (state.startDay !== undefined) return normalizeCycleStartDay(state.startDay);
  try {
    return cycleDayFromId(state.selectedCycleId);
  } catch {
    return CYCLE_START_DAY;
  }
}

export function cycleStartDate(id: string, expectedStartDay?: number): Date {
  const day = cycleDayFromId(id);
  if (expectedStartDay !== undefined && day !== normalizeCycleStartDay(expectedStartDay)) {
    throw new Error('Identificador de ciclo inválido.');
  }
  const [year, month] = id.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function createFinancialCycle(id: string, expectedStartDay?: number): FinancialCycle {
  const start = cycleStartDate(id, expectedStartDay);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { id, startDate: id, endDate: localDateString(end) };
}

export function getFinancialCycle(date: Date = new Date(), startDay: number = CYCLE_START_DAY): FinancialCycle {
  if (!Number.isFinite(date.getTime())) throw new Error('Data inválida.');
  const day = normalizeCycleStartDay(startDay);
  const start = new Date(0);
  start.setFullYear(date.getFullYear(), date.getMonth(), day);
  start.setHours(12, 0, 0, 0);
  if (date.getDate() < day) start.setMonth(start.getMonth() - 1);
  return createFinancialCycle(localDateString(start), day);
}

export function adjacentCycle(id: string, direction: -1 | 1): FinancialCycle {
  const day = cycleDayFromId(id);
  const date = cycleStartDate(id, day);
  date.setMonth(date.getMonth() + direction);
  return createFinancialCycle(localDateString(date), day);
}

export function selectFinancialCycle(state: FinancialCycleState, cycle: FinancialCycle): FinancialCycleState {
  const startDay = getCycleStartDay(state);
  const canonical = createFinancialCycle(cycle.id, startDay);
  return {
    version: 1,
    ...(state.startDay !== undefined ? { startDay } : {}),
    selectedCycleId: canonical.id,
    cycles: { ...state.cycles, [canonical.id]: canonical },
  };
}

export function parseCycleState(text: string): FinancialCycleState {
  const value = JSON.parse(text);
  if (!value || value.version !== 1 || typeof value.selectedCycleId !== 'string' || !value.cycles || typeof value.cycles !== 'object' || Array.isArray(value.cycles)) {
    throw new Error('Armazenamento de ciclos inválido.');
  }
  const startDay = value.startDay !== undefined
    ? normalizeCycleStartDay(value.startDay)
    : cycleDayFromId(value.selectedCycleId);
  const cycles: Record<string, FinancialCycle> = {};
  for (const [id, entry] of Object.entries(value.cycles)) {
    const expected = createFinancialCycle(id, startDay);
    const stored = entry as Partial<FinancialCycle> | null;
    if (!stored || stored.id !== id || stored.startDate !== expected.startDate || stored.endDate !== expected.endDate) throw new Error('Datas de ciclo inválidas.');
    cycles[id] = expected;
  }
  if (!Object.prototype.hasOwnProperty.call(cycles, value.selectedCycleId)) throw new Error('Ciclo selecionado não encontrado.');
  return {
    version: 1,
    ...(value.startDay !== undefined || startDay !== CYCLE_START_DAY ? { startDay } : {}),
    selectedCycleId: value.selectedCycleId,
    cycles,
  };
}

type CycleStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function loadCycleState(storage: CycleStorage, today = new Date(), defaultStartDay: number = CYCLE_START_DAY): FinancialCycleState {
  const stored = storage.getItem(CYCLE_STORAGE_KEY);
  if (stored !== null) return parseCycleState(stored);
  const day = normalizeCycleStartDay(defaultStartDay);
  const cycle = getFinancialCycle(today, day);
  return {
    version: 1,
    ...(day !== CYCLE_START_DAY ? { startDay: day } : {}),
    selectedCycleId: cycle.id,
    cycles: { [cycle.id]: cycle },
  };
}

export function saveCycleState(storage: CycleStorage, state: FinancialCycleState): void {
  const validated = parseCycleState(JSON.stringify(state));
  storage.setItem(CYCLE_STORAGE_KEY, JSON.stringify(validated));
}

// Display only: endDate is the exclusive limit (next cycle's startDay),
// so the interface shows the previous civil day — the last effective day.
export function cycleDisplayEndDate(id: string): string {
  const end = cycleStartDate(id);
  end.setMonth(end.getMonth() + 1);
  end.setDate(end.getDate() - 1);
  return localDateString(end);
}

// Temporary bridge only: financial modules still use the calendar month of
// the cycle's start. It does not copy or classify historical entries as cycles.
export function legacyMonthForCycle(id: string): { year: number; month: number } {
  const date = cycleStartDate(id);
  return { year: date.getFullYear(), month: date.getMonth() };
}