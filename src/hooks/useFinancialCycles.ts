import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  adjacentCycle,
  getCycleStartDay,
  getFinancialCycle,
  loadCycleState,
  saveCycleState,
  selectFinancialCycle,
} from '@/lib/financialCycles';
import { applyCycleStartDayChange } from '@/lib/cycleStartDayMigration';
import { markCloudPushPending } from '@/lib/cloudSync';
import { setPostReloadNotice } from '@/lib/postReloadNotice';

export function useFinancialCycles() {
  const [initial] = useState(() => {
    try {
      return { state: loadCycleState(localStorage), error: false };
    } catch {
      const cycle = getFinancialCycle();
      return { state: { version: 1 as const, selectedCycleId: cycle.id, cycles: { [cycle.id]: cycle } }, error: true };
    }
  });
  const [state, setState] = useState(initial.state);
  const startDay = getCycleStartDay(state);

  useEffect(() => {
    if (initial.error) {
      toast.error('Não foi possível recuperar os ciclos. Os dados armazenados foram preservados.');
      return;
    }
    try { saveCycleState(localStorage, initial.state); }
    catch { toast.error('Não foi possível salvar os ciclos neste navegador.'); }
  }, [initial]);

  const navigate = (direction: -1 | 1) => {
    if (initial.error) {
      toast.error('A navegação foi suspensa para preservar os ciclos armazenados.');
      return;
    }
    const next = selectFinancialCycle(state, adjacentCycle(state.selectedCycleId, direction));
    try {
      saveCycleState(localStorage, next);
      setState(next);
    } catch { toast.error('Não foi possível salvar o ciclo. A seleção anterior foi mantida.'); }
  };

  const goToCurrent = () => {
    if (initial.error) return;
    const next = selectFinancialCycle(state, getFinancialCycle(new Date(), startDay));
    try {
      saveCycleState(localStorage, next);
      setState(next);
    } catch { toast.error('Não foi possível salvar o ciclo. A seleção anterior foi mantida.'); }
  };

  const changeStartDay = (newStartDay: number, options?: { returnToSettings?: boolean }): boolean => {
    if (initial.error) {
      toast.error('Não é possível alterar o dia do ciclo enquanto houver erro de leitura nos dados.');
      return false;
    }
    if (newStartDay === startDay) return true;
    try {
      applyCycleStartDayChange(localStorage, newStartDay);
      markCloudPushPending();
      setPostReloadNotice({
        message: `Ciclo ajustado para iniciar todo dia ${newStartDay}.`,
        tab: options?.returnToSettings ? 'settings' : undefined,
      });
      // Recarrega imediatamente sem alterar o state em memória antes,
      // evitando que hooks ainda com chaves antigas sobrescrevam o localStorage migrado.
      window.location.reload();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível alterar o dia do ciclo.');
      return false;
    }
  };

  return { cycle: state.cycles[state.selectedCycleId], startDay, navigate, goToCurrent, changeStartDay };
}