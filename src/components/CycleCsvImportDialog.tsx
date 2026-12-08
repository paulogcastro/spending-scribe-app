import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Check,
  CopyCheck,
  FileSpreadsheet,
  History,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { CycleMonthSelect } from '@/components/CycleMonthSelect';
import type { useExpenseDomain } from '@/hooks/useExpenseDomain';
import {
  buildImportCandidates,
  decodeCsvBytes,
  parseBankCsvStatement,
  type CsvStatementMode,
  type DetectedStatementMode,
  type ImportCandidateItem,
  type ImportIgnoredReason,
  type ParsedBankStatement,
} from '@/lib/csvStatementImport';
import {
  getBudgetGroupsMap,
  getOrderedBudgetGroups,
  importExpensesBatch,
  type BudgetGroupRecord,
  type ExpenseDomainState,
  type ExpenseNature,
  type ImportExpenseBatchItem,
} from '@/lib/expenseDomain';
import { cycleDisplayEndDate, cycleStartDate } from '@/lib/financialCycles';
import { formatCurrency, formatDate } from '@/lib/format';

const MAX_CSV_FILE_BYTES = 5 * 1024 * 1024;

const IGNORED_REASON_LABELS: Record<ImportIgnoredReason, string> = {
  pagamento_fatura: 'Pagamento de fatura',
  estorno: 'Estorno',
  entrada_credito: 'Entrada / crédito',
  valor_zerado: 'Valor zerado',
};

const NATURE_LABELS: readonly [ExpenseNature, string][] = [
  ['avulso', 'Avulsa'],
  ['recorrente', 'Recorrente'],
  ['parcelado', 'Parcelada'],
];

export interface ImportReviewRowState {
  candidate: ImportCandidateItem;
  selected: boolean;
  description: string;
  group: string;
  categoryId: string;
  paymentMethodId: string;
  paymentOverridden: boolean;
  mode: ExpenseNature;
  dayOfMonthText: string;
  firstInstallmentText: string;
  totalInstallmentsText: string;
  fromHistory: boolean;
}

function parsePositiveInt(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) && value >= 1 ? value : null;
}

function defaultDayFromIsoDate(isoDate: string): string {
  const parsed = Number(isoDate.split('-')[2]);
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 31) return String(parsed);
  return '5';
}

function buildReviewRows(
  candidates: ImportCandidateItem[],
  domainState: ExpenseDomainState,
  defaultPaymentMethodId: string,
  orderedGroups: BudgetGroupRecord[]
): ImportReviewRowState[] {
  const groupsMap = getBudgetGroupsMap(domainState);
  const availableNatures = NATURE_LABELS
    .map(([nature]) => nature)
    .filter(nature => orderedGroups.some(group => group.allowedNatures.includes(nature)));
  const fallbackMode: ExpenseNature = availableNatures.includes('avulso')
    ? 'avulso'
    : (availableNatures[0] ?? 'avulso');

  return candidates.map(candidate => {
    const rawGroup = candidate.suggestedGroup;
    const rawCategory = candidate.suggestedCategoryId;
    const groupRecord = rawGroup ? groupsMap[rawGroup] : undefined;
    const groupValid = Boolean(groupRecord?.active);
    const categoryValid = Boolean(rawCategory && domainState.categories[rawCategory]?.active);
    const fromHistory = groupValid && categoryValid;

    let initialMode: ExpenseNature = fallbackMode;
    if (fromHistory && groupRecord) {
      if (candidate.suggestedNature && groupRecord.allowedNatures.includes(candidate.suggestedNature)) {
        initialMode = candidate.suggestedNature;
      } else if (groupRecord.allowedNatures.includes('avulso')) {
        initialMode = 'avulso';
      } else if (groupRecord.allowedNatures[0]) {
        initialMode = groupRecord.allowedNatures[0];
      }
    }

    return {
      candidate,
      selected: !candidate.possibleDuplicate,
      description: candidate.description,
      group: fromHistory ? (rawGroup ?? '') : '',
      categoryId: fromHistory ? (rawCategory ?? '') : '',
      paymentMethodId: defaultPaymentMethodId,
      paymentOverridden: false,
      mode: initialMode,
      dayOfMonthText: defaultDayFromIsoDate(candidate.date),
      firstInstallmentText: candidate.detectedInstallment ? String(candidate.detectedInstallment.current) : '1',
      totalInstallmentsText: candidate.detectedInstallment ? String(candidate.detectedInstallment.total) : '2',
      fromHistory,
    };
  });
}

function refreshReviewRowsForCycle(
  currentRows: ImportReviewRowState[],
  candidates: ImportCandidateItem[]
): ImportReviewRowState[] {
  const byId = new Map(candidates.map(candidate => [candidate.id, candidate]));
  return currentRows.map(row => {
    const nextCandidate = byId.get(row.candidate.id);
    if (!nextCandidate) return row;

    const wasDuplicate = row.candidate.possibleDuplicate;
    const isDuplicate = nextCandidate.possibleDuplicate;
    let nextSelected = row.selected;
    if (!wasDuplicate && isDuplicate) {
      nextSelected = false;
    } else if (wasDuplicate && !isDuplicate && !row.selected) {
      nextSelected = true;
    }

    return {
      ...row,
      candidate: nextCandidate,
      selected: nextSelected,
    };
  });
}

function getRowValidationError(row: ImportReviewRowState): string | null {
  if (!row.description.trim()) {
    return 'Informe uma descrição para importar este item.';
  }
  if (!row.group || !row.categoryId || !row.paymentMethodId) {
    return 'Escolha grupo, categoria e forma de pagamento para liberar a importação.';
  }
  if (row.mode === 'recorrente') {
    const day = parsePositiveInt(row.dayOfMonthText);
    if (day === null || day > 31) {
      return 'Informe o dia do mês entre 1 e 31 para esta recorrência.';
    }
  }
  if (row.mode === 'parcelado') {
    const current = parsePositiveInt(row.firstInstallmentText);
    const total = parsePositiveInt(row.totalInstallmentsText);
    if (current === null || total === null || current > total) {
      return 'Informe parcela atual e total de parcelas válidos (atual menor ou igual ao total).';
    }
  }
  return null;
}

function buildBatchItems(rows: ImportReviewRowState[]): ImportExpenseBatchItem[] {
  return rows
    .filter(row => row.selected)
    .map(row => {
      const base = {
        description: row.description.trim(),
        amount: row.candidate.amount,
        group: row.group,
        categoryId: row.categoryId,
        paymentMethodId: row.paymentMethodId,
        date: row.candidate.date,
        origin: row.candidate.origin,
      };
      if (row.mode === 'recorrente') {
        return {
          ...base,
          mode: 'recorrente' as const,
          dayOfMonth: parsePositiveInt(row.dayOfMonthText) ?? Number(defaultDayFromIsoDate(row.candidate.date)),
        };
      }
      if (row.mode === 'parcelado') {
        const firstInstallment = parsePositiveInt(row.firstInstallmentText) ?? 1;
        const totalInstallments = Math.max(firstInstallment, parsePositiveInt(row.totalInstallmentsText) ?? 2);
        return {
          ...base,
          mode: 'parcelado' as const,
          firstInstallment,
          totalInstallments,
        };
      }
      return {
        ...base,
        mode: 'avulso' as const,
      };
    });
}

function formatCycleShortLabel(cycleId: string): string {
  const start = cycleStartDate(cycleId);
  const monthShort = start.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const title = `${monthShort.charAt(0).toUpperCase() + monthShort.slice(1)}/${start.getFullYear()}`;
  const end = cycleDisplayEndDate(cycleId);
  const [, sm, sd] = cycleId.split('-');
  const [, em, ed] = end.split('-');
  return `${title} (${sd}/${sm}–${ed}/${em})`;
}

export function CycleCsvImportDialog({
  open,
  onOpenChange,
  cycleId,
  domain,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cycleId: string;
  domain: ReturnType<typeof useExpenseDomain>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetCycleId, setTargetCycleId] = useState(cycleId);
  const [defaultPaymentMethodId, setDefaultPaymentMethodId] = useState('');
  const [fileName, setFileName] = useState('');
  const [rawCsvText, setRawCsvText] = useState('');
  const [statementMode, setStatementMode] = useState<DetectedStatementMode>('fatura');
  const [parsedStatement, setParsedStatement] = useState<ParsedBankStatement | null>(null);
  const [reviewRows, setReviewRows] = useState<ImportReviewRowState[]>([]);
  const [showIgnored, setShowIgnored] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setTargetCycleId(cycleId);
      setDefaultPaymentMethodId('');
      setFileName('');
      setRawCsvText('');
      setStatementMode('fatura');
      setParsedStatement(null);
      setReviewRows([]);
      setShowIgnored(false);
      setErrorMessage(null);
    } else {
      setTargetCycleId(cycleId);
    }
  }, [open, cycleId]);

  const orderedGroups = useMemo(() => getOrderedBudgetGroups(domain.state), [domain.state]);
  const groupsMap = useMemo(() => getBudgetGroupsMap(domain.state), [domain.state]);
  const activeCategories = useMemo(
    () =>
      Object.values(domain.state.categories)
        .filter(category => category.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [domain.state.categories]
  );
  const activePaymentMethods = useMemo(
    () =>
      Object.values(domain.state.paymentMethods)
        .filter(method => method.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [domain.state.paymentMethods]
  );

  // DEC-006 / DEC-013: exibir apenas naturezas aceitas por ao menos um grupo ativo.
  const natureOptions = useMemo(
    () => NATURE_LABELS.filter(([nature]) => orderedGroups.some(group => group.allowedNatures.includes(nature))),
    [orderedGroups]
  );

  const parseAndPopulate = (
    csvText: string,
    mode: CsvStatementMode,
    cycleForCheck: string,
    paymentFallback: string
  ) => {
    const parsed = parseBankCsvStatement(csvText, mode);
    if (parsed.totalDataRows === 0 || (parsed.rows.length === 0 && parsed.ignoredRows.length === 0)) {
      throw new Error('Nenhum lançamento com data e valor válidos foi encontrado neste CSV.');
    }
    const candidates = buildImportCandidates(parsed.rows, domain.state, cycleForCheck);
    setStatementMode(parsed.detectedMode);
    setParsedStatement(parsed);
    setReviewRows(buildReviewRows(candidates, domain.state, paymentFallback, orderedGroups));
    setShowIgnored(parsed.rows.length === 0 && parsed.ignoredRows.length > 0);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);

    if (file.size === 0) {
      setParsedStatement(null);
      setReviewRows([]);
      setFileName('');
      setRawCsvText('');
      setErrorMessage('O arquivo selecionado está vazio. Escolha um arquivo .csv exportado pelo seu banco.');
      return;
    }

    if (file.size > MAX_CSV_FILE_BYTES) {
      setParsedStatement(null);
      setReviewRows([]);
      setFileName('');
      setRawCsvText('');
      setErrorMessage('O arquivo excede o limite de 5 MB. Exporte um período menor ou apenas uma fatura/extrato.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const decoded = decodeCsvBytes(buffer);
      if (!decoded.trim()) {
        throw new Error('O arquivo CSV selecionado não possui conteúdo legível.');
      }
      parseAndPopulate(decoded, 'auto', targetCycleId, defaultPaymentMethodId);
      setFileName(file.name);
      setRawCsvText(decoded);
    } catch (error) {
      setParsedStatement(null);
      setReviewRows([]);
      setFileName('');
      setRawCsvText('');
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível ler o arquivo CSV. Verifique se é uma fatura ou extrato válido.'
      );
    }
  };

  const handleModeSwitch = (nextMode: DetectedStatementMode) => {
    if (!rawCsvText || nextMode === statementMode) return;
    setErrorMessage(null);
    try {
      parseAndPopulate(rawCsvText, nextMode, targetCycleId, defaultPaymentMethodId);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível reinterpretar o arquivo neste formato.'
      );
    }
  };

  const handleTargetCycleChange = (nextCycleId: string) => {
    setTargetCycleId(nextCycleId);
    if (!parsedStatement) return;
    const candidates = buildImportCandidates(parsedStatement.rows, domain.state, nextCycleId);
    setReviewRows(current => refreshReviewRowsForCycle(current, candidates));
  };

  const handleDefaultPaymentChange = (nextPaymentId: string) => {
    setDefaultPaymentMethodId(nextPaymentId);
    setReviewRows(current =>
      current.map(row =>
        row.paymentOverridden
          ? row
          : { ...row, paymentMethodId: nextPaymentId }
      )
    );
  };

  const updateRow = (rowId: string, updater: (row: ImportReviewRowState) => ImportReviewRowState) => {
    setReviewRows(current =>
      current.map(row => (row.candidate.id === rowId ? updater(row) : row))
    );
  };

  // DEC-006 / DEC-013: troca bidirecional entre Grupo e Natureza mantendo compatibilidade com allowedNatures.
  const handleRowGroupChange = (rowId: string, nextGroupId: string) => {
    const targetGroup = groupsMap[nextGroupId];
    if (!targetGroup) return;
    updateRow(rowId, row => {
      const nextMode = targetGroup.allowedNatures.includes(row.mode)
        ? row.mode
        : (targetGroup.allowedNatures[0] ?? row.mode);
      return {
        ...row,
        group: nextGroupId,
        mode: nextMode,
        fromHistory:
          row.fromHistory &&
          nextGroupId === row.candidate.suggestedGroup &&
          row.categoryId === row.candidate.suggestedCategoryId &&
          (!row.candidate.suggestedNature || nextMode === row.candidate.suggestedNature),
      };
    });
  };

  const handleRowNatureChange = (rowId: string, nextMode: ExpenseNature) => {
    updateRow(rowId, row => {
      if (row.mode === nextMode) return row;
      const keepCurrent = row.group && groupsMap[row.group]?.allowedNatures.includes(nextMode);
      const compatible = orderedGroups.find(group => group.allowedNatures.includes(nextMode));
      const nextGroup = keepCurrent ? row.group : (compatible?.id ?? row.group);
      return {
        ...row,
        mode: nextMode,
        group: nextGroup,
        fromHistory:
          row.fromHistory &&
          nextGroup === row.candidate.suggestedGroup &&
          row.categoryId === row.candidate.suggestedCategoryId &&
          (!row.candidate.suggestedNature || nextMode === row.candidate.suggestedNature),
      };
    });
  };

  const handleApplyToMatching = (sourceRow: ImportReviewRowState) => {
    const key = sourceRow.candidate.normalizedMerchantKey;
    if (!key || !sourceRow.group || !sourceRow.categoryId) return;

    const targetGroup = groupsMap[sourceRow.group];
    const effectiveMode = targetGroup?.allowedNatures.includes(sourceRow.mode)
      ? sourceRow.mode
      : (targetGroup?.allowedNatures[0] ?? sourceRow.mode);

    let updatedCount = 0;
    setReviewRows(current =>
      current.map(row => {
        if (
          row.candidate.id === sourceRow.candidate.id ||
          row.candidate.normalizedMerchantKey !== key ||
          row.categoryId
        ) {
          return row;
        }
        updatedCount += 1;
        return {
          ...row,
          group: sourceRow.group,
          mode: effectiveMode,
          categoryId: sourceRow.categoryId,
          paymentMethodId: row.paymentMethodId || sourceRow.paymentMethodId,
          dayOfMonthText: row.dayOfMonthText || sourceRow.dayOfMonthText,
          firstInstallmentText: row.firstInstallmentText || sourceRow.firstInstallmentText,
          totalInstallmentsText: row.totalInstallmentsText || sourceRow.totalInstallmentsText,
          fromHistory: false,
        };
      })
    );

    if (updatedCount > 0) {
      toast.success(
        `Classificação aplicada a ${updatedCount} ${updatedCount === 1 ? 'lançamento igual' : 'lançamentos iguais'}.`
      );
    }
  };

  const handleSelectAllValid = () => {
    setReviewRows(current =>
      current.map(row => ({
        ...row,
        selected: !row.candidate.possibleDuplicate,
      }))
    );
  };

  const handleClearSelection = () => {
    setReviewRows(current =>
      current.map(row => ({
        ...row,
        selected: false,
      }))
    );
  };

  const handleConfirmImport = () => {
    if (domain.readOnly) return;
    const batchItems = buildBatchItems(reviewRows);
    if (batchItems.length === 0) return;

    const ok = domain.mutate(state => importExpensesBatch(state, targetCycleId, batchItems));
    if (!ok) return;

    const recurringCount = batchItems.filter(item => item.mode === 'recorrente').length;
    const installmentCount = batchItems.filter(item => item.mode === 'parcelado').length;
    const detailParts: string[] = [];
    if (recurringCount > 0) {
      detailParts.push(`${recurringCount} ${recurringCount === 1 ? 'recorrente' : 'recorrentes'}`);
    }
    if (installmentCount > 0) {
      detailParts.push(`${installmentCount} ${installmentCount === 1 ? 'parcelada' : 'parceladas'}`);
    }

    const cycleSuffix = targetCycleId !== cycleId ? ` em ${formatCycleShortLabel(targetCycleId)}` : '';
    const detailSuffix = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : '';
    const message = `${batchItems.length} ${batchItems.length === 1 ? 'despesa importada' : 'despesas importadas'}${cycleSuffix}${detailSuffix}.`;
    toast.success(message);
    onOpenChange(false);
  };

  const selectedRows = reviewRows.filter(row => row.selected);
  const selectedCount = selectedRows.length;
  const selectedTotal = selectedRows.reduce((sum, row) => sum + row.candidate.amount, 0);
  const duplicateCount = reviewRows.filter(row => row.candidate.possibleDuplicate).length;
  const incompleteSelectedCount = selectedRows.filter(row => getRowValidationError(row) !== null).length;
  const missingCategoryTotalCount = reviewRows.filter(row => !row.categoryId || !row.group).length;
  const ignoredCount = parsedStatement?.ignoredRows.length ?? 0;

  const unmappedCountByMerchantKey = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of reviewRows) {
      const key = row.candidate.normalizedMerchantKey;
      if (!key || row.categoryId) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [reviewRows]);

  const canImport = !domain.readOnly && selectedCount > 0 && incompleteSelectedCount === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100%-1rem)] w-[calc(100vw-1rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[90%] sm:w-full sm:p-0">
        <DialogHeader className="min-w-0 shrink-0 border-b border-border px-4 py-3 pr-12 sm:px-6 sm:py-4 sm:pr-12">
          <DialogTitle className="text-base sm:text-xl">Importar fatura ou extrato (CSV)</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Revise e classifique os gastos antes de confirmar. Pagamentos de fatura, estornos e entradas são filtrados por padrão.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3.5 py-3.5 sm:px-6 sm:py-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            aria-label="Selecionar arquivo CSV"
            className="sr-only"
            onChange={handleFileChange}
          />

          {errorMessage && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs text-destructive sm:text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!parsedStatement ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-secondary/25 px-4 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Selecione o arquivo .csv do seu banco
                </p>
                <p className="text-xs text-muted-foreground">
                  Compatível com fatura de cartão e extrato de conta do Banco Inter e demais bancos brasileiros (até 5 MB).
                </p>
              </div>
              <Button
                type="button"
                className="h-11 px-5"
                disabled={domain.readOnly}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                Escolher arquivo CSV
              </Button>
            </div>
          ) : (
            <>
              {/* Barra do arquivo carregado + alternador Fatura / Extrato */}
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/20 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground" title={fileName}>
                      {fileName}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {parsedStatement.rows.length} {parsedStatement.rows.length === 1 ? 'despesa detectada' : 'despesas detectadas'} · {ignoredCount} {ignoredCount === 1 ? 'linha ignorada' : 'linhas ignoradas'}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                  <div
                    role="radiogroup"
                    aria-label="Formato do arquivo CSV"
                    className="grid w-full min-w-0 grid-cols-1 gap-1 rounded-xl border border-border bg-secondary/60 p-1 min-[380px]:grid-cols-2 sm:w-auto"
                  >
                    {([
                      ['fatura', 'Fatura de cartão'],
                      ['extrato', 'Extrato bancário'],
                    ] as const).map(([modeKey, label]) => {
                      const active = statementMode === modeKey;
                      return (
                        <button
                          key={modeKey}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleModeSwitch(modeKey)}
                          className={`min-h-11 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-9 sm:whitespace-nowrap ${
                            active
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 shrink-0 sm:h-9"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Trocar arquivo
                  </Button>
                </div>
              </div>

              {/* Cabeçalho do lote: Ciclo de destino + Forma de pagamento padrão */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-3.5 sm:grid-cols-2 sm:p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="csv-target-cycle">Ciclo de destino</Label>
                  <CycleMonthSelect
                    id="csv-target-cycle"
                    ariaLabel="Ciclo de destino"
                    value={targetCycleId}
                    referenceCycleId={cycleId}
                    onChange={handleTargetCycleChange}
                  />
                  <p className="text-xs text-muted-foreground">
                    A data da compra no arquivo não muda o ciclo escolhido.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="csv-default-payment">Forma de pagamento padrão do arquivo</Label>
                  <Select
                    value={defaultPaymentMethodId || undefined}
                    onValueChange={handleDefaultPaymentChange}
                  >
                    <SelectTrigger
                      id="csv-default-payment"
                      aria-label="Forma de pagamento padrão do arquivo"
                      className="h-11"
                    >
                      <SelectValue placeholder="Selecionar para o lote..." />
                    </SelectTrigger>
                    <SelectContent>
                      {activePaymentMethods.map(method => (
                        <SelectItem key={method.id} value={method.id}>
                          {method.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Aplicada às linhas abaixo; você pode ajustar cada despesa individualmente.
                  </p>
                </div>
              </div>

              {/* Resumo de status + toggle Mostrar ignorados */}
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/20 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
                    {selectedCount} {selectedCount === 1 ? 'selecionada' : 'selecionadas'} · {formatCurrency(selectedTotal)}
                  </span>
                  {duplicateCount > 0 && (
                    <span className="rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 font-medium text-warning">
                      {duplicateCount} {duplicateCount === 1 ? 'possível duplicata' : 'possíveis duplicatas'}
                    </span>
                  )}
                  {missingCategoryTotalCount > 0 && (
                    <span className="rounded-full bg-secondary px-2.5 py-1 font-medium text-muted-foreground">
                      {missingCategoryTotalCount} sem categoria
                    </span>
                  )}
                  <span className="rounded-full bg-secondary px-2.5 py-1 font-medium text-muted-foreground">
                    {ignoredCount} {ignoredCount === 1 ? 'ignorado' : 'ignorados'}
                  </span>
                </div>

                <div className="flex min-h-11 items-center justify-between gap-2 sm:min-h-9 sm:justify-end">
                  <Label
                    htmlFor="csv-show-ignored"
                    className="flex min-h-11 flex-1 cursor-pointer items-center text-xs font-medium text-foreground sm:min-h-9 sm:flex-initial"
                  >
                    Mostrar ignorados ({ignoredCount})
                  </Label>
                  <Switch
                    id="csv-show-ignored"
                    checked={showIgnored}
                    onCheckedChange={setShowIgnored}
                    aria-label={`Mostrar ignorados (${ignoredCount})`}
                  />
                </div>
              </div>

              {/* Painel de linhas ignoradas */}
              {showIgnored && (
                <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3.5">
                  <p className="text-xs font-semibold text-foreground">
                    Linhas filtradas automaticamente ({ignoredCount}) — não serão importadas
                  </p>
                  {parsedStatement.ignoredRows.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma linha foi ignorada neste arquivo.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {parsedStatement.ignoredRows.map(row => (
                        <li
                          key={row.id}
                          className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate font-medium text-foreground">{row.description}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground tabular-nums">
                              <span>{formatDate(row.date)}</span>
                              <span>·</span>
                              <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-foreground">
                                {row.ignoredReason ? IGNORED_REASON_LABELS[row.ignoredReason] : 'Ignorado'}
                              </span>
                              {row.sourceHint && <span>· {row.sourceHint}</span>}
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold text-muted-foreground tabular-nums">
                            {formatCurrency(row.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Lista de revisão e de-para */}
              {reviewRows.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
                  Nenhuma despesa ativa encontrada após filtrar entradas, estornos e pagamentos de fatura. Confira as linhas ignoradas acima ou altere o formato entre Fatura e Extrato.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Revisão e classificação ({reviewRows.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-11 px-2.5 text-xs sm:h-8"
                        onClick={handleSelectAllValid}
                      >
                        Selecionar válidas
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-11 px-2.5 text-xs sm:h-8"
                        onClick={handleClearSelection}
                      >
                        Desmarcar todas
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {reviewRows.map(row => {
                      const { candidate } = row;
                      const validationError = row.selected ? getRowValidationError(row) : null;
                      const missing = validationError !== null;
                      const rowLabel = row.description || candidate.description;

                      const merchantKey = candidate.normalizedMerchantKey;
                      const rawUnclassifiedMatching = merchantKey
                        ? (unmappedCountByMerchantKey.get(merchantKey) ?? 0)
                        : 0;
                      const otherMatchingCount =
                        row.group && row.categoryId && merchantKey
                          ? Math.max(0, rawUnclassifiedMatching)
                          : 0;

                      const dayInvalid = row.mode === 'recorrente' && (() => {
                        const day = parsePositiveInt(row.dayOfMonthText);
                        return day === null || day > 31;
                      })();
                      const installmentInvalid = row.mode === 'parcelado' && (() => {
                        const cur = parsePositiveInt(row.firstInstallmentText);
                        const tot = parsePositiveInt(row.totalInstallmentsText);
                        return cur === null || tot === null || cur > tot;
                      })();

                      return (
                        <div
                          key={candidate.id}
                          className={`space-y-3 rounded-xl border p-3.5 transition-colors ${
                            missing
                              ? 'border-destructive/50 bg-card'
                              : row.selected
                                ? 'border-border bg-card'
                                : 'border-border/70 bg-muted/30'
                          }`}
                        >
                          {/* Linha 1: Checkbox + Data + Badges + Valor */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-start gap-1.5">
                              <label
                                htmlFor={`csv-select-${candidate.id}`}
                                className="-ml-2 -mt-1.5 flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center sm:mt-0 sm:min-h-9 sm:min-w-9"
                              >
                                <Checkbox
                                  id={`csv-select-${candidate.id}`}
                                  checked={row.selected}
                                  onCheckedChange={checked =>
                                    updateRow(candidate.id, prev => ({ ...prev, selected: checked === true }))
                                  }
                                  aria-label={`Selecionar ${rowLabel}`}
                                />
                              </label>

                              <div className="min-w-0 flex-1 space-y-1 pt-1 sm:pt-0.5">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground tabular-nums">
                                    {formatDate(candidate.date)}
                                  </span>
                                  {candidate.sourceHint && (
                                    <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
                                      {candidate.sourceHint}
                                    </span>
                                  )}
                                  {candidate.detectedInstallment && (
                                    <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-foreground tabular-nums">
                                      Arquivo: {candidate.detectedInstallment.current}/{candidate.detectedInstallment.total}
                                    </span>
                                  )}
                                  {row.fromHistory && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 font-medium text-primary">
                                      <History className="h-3 w-3" />
                                      Do histórico
                                    </span>
                                  )}
                                  {candidate.possibleDuplicate && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/15 px-2 py-0.5 font-medium text-warning">
                                      <AlertTriangle className="h-3 w-3" />
                                      Possível duplicata
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <span className="shrink-0 pt-1 text-sm font-bold text-foreground tabular-nums sm:pt-0.5">
                              {formatCurrency(candidate.amount)}
                            </span>
                          </div>

                          {candidate.duplicateHint && (
                            <p className="rounded-lg border border-warning/25 bg-warning/10 px-2.5 py-1.5 text-xs text-warning">
                              {candidate.duplicateHint}
                            </p>
                          )}

                          {/* Linha 2: Descrição editável + atalho "Aplicar às X iguais" */}
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <Input
                              value={row.description}
                              onChange={event =>
                                updateRow(candidate.id, prev => ({
                                  ...prev,
                                  description: event.target.value,
                                }))
                              }
                              aria-label={`Descrição de ${candidate.description}`}
                              placeholder="Descrição da despesa"
                              className="h-11 w-full min-w-0 text-sm sm:h-9 sm:flex-1"
                            />
                            {otherMatchingCount > 0 && (
                              <Button
                                type="button"
                                variant="secondary"
                                className="h-11 shrink-0 gap-1.5 text-xs sm:h-9"
                                onClick={() => handleApplyToMatching(row)}
                              >
                                <CopyCheck className="h-3.5 w-3.5" />
                                {otherMatchingCount === 1
                                  ? 'Aplicar à 1 igual'
                                  : `Aplicar às ${otherMatchingCount} iguais`}
                              </Button>
                            )}
                          </div>

                          {/* Linha 3: Seletor Avulsa | Recorrente | Parcelada (toda linha, sincronização bidirecional DEC-006/DEC-013) */}
                          {natureOptions.length > 1 && (
                            <div
                              role="radiogroup"
                              aria-label={`Natureza de ${rowLabel}`}
                              className="grid grid-cols-1 gap-1 rounded-xl border border-border bg-secondary/40 p-1 min-[375px]:grid-cols-3"
                            >
                              {natureOptions.map(([value, label]) => {
                                const active = row.mode === value;
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => handleRowNatureChange(candidate.id, value)}
                                    className={`min-h-11 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:min-h-9 ${
                                      active
                                        ? 'bg-primary text-primary-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Linha 4: Seletores de Grupo (todos os ativos), Categoria e Forma de pagamento */}
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <Select
                              value={row.group || undefined}
                              onValueChange={groupId => handleRowGroupChange(candidate.id, groupId)}
                            >
                              <SelectTrigger
                                aria-label={`Grupo de ${rowLabel}`}
                                aria-invalid={row.selected && !row.group}
                                className="h-11 w-full min-w-0 sm:h-9"
                              >
                                <SelectValue placeholder="Grupo..." />
                              </SelectTrigger>
                              <SelectContent>
                                {orderedGroups.map(group => (
                                  <SelectItem key={group.id} value={group.id}>
                                    {group.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            <Select
                              value={row.categoryId || undefined}
                              onValueChange={categoryId =>
                                updateRow(candidate.id, prev => ({
                                  ...prev,
                                  categoryId,
                                  fromHistory:
                                    prev.fromHistory &&
                                    prev.group === candidate.suggestedGroup &&
                                    categoryId === candidate.suggestedCategoryId,
                                }))
                              }
                            >
                              <SelectTrigger
                                aria-label={`Categoria de ${rowLabel}`}
                                aria-invalid={row.selected && !row.categoryId}
                                className="h-11 w-full min-w-0 sm:h-9"
                              >
                                <SelectValue placeholder="Categoria..." />
                              </SelectTrigger>
                              <SelectContent>
                                {activeCategories.map(category => (
                                  <SelectItem key={category.id} value={category.id}>
                                    {category.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            <Select
                              value={row.paymentMethodId || undefined}
                              onValueChange={paymentMethodId =>
                                updateRow(candidate.id, prev => ({
                                  ...prev,
                                  paymentMethodId,
                                  paymentOverridden: paymentMethodId !== defaultPaymentMethodId,
                                }))
                              }
                            >
                              <SelectTrigger
                                aria-label={`Forma de pagamento de ${rowLabel}`}
                                aria-invalid={row.selected && !row.paymentMethodId}
                                className="h-11 w-full min-w-0 sm:h-9"
                              >
                                <SelectValue placeholder="Pagamento..." />
                              </SelectTrigger>
                              <SelectContent>
                                {activePaymentMethods.map(method => (
                                  <SelectItem key={method.id} value={method.id}>
                                    {method.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {/* Linha 5 (condicional): campos numéricos livres para Recorrente ou Parcelada */}
                          {row.mode === 'recorrente' && (
                            <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-secondary/25 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                              <div className="space-y-0.5">
                                <Label htmlFor={`csv-day-${candidate.id}`} className="text-xs font-medium text-foreground">
                                  Dia do mês (1 a 31)
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                  Repete nos próximos ciclos a partir do ciclo de destino.
                                </p>
                              </div>
                              <Input
                                id={`csv-day-${candidate.id}`}
                                type="text"
                                inputMode="numeric"
                                value={row.dayOfMonthText}
                                onChange={event =>
                                  updateRow(candidate.id, prev => ({
                                    ...prev,
                                    dayOfMonthText: event.target.value.replace(/[^\d]/g, ''),
                                  }))
                                }
                                aria-label={`Dia do mês de ${rowLabel}`}
                                aria-invalid={row.selected && dayInvalid}
                                placeholder="1 a 31"
                                className="h-11 w-full tabular-nums sm:h-9 sm:w-28"
                              />
                            </div>
                          )}

                          {row.mode === 'parcelado' && (
                            <div className="space-y-2 rounded-lg border border-border/80 bg-secondary/25 p-2.5">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label htmlFor={`csv-inst-cur-${candidate.id}`} className="text-xs font-medium text-foreground">
                                    Parcela atual
                                  </Label>
                                  <Input
                                    id={`csv-inst-cur-${candidate.id}`}
                                    type="text"
                                    inputMode="numeric"
                                    value={row.firstInstallmentText}
                                    onChange={event =>
                                      updateRow(candidate.id, prev => ({
                                        ...prev,
                                        firstInstallmentText: event.target.value.replace(/[^\d]/g, ''),
                                      }))
                                    }
                                    aria-label={`Parcela atual de ${rowLabel}`}
                                    aria-invalid={row.selected && installmentInvalid}
                                    placeholder="Ex.: 1"
                                    className="h-11 w-full tabular-nums sm:h-9"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <Label htmlFor={`csv-inst-tot-${candidate.id}`} className="text-xs font-medium text-foreground">
                                    Total de parcelas
                                  </Label>
                                  <Input
                                    id={`csv-inst-tot-${candidate.id}`}
                                    type="text"
                                    inputMode="numeric"
                                    value={row.totalInstallmentsText}
                                    onChange={event =>
                                      updateRow(candidate.id, prev => ({
                                        ...prev,
                                        totalInstallmentsText: event.target.value.replace(/[^\d]/g, ''),
                                      }))
                                    }
                                    aria-label={`Total de parcelas de ${rowLabel}`}
                                    aria-invalid={row.selected && installmentInvalid}
                                    placeholder="Ex.: 10"
                                    className="h-11 w-full tabular-nums sm:h-9"
                                  />
                                </div>
                              </div>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {candidate.detectedInstallment
                                  ? `Detectado no CSV: ${candidate.detectedInstallment.current}/${candidate.detectedInstallment.total}. Lança esta no ciclo de destino e projeta as seguintes.`
                                  : 'Lança esta parcela no ciclo de destino e projeta as restantes até o total.'}
                              </p>
                            </div>
                          )}

                          {validationError && (
                            <p className="text-xs text-destructive">
                              {validationError}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="min-w-0 shrink-0 flex-col gap-2 border-t border-border bg-card px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3 sm:space-x-0">
          <div className="text-xs text-muted-foreground">
            {parsedStatement && selectedCount > 0 && incompleteSelectedCount > 0 ? (
              <span className="font-medium text-destructive">
                Falta completar {incompleteSelectedCount}{' '}
                {incompleteSelectedCount === 1 ? 'despesa selecionada' : 'despesas selecionadas'}.
              </span>
            ) : parsedStatement && selectedCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                <Check className="h-3.5 w-3.5 text-primary" />
                Tudo pronto: {selectedCount} {selectedCount === 1 ? 'despesa' : 'despesas'} ({formatCurrency(selectedTotal)})
              </span>
            ) : (
              <span>Selecione pelo menos uma despesa para importar.</span>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="outline"
              className="h-11 sm:h-10"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="h-11 sm:h-10"
              disabled={!canImport}
              onClick={handleConfirmImport}
            >
              {selectedCount > 0
                ? `Importar ${selectedCount} ${selectedCount === 1 ? 'despesa' : 'despesas'}`
                : 'Importar despesas'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
