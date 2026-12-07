import { getBudgetGroupsMap, isExpenseNatureCompatible, type ExpenseDomainState, type ExpenseNature, type ExpenseOccurrence, type ExpenseOrigin } from './expenseDomain';

export type CsvStatementMode = 'auto' | 'fatura' | 'extrato';
export type DetectedStatementMode = 'fatura' | 'extrato';
export type ImportIgnoredReason = 'pagamento_fatura' | 'estorno' | 'entrada_credito' | 'valor_zerado';

export interface DetectedInstallment {
  current: number;
  total: number;
}

export interface ImportSourceRow {
  id: string;
  date: string;
  description: string;
  amount: number;
  detectedInstallment?: DetectedInstallment;
  ignoredReason?: ImportIgnoredReason;
  sourceHint?: string;
  origin?: ExpenseOrigin;
}

export interface ParsedBankStatement {
  detectedMode: DetectedStatementMode;
  delimiter: ';' | ',';
  rows: ImportSourceRow[];
  ignoredRows: ImportSourceRow[];
  totalDataRows: number;
}

export interface ImportCandidateItem {
  id: string;
  date: string;
  description: string;
  normalizedMerchantKey: string;
  amount: number;
  origin: ExpenseOrigin;
  detectedInstallment?: DetectedInstallment;
  ignoredReason?: ImportIgnoredReason;
  sourceHint?: string;
  suggestedGroup?: string;
  suggestedCategoryId?: string;
  suggestedNature?: ExpenseNature;
  possibleDuplicate: boolean;
  duplicateHint?: string;
}

interface ColumnMap {
  date: number;
  amount: number;
  description: number;
  history: number;
  type: number;
  category: number;
  balance: number;
}

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeLabel(value: string): string {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[:()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function decodeCsvBytes(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  return text.replace(/^\uFEFF/, '');
}

function parseCsvRecords(text: string, delimiter: ';' | ','): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some(cell => cell !== '')) records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some(cell => cell !== '')) records.push(row);
  return records;
}

const DATE_HEADERS = new Set([
  'data', 'data lancamento', 'data do lancamento', 'data compra',
  'data da compra', 'data transacao', 'data movimento', 'date',
]);
const DESC_HEADERS = new Set([
  'lancamento', 'descricao', 'estabelecimento', 'titulo', 'title',
  'description', 'memo', 'detalhe', 'detalhes',
]);
const HISTORY_HEADERS = new Set(['historico', 'operacao', 'transacao']);
const TYPE_HEADERS = new Set(['tipo', 'tipo lancamento', 'modalidade', 'parcela']);
const CATEGORY_HEADERS = new Set(['categoria', 'category']);
const AMOUNT_HEADERS = new Set(['valor', 'valor r$', 'amount', 'quantia', 'valor total']);
const BALANCE_HEADERS = new Set(['saldo', 'saldo r$', 'balance']);

function matchHeaderColumns(cells: string[]): ColumnMap | null {
  const map: ColumnMap = { date: -1, amount: -1, description: -1, history: -1, type: -1, category: -1, balance: -1 };
  cells.forEach((raw, idx) => {
    const col = normalizeLabel(raw);
    if (map.date === -1 && DATE_HEADERS.has(col)) map.date = idx;
    else if (map.description === -1 && DESC_HEADERS.has(col)) map.description = idx;
    else if (map.history === -1 && HISTORY_HEADERS.has(col)) map.history = idx;
    else if (map.type === -1 && TYPE_HEADERS.has(col)) map.type = idx;
    else if (map.category === -1 && CATEGORY_HEADERS.has(col)) map.category = idx;
    else if (map.amount === -1 && AMOUNT_HEADERS.has(col)) map.amount = idx;
    else if (map.balance === -1 && BALANCE_HEADERS.has(col)) map.balance = idx;
  });

  if (map.date === -1 || map.amount === -1) return null;
  if (map.description === -1 && map.history === -1) return null;
  return map;
}

function headerScore(map: ColumnMap): number {
  return [map.date, map.amount, map.description, map.history, map.type, map.category, map.balance]
    .filter(index => index !== -1).length;
}

function locateHeader(text: string): { delimiter: ';' | ','; records: string[][]; headerIndex: number; columns: ColumnMap } {
  let best: { delimiter: ';' | ','; records: string[][]; headerIndex: number; columns: ColumnMap; score: number } | null = null;

  for (const delimiter of [';', ','] as const) {
    const records = parseCsvRecords(text, delimiter);
    for (let i = 0; i < Math.min(records.length, 30); i++) {
      const columns = matchHeaderColumns(records[i]);
      if (!columns) continue;
      const score = headerScore(columns);
      if (!best || score > best.score) {
        best = { delimiter, records, headerIndex: i, columns, score };
      }
      break;
    }
  }

  if (!best) {
    throw new Error('Não foi possível identificar as colunas do CSV (Data, Descrição e Valor). Confira se o arquivo é uma fatura ou extrato válido.');
  }
  return { delimiter: best.delimiter, records: best.records, headerIndex: best.headerIndex, columns: best.columns };
}

function isValidCivilDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const maxDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDays;
}

function parseCivilDate(raw: string): string | null {
  const value = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) {
    const [, y, m, d] = iso;
    return isValidCivilDate(Number(y), Number(m), Number(d)) ? `${y}-${m}-${d}` : null;
  }

  const br = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(value);
  if (!br) return null;
  const day = Number(br[1]);
  const month = Number(br[2]);
  const year = br[3].length === 2 ? 2000 + Number(br[3]) : Number(br[3]);
  if (!isValidCivilDate(year, month, day)) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseBrMoney(raw: string): number | null {
  let cleaned = raw
    .replace(/[\u00a0\u202f\s]/g, '')
    .replace(/R\$/gi, '');
  if (!cleaned) return null;

  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (cleaned.startsWith('-')) {
    negative = !negative;
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }
  if (!cleaned || !/^\d[\d.,]*$/.test(cleaned)) return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized: string;

  if (lastComma !== -1 && lastDot !== -1) {
    normalized = lastComma > lastDot
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '');
  } else if (lastComma !== -1) {
    normalized = /,\d{1,2}$/.test(cleaned)
      ? cleaned.replace(',', '.')
      : cleaned.replace(/,/g, '');
  } else if (lastDot !== -1) {
    normalized = /\.\d{1,2}$/.test(cleaned)
      ? cleaned
      : /^\d{1,3}(\.\d{3})+$/.test(cleaned)
        ? cleaned.replace(/\./g, '')
        : cleaned;
  } else {
    normalized = cleaned;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  const signed = negative ? -value : value;
  return Math.round(signed * 100) / 100;
}

