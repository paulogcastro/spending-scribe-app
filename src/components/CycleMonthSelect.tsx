import { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  adjacentCycle,
  cycleDayFromId,
  cycleDisplayEndDate,
  cycleIdForMonth,
  cycleStartDate,
  getFinancialCycle,
} from '@/lib/financialCycles';

function shortBrDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

function formatCycleOptionLabel(cycleId: string, isCurrent: boolean): string {
  const start = cycleStartDate(cycleId);
  const monthShort = start.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const title = `${monthShort.charAt(0).toUpperCase() + monthShort.slice(1)}/${start.getFullYear()}`;
  const end = cycleDisplayEndDate(cycleId);
  return `${title} (${shortBrDate(cycleId)}–${shortBrDate(end)})${isCurrent ? ' · Atual' : ''}`;
}

interface CycleMonthSelectProps {
  id: string;
  ariaLabel: string;
  value: string;
  referenceCycleId: string;
  minCycleId?: string;
  onChange: (cycleId: string) => void;
}

/** Seletor de ciclos financeiros reais respeitando o startDay configurável (F16 / DEC-008). */
export function CycleMonthSelect({
  id,
  ariaLabel,
  value,
  referenceCycleId,
  minCycleId,
  onChange,
}: CycleMonthSelectProps) {
  const startDay = cycleDayFromId(referenceCycleId);
  const todayCycleId = getFinancialCycle(new Date(), startDay).id;

  const options = useMemo(() => {
    const normalizedValue = cycleIdForMonth(value.slice(0, 7), startDay);
    const items: string[] = [];
    let cursor = todayCycleId;
    for (let i = 0; i < 12; i++) {
      cursor = adjacentCycle(cursor, -1).id;
    }
    for (let i = 0; i <= 36; i++) {
      if (!minCycleId || cursor >= minCycleId) {
        items.push(cursor);
      }
      cursor = adjacentCycle(cursor, 1).id;
    }
    if (!items.includes(normalizedValue)) {
      items.push(normalizedValue);
      items.sort();
    }
    return items;
  }, [todayCycleId, value, startDay, minCycleId]);

  const normalizedValue = cycleIdForMonth(value.slice(0, 7), startDay);

  return (
    <Select value={normalizedValue} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={ariaLabel} className="h-11">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(cycleId => (
          <SelectItem key={cycleId} value={cycleId}>
            {formatCycleOptionLabel(cycleId, cycleId === todayCycleId)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