function detectInstallment(description: string, typeText: string): DetectedInstallment | undefined {
  const parseValid = (a: string, b: string): DetectedInstallment | undefined => {
    const current = Number(a);
    const total = Number(b);
    if (!Number.isInteger(current) || !Number.isInteger(total)) return undefined;
    if (current < 1 || total < 2 || current > total || total > 99) return undefined;
    return { current, total };
  };

  const keywordPattern = /(?:parcela|parc\.?|prest\.?)\s*(?:n[°º]?\s*)?(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i;
  for (const source of [typeText, description]) {
    const match = keywordPattern.exec(source);
    if (match) {
      const parsed = parseValid(match[1], match[2]);
      if (parsed) return parsed;
    }
  }

  if (typeText) {
    const typeMatch = /\b(\d{1,2})\s*\/\s*(\d{1,2})(?!\/\d)\b/.exec(typeText);
    if (typeMatch) {
      const parsed = parseValid(typeMatch[1], typeMatch[2]);
      if (parsed) return parsed;
    }
  }

  const suffixMatch = /(?:\s*[-–(]\s*|\s+)(\d{1,2})\/(\d{1,2})\)?\s*$/.exec(description);
  if (suffixMatch) {
    return parseValid(suffixMatch[1], suffixMatch[2]);
  }
  return undefined;
}

function detectStatementMode(
  requested: CsvStatementMode,
  preamble: string[][],
  header: string[],
  columns: ColumnMap,
  signedAmounts: number[]
): DetectedStatementMode {
  if (requested === 'fatura' || requested === 'extrato') return requested;

  const preambleText = normalizeLabel(preamble.flat().join(' '));
  const normalizedHeaders = header.map(normalizeLabel);

  if (
    columns.balance !== -1 ||
    columns.history !== -1 ||
    normalizedHeaders.includes('data lancamento') ||
    normalizedHeaders.includes('data do lancamento') ||
    preambleText.includes('extrato') ||
    preambleText.includes('conta corrente')
  ) {
    return 'extrato';
  }
  if (
    columns.type !== -1 ||
    normalizedHeaders.includes('lancamento') ||
    preambleText.includes('fatura') ||
    preambleText.includes('cartao')
  ) {
    return 'fatura';
  }

  const negativeCount = signedAmounts.filter(v => v < 0).length;
  const positiveCount = signedAmounts.filter(v => v > 0).length;
  return negativeCount > positiveCount ? 'extrato' : 'fatura';
}

const INVOICE_PAYMENT_TERMS = [
  'pagamento de fatura',
  'pagto fatura',
  'pagamento fatura',
  'pag fatura',
  'pagamento cartao',
  'pagto cartao',
  'fatura cartao',
  'fatura do cartao',
  'fatura inter',
  'fatura nubank',
  'fatura itau',
  'pagamento on line',
  'pagamento online',
  'pagamento recebido',
];

const REFUND_TERMS = [
  'estorno',
  'estornado',
  'devolucao',
  'reembolso',
  'cashback',
  'chargeback',
  'cancelamento de compra',
];

const CREDIT_ENTRY_TERMS = [
  'pix recebido',
  'transferencia recebida',
  'ted recebida',
  'doc recebido',
  'deposito recebido',
  'credito de ',
  'salario recebido',
];

function classifyIgnoredReason(
  mode: DetectedStatementMode,
  rawAmount: number,
  description: string,
  history: string,
  typeText: string
): ImportIgnoredReason | undefined {
  if (Math.abs(rawAmount) < 0.005) return 'valor_zerado';

  const combined = normalizeLabel(`${history} ${description} ${typeText}`);
  const normalizedType = normalizeLabel(typeText);

  if (
    INVOICE_PAYMENT_TERMS.some(term => combined.includes(term)) ||
    (mode === 'fatura' && (
      normalizedType === 'pagamento' ||
      normalizedType.includes('pagamento') ||
      combined.startsWith('pagamento ') ||
      combined.startsWith('pagto ')
    ))
  ) {
    return 'pagamento_fatura';
  }

  if (REFUND_TERMS.some(term => combined.includes(term))) {
    return 'estorno';
  }

  if (mode === 'fatura') {
    if (rawAmount < 0) {
      return CREDIT_ENTRY_TERMS.some(term => combined.includes(term)) || normalizedType.includes('credito')
        ? 'entrada_credito'
        : 'estorno';
    }
    return undefined;
  }

  // Modo extrato: saídas são negativas e entradas/créditos são positivos.
  if (rawAmount > 0) {
    return 'entrada_credito';
  }
  if (CREDIT_ENTRY_TERMS.some(term => combined.includes(term))) {
    return 'entrada_credito';
  }
  return undefined;
}

function composeDescription(description: string, history: string): string {
  const desc = description.trim();
  const hist = history.trim();
  if (!desc && !hist) return 'Lançamento sem descrição';
  if (!hist) return desc;
  if (!desc) return hist;
  const normDesc = normalizeLabel(desc);
  const normHist = normalizeLabel(hist);
  if (normDesc.includes(normHist)) return desc;
  if (normHist.includes(normDesc)) return hist;
  return `${hist} - ${desc}`;
}

export function parseBankCsvStatement(text: string, mode: CsvStatementMode = 'auto'): ParsedBankStatement {
  const { delimiter, records, headerIndex, columns } = locateHeader(text);
  const preamble = records.slice(0, headerIndex);
  const header = records[headerIndex];
  const body = records.slice(headerIndex + 1);

  const rawEntries: {
    index: number;
    date: string;
    description: string;
    history: string;
    typeText: string;
    categoryText: string;
    rawAmount: number;
  }[] = [];

  for (let i = 0; i < body.length; i++) {
    const row = body[i];
    const date = parseCivilDate(row[columns.date] ?? '');
    const rawAmount = parseBrMoney(row[columns.amount] ?? '');
    if (!date || rawAmount === null) continue;

    rawEntries.push({
      index: i + 1,
      date,
      description: columns.description !== -1 ? (row[columns.description] ?? '') : '',
      history: columns.history !== -1 ? (row[columns.history] ?? '') : '',
      typeText: columns.type !== -1 ? (row[columns.type] ?? '') : '',
      categoryText: columns.category !== -1 ? (row[columns.category] ?? '') : '',
      rawAmount,
    });
  }

  const detectedMode = detectStatementMode(
    mode,
    preamble,
    header,
    columns,
    rawEntries.map(entry => entry.rawAmount)
  );

  const rows: ImportSourceRow[] = [];
  const ignoredRows: ImportSourceRow[] = [];

  for (const entry of rawEntries) {
    const description = composeDescription(entry.description, entry.history);
    const ignoredReason = classifyIgnoredReason(
      detectedMode,
      entry.rawAmount,
      entry.description,
      entry.history,
      entry.typeText
    );
    const detectedInstallment = ignoredReason
      ? undefined
      : detectInstallment(description, entry.typeText);
    const hintParts = [entry.categoryText, entry.typeText].map(s => s.trim()).filter(Boolean);

    const item: ImportSourceRow = {
      id: `csv-row-${entry.index}`,
      date: entry.date,
      description,
      amount: Math.round(Math.abs(entry.rawAmount) * 100) / 100,
      origin: 'importacao',
      ...(detectedInstallment ? { detectedInstallment } : {}),
      ...(ignoredReason ? { ignoredReason } : {}),
      ...(hintParts.length > 0 ? { sourceHint: hintParts.join(' · ') } : {}),
    };

    if (ignoredReason) ignoredRows.push(item);
    else rows.push(item);
  }

  return {
    detectedMode,
    delimiter,
    rows,
    ignoredRows,
    totalDataRows: rawEntries.length,
  };
}

export function normalizeMerchantKey(description: string): string {
  const base = stripAccents(description)
    .toLowerCase()
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/(?:parcela|parc\.?|prest\.?)\s*(?:n[°º]?\s*)?\d{1,2}\s*(?:\/|de)\s*\d{1,2}\b/gi, ' ')
    .replace(/(?:\s*[-–(]\s*|\s+)\d{1,2}\/\d{1,2}\)?\s*$/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
    .replace(/\bcp\s*:?\s*\d+\b/g, ' ')
    .replace(/[#*]\d+\b/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim();

  if (base) return base;
  return stripAccents(description).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function formatBrDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return day && month && year ? `${day}/${month}/${year}` : isoDate;
}

function buildLatestHistoryMap(domain: ExpenseDomainState): Map<string, ExpenseOccurrence> {
  const latestByKey = new Map<string, { cycleId: string; occurrence: ExpenseOccurrence }>();
  const sortedCycleIds = Object.keys(domain.cycles).sort((a, b) => b.localeCompare(a));

  for (const cycleId of sortedCycleIds) {
    const items = domain.cycles[cycleId] ?? [];
    for (const occurrence of items) {
      const key = normalizeMerchantKey(occurrence.description);
      if (!key) continue;
      const current = latestByKey.get(key);
      if (
        !current ||
        cycleId > current.cycleId ||
        (cycleId === current.cycleId && occurrence.date > current.occurrence.date)
      ) {
        latestByKey.set(key, { cycleId, occurrence });
      }
    }
  }

  return new Map(Array.from(latestByKey.entries(), ([key, value]) => [key, value.occurrence]));
}

export function buildImportCandidates(
  parsedRows: ImportSourceRow[],
  domain: ExpenseDomainState,
  targetCycleId: string
): ImportCandidateItem[] {
  const groupsMap = getBudgetGroupsMap(domain);
  const historyMap = buildLatestHistoryMap(domain);
  const targetOccurrences = domain.cycles[targetCycleId] ?? [];

  return parsedRows.map(row => {
    const normalizedKey = normalizeMerchantKey(row.description);
    const historical = normalizedKey ? historyMap.get(normalizedKey) : undefined;
    const hasActiveSuggestion =
      historical !== undefined &&
      Boolean(groupsMap[historical.group]?.active) &&
      Boolean(domain.categories[historical.categoryId]?.active);
    const suggestedNature =
      hasActiveSuggestion && isExpenseNatureCompatible(historical.group, historical.nature, groupsMap)
        ? historical.nature
        : undefined;

    const rowCents = toCents(row.amount);
    const duplicate = targetOccurrences.find(existing => {
      if (toCents(existing.amount) !== rowCents) return false;
      if (existing.date === row.date) return true;
      return Boolean(normalizedKey) && normalizeMerchantKey(existing.description) === normalizedKey;
    });

    const duplicateHint = duplicate
      ? duplicate.installment
        ? `Já existe neste ciclo: "${duplicate.description}" (parcela ${duplicate.installment.number}/${duplicate.installment.total} em ${formatBrDate(duplicate.date)})`
        : `Já existe neste ciclo: "${duplicate.description}" em ${formatBrDate(duplicate.date)}`
      : undefined;

    return {
      id: row.id,
      date: row.date,
      description: row.description,
      normalizedMerchantKey: normalizedKey,
      amount: row.amount,
      origin: row.origin ?? 'importacao',
      ...(row.detectedInstallment ? { detectedInstallment: row.detectedInstallment } : {}),
      ...(row.ignoredReason ? { ignoredReason: row.ignoredReason } : {}),
      ...(row.sourceHint ? { sourceHint: row.sourceHint } : {}),
      ...(hasActiveSuggestion
        ? {
            suggestedGroup: historical.group,
            suggestedCategoryId: historical.categoryId,
            ...(suggestedNature ? { suggestedNature } : {}),
          }
        : {}),
      possibleDuplicate: Boolean(duplicate),
      ...(duplicateHint ? { duplicateHint } : {}),
    };
  });
}
