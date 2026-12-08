import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImportCandidates,
  decodeCsvBytes,
  normalizeMerchantKey,
  parseBankCsvStatement,
} from './csvStatementImport';
import {
  addCommitment,
  addManualExpense,
  createExpenseDomainState,
  deactivateExpenseCatalogRecord,
  EXPENSE_DOMAIN_STORAGE_KEY,
  generateCycleCommitments,
  importExpensesBatch,
  materializePendingCommitments,
  plannedCommitments,
  saveBudgetGroup,
} from './expenseDomain';
import { applyBackup, buildBackup } from './backup';
import { CYCLE_STORAGE_KEY, adjacentCycle, createFinancialCycle } from './financialCycles';
import { PLANNING_STORAGE_KEY, createEmptyPlanning } from './cyclePlanning';

// Codifica string Latin-1/Windows-1252 em bytes para simular exportações reais do Banco Inter.
function encodeWindows1252(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

test('decodeCsvBytes suporta UTF-8 com BOM e faz fallback para Windows-1252', () => {
  const utf8WithBom = new TextEncoder().encode('\uFEFFData,Lançamento,Valor\n10/11/2026,Café Central,R$ 15,90');
  const decodedUtf8 = decodeCsvBytes(utf8WithBom.buffer);
  assert.ok(decodedUtf8.startsWith('Data,Lançamento,Valor'));
  assert.ok(decodedUtf8.includes('Café Central'));

  const win1252Text = 'Data Lançamento;Histórico;Descrição;Valor;Saldo\n05/11/2026;Compra no débito;Açaí do João;-22,50;1.000,00';
  const decodedWin = decodeCsvBytes(encodeWindows1252(win1252Text));
  assert.equal(decodedWin, win1252Text);
});

test('parseBankCsvStatement cobre Fatura CSV real do Banco Inter (BOM, NBSP em R$, Parcela X/Y, Pagamento e Estorno)', () => {
  const csv = [
    '\uFEFFData,Lançamento,Categoria,Tipo,Valor',
    '10/11/2026,PAGAMENTO ON LINE,Outros,Pagamento,"-R$\u00A01.850,00"',
    '12/11/2026,MERCADO LIVRE,Compras,Parcela 3/10,"R$\u00A0149,90"',
    '13/11/2026,"UBER *TRIP ""SP""",Transporte,Compra à vista,"R$\u00A028,50"',
    '14/11/2026,ESTORNO IFOOD,Alimentação,Estorno,"R$\u00A0-45,00"',
    '15/11/2026,VERIFICACAO CARTAO,Outros,Compra à vista,"R$\u00A00,00"',
    '16/11/2026,CREDITO DE ANUIDADE,Outros,Crédito,"-R$\u00A030,00"',
  ].join('\r\n');

  const parsed = parseBankCsvStatement(csv);
  assert.equal(parsed.detectedMode, 'fatura');
  assert.equal(parsed.delimiter, ',');
  assert.equal(parsed.totalDataRows, 6);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.ignoredRows.length, 4);

  assert.equal(parsed.rows[0].date, '2026-11-12');
  assert.equal(parsed.rows[0].description, 'MERCADO LIVRE');
  assert.equal(parsed.rows[0].amount, 149.9);
  assert.deepEqual(parsed.rows[0].detectedInstallment, { current: 3, total: 10 });
  assert.equal(parsed.rows[0].origin, 'importacao');

  assert.equal(parsed.rows[1].date, '2026-11-13');
  assert.equal(parsed.rows[1].description, 'UBER *TRIP "SP"');
  assert.equal(parsed.rows[1].amount, 28.5);
  assert.equal(parsed.rows[1].detectedInstallment, undefined);

  const reasons = Object.fromEntries(parsed.ignoredRows.map(row => [row.description, row.ignoredReason]));
  assert.equal(reasons['PAGAMENTO ON LINE'], 'pagamento_fatura');
  assert.equal(reasons['ESTORNO IFOOD'], 'estorno');
  assert.equal(reasons['VERIFICACAO CARTAO'], 'valor_zerado');
  assert.equal(reasons['CREDITO DE ANUIDADE'], 'entrada_credito');
});

test('parseBankCsvStatement cobre Extrato CSV real do Banco Inter em Windows-1252 com metadados no topo', () => {
  const rawInterExtrato = [
    'Extrato Conta Corrente ',
    'Conta ;12345678-9',
    'Período ;01/11/2026 a 30/11/2026',
    'Saldo: ;1.234,56',
    '',
    'Data Lançamento;Histórico;Descrição;Valor;Saldo',
    '05/11/2026;Pix enviado;PADARIA BOM DIA;-25,90;1.208,66',
    '06/11/2026;Pix recebido;JOÃO SILVA;500,00;1.708,66',
    '07/11/2026;Pagamento de fatura;Cartão Inter;-1.850,00;-141,34',
    '08/11/2026;Compra no débito;SUPERMERCADO CENTRAL;-210,45;-351,79',
    '09/11/2026;Estorno;SUPERMERCADO CENTRAL;21,00;-330,79',
    '10/11/2026;Pagamento efetuado;ENEL ENERGIA;-180,00;-510,79',
    '11/11/2026;Transferência recebida;EMPRESA XYZ;3.500,00;2.989,21',
    '12/11/2026;Tarifa isenta;;0,00;2.989,21',
  ].join('\r\n');

  const decoded = decodeCsvBytes(encodeWindows1252(rawInterExtrato));
  const parsed = parseBankCsvStatement(decoded);

  assert.equal(parsed.detectedMode, 'extrato');
  assert.equal(parsed.delimiter, ';');
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.ignoredRows.length, 5);

  assert.deepEqual(
    parsed.rows.map(r => ({ date: r.date, description: r.description, amount: r.amount })),
    [
      { date: '2026-11-05', description: 'Pix enviado - PADARIA BOM DIA', amount: 25.9 },
      { date: '2026-11-08', description: 'Compra no débito - SUPERMERCADO CENTRAL', amount: 210.45 },
      { date: '2026-11-10', description: 'Pagamento efetuado - ENEL ENERGIA', amount: 180 },
    ]
  );

  const ignoredByDate = Object.fromEntries(parsed.ignoredRows.map(row => [row.date, row.ignoredReason]));
  assert.equal(ignoredByDate['2026-11-06'], 'entrada_credito');
  assert.equal(ignoredByDate['2026-11-07'], 'pagamento_fatura');
  assert.equal(ignoredByDate['2026-11-09'], 'estorno');
  assert.equal(ignoredByDate['2026-11-11'], 'entrada_credito');
  assert.equal(ignoredByDate['2026-11-12'], 'valor_zerado');
});

test('parseBankCsvStatement cobre variações BR (Nubank ISO/ponto decimal, DD/MM/AA, parcelas na descrição e cabeçalho inválido)', () => {
  const csv = [
    'date,title,amount',
    '2026-11-05,Magalu Parc 02/12,199.90',
    '06/11/26,Amazon Br 03/06,85.00',
    '29/02/2028,Farmacia Bissexto,42.10',
    '31/02/2026,Data Invalida Ignorada,10.00',
    '2026-11-07,Pagamento recebido,-1500.00',
  ].join('\n');

  const parsed = parseBankCsvStatement(csv, 'fatura');
  assert.equal(parsed.rows.length, 3);
  assert.deepEqual(parsed.rows[0].detectedInstallment, { current: 2, total: 12 });
  assert.equal(parsed.rows[1].date, '2026-11-06');
  assert.deepEqual(parsed.rows[1].detectedInstallment, { current: 3, total: 6 });
  assert.equal(parsed.rows[2].date, '2028-02-29');
  assert.equal(parsed.ignoredRows.length, 1);
  assert.equal(parsed.ignoredRows[0].ignoredReason, 'pagamento_fatura');

  assert.throws(() => parseBankCsvStatement('foo;bar\n1;2'), /colunas do CSV/i);
});

test('normalizeMerchantKey é determinística e remove acentos, parcelas e ruído numérico', () => {
  assert.equal(normalizeMerchantKey('MERCADO LIVRE - Parcela 3/10'), 'mercado livre');
  assert.equal(normalizeMerchantKey('Mercado Livre 04/10'), 'mercado livre');
  assert.equal(normalizeMerchantKey('DROGARIA SÃO PAULO 02/03'), 'drogaria sao paulo');
  assert.equal(normalizeMerchantKey('UBER *TRIP 99812'), 'uber trip');
  assert.equal(normalizeMerchantKey('99'), '99');
});

test('buildImportCandidates faz de-para pelo histórico ativo, ignora inativos e detecta duplicatas no ciclo destino', () => {
  let domain = createExpenseDomainState();
  // Histórico antigo vs recente para mesmo estabelecimento (deve prevalecer o mais recente).
  domain = addManualExpense(domain, '2026-09-04', 'diarias', {
    description: 'Uber *Trip 111',
    amount: 20,
    categoryId: 'category-outros',
    paymentMethodId: 'payment-credito',
    date: '2026-09-10',
  });
  domain = addManualExpense(domain, '2026-10-04', 'diarias', {
    description: 'UBER *TRIP 222',
    amount: 32,
    categoryId: 'category-transporte',
    paymentMethodId: 'payment-credito',
    date: '2026-10-12',
  });
  // Histórico com categoria que será desativada.
  domain = addManualExpense(domain, '2026-10-04', 'casa', {
    description: 'Loja Inativa Cat',
    amount: 100,
    categoryId: 'category-lazer',
    paymentMethodId: 'payment-credito',
    date: '2026-10-15',
  });
  domain = deactivateExpenseCatalogRecord(domain, 'categories', 'category-lazer');

  // Histórico com grupo que será desativado.
  domain = addManualExpense(domain, '2026-10-04', 'carro', {
    description: 'Posto Grupo Inativo',
    amount: 150,
    categoryId: 'category-transporte',
    paymentMethodId: 'payment-credito',
    date: '2026-10-16',
  });
  domain = saveBudgetGroup(domain, {
    id: 'carro',
    name: 'Carro',
    icon: 'car',
    color: 'blue',
    active: false,
  });

  // Ocorrências já existentes no ciclo destino (2026-11-04) para testar deduplicação:
  // 1) Avulsa com mesmo valor + mesma data (descrição diferente)
  domain = addManualExpense(domain, '2026-11-04', 'diarias', {
    description: 'Almoço Executivo',
    amount: 45.5,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-credito',
    date: '2026-11-10',
  });
  // 2) Parcela já materializada no ciclo destino (mesmo valor + mesma descrição normalizada, data diferente)
  domain = importExpensesBatch(domain, '2026-11-04', [{
    mode: 'parcelado',
    description: 'Mercado Livre',
    amount: 149.9,
    group: 'parcelados',
    categoryId: 'category-outros',
    paymentMethodId: 'payment-credito',
    date: '2026-11-04',
    firstInstallment: 3,
    totalInstallments: 10,
  }]);

  const parsed = parseBankCsvStatement([
    'Data,Lançamento,Categoria,Tipo,Valor',
    '10/11/2026,RESTAURANTE CENTRO,Alimentação,Compra à vista,"R$\u00A045,50"',
    '12/11/2026,MERCADO LIVRE,Compras,Parcela 3/10,"R$\u00A0149,90"',
    '14/11/2026,UBER *TRIP 888,Transporte,Compra à vista,"R$\u00A032,00"',
    '15/11/2026,LOJA INATIVA CAT,Outros,Compra à vista,"R$\u00A0100,00"',
    '16/11/2026,POSTO GRUPO INATIVO,Transporte,Compra à vista,"R$\u00A0150,00"',
    '17/11/2026,NOVO ESTABELECIMENTO,Outros,Compra à vista,"R$\u00A075,00"',
  ].join('\n'));

  const candidates = buildImportCandidates(parsed.rows, domain, '2026-11-04');
  assert.equal(candidates.length, 6);

  // 1) Mesmo valor + mesma data no ciclo destino → possível duplicata
  assert.equal(candidates[0].possibleDuplicate, true);
  assert.match(candidates[0].duplicateHint ?? '', /Almoço Executivo/);

  // 2) Parcela já materializada (mesmo valor + descrição normalizada) → possível duplicata + sugestão ativa
  assert.equal(candidates[1].possibleDuplicate, true);
  assert.match(candidates[1].duplicateHint ?? '', /parcela 3\/10/i);
  assert.equal(candidates[1].suggestedGroup, 'parcelados');
  assert.equal(candidates[1].suggestedCategoryId, 'category-outros');

  // 3) Uber no ciclo anterior (10/10) com mesmo valor 32 NÃO é duplicata em 2026-11-04, mas sugere o histórico mais recente
  assert.equal(candidates[2].possibleDuplicate, false);
  assert.equal(candidates[2].suggestedGroup, 'diarias');
  assert.equal(candidates[2].suggestedCategoryId, 'category-transporte');

  // 4) Categoria inativa → não sugere
  assert.equal(candidates[3].suggestedGroup, undefined);
  assert.equal(candidates[3].suggestedCategoryId, undefined);

  // 5) Grupo inativo → não sugere
  assert.equal(candidates[4].suggestedGroup, undefined);
  assert.equal(candidates[4].suggestedCategoryId, undefined);

  // 6) Sem histórico → vazio
  assert.equal(candidates[5].suggestedGroup, undefined);
  assert.equal(candidates[5].suggestedCategoryId, undefined);
  assert.equal(candidates[5].possibleDuplicate, false);
});

test('addManualExpense (origin), addCommitment (firstInstallment) e importExpensesBatch atômico + projeção futura', () => {
  const base = createExpenseDomainState();

  // addManualExpense preserva padrão 'manual' e aceita 'importacao' / 'notificacao'
  const withManual = addManualExpense(base, '2026-11-04', 'diarias', {
    description: 'Café',
    amount: 10,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-11-05',
  });
  assert.equal(withManual.cycles['2026-11-04'][0].origin, 'manual');

  const withNotif = addManualExpense(base, '2026-11-04', 'diarias', {
    description: 'Padaria',
    amount: 12,
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-11-05',
    origin: 'notificacao',
  });
  assert.equal(withNotif.cycles['2026-11-04'][0].origin, 'notificacao');

  // addCommitment aceita firstInstallment válido e rejeita fora da faixa 1..totalInstallments
  const withCustomFirst = addCommitment(base, 'parcelado', {
    description: 'Notebook',
    amount: 300,
    group: 'parcelados',
    categoryId: 'category-outros',
    paymentMethodId: 'payment-credito',
    startCycleId: '2026-11-16',
    dayOfMonth: 16,
    firstInstallment: 3,
    totalInstallments: 10,
  });
  const def = Object.values(withCustomFirst.installmentDefinitions)[0];
  assert.equal(def.firstInstallment, 3);
  assert.equal(def.totalInstallments, 10);
  assert.throws(() => addCommitment(base, 'parcelado', {
    description: 'Inválido',
    amount: 100,
    group: 'parcelados',
    categoryId: 'category-outros',
    paymentMethodId: 'payment-credito',
    startCycleId: '2026-11-16',
    dayOfMonth: 16,
    firstInstallment: 11,
    totalInstallments: 10,
  }));

  // importExpensesBatch: lote misto (avulso + parcelado 3/10) em ciclo customizado dia 16
  const targetCycleId = '2026-11-16';
  const imported = importExpensesBatch(base, targetCycleId, [
    {
      mode: 'avulso',
      description: 'UBER *TRIP',
      amount: 28.5,
      group: 'diarias',
      categoryId: 'category-transporte',
      paymentMethodId: 'payment-credito',
      date: '2026-11-18',
    },
    {
      mode: 'parcelado',
      description: 'MERCADO LIVRE',
      amount: 149.9,
      group: 'parcelados',
      categoryId: 'category-outros',
      paymentMethodId: 'payment-credito',
      date: '2026-11-12',
      firstInstallment: 3,
      totalInstallments: 10,
    },
  ]);

  const cycleItems = imported.cycles[targetCycleId];
  assert.equal(cycleItems.length, 2);
  const avulso = cycleItems.find(item => item.nature === 'avulso');
  const parcelado = cycleItems.find(item => item.nature === 'parcelado');
  assert.equal(avulso?.origin, 'importacao');
  assert.equal(parcelado?.origin, 'importacao');
  assert.equal(parcelado?.date, '2026-11-12');
  assert.deepEqual(parcelado?.installment, { number: 3, total: 10 });

  // Idempotência: materializar/gerar novamente o mesmo ciclo não duplica a parcela 3/10
  const afterGenerate = generateCycleCommitments(imported, targetCycleId, targetCycleId);
  assert.equal(afterGenerate.cycles[targetCycleId].length, 2);
  const afterMaterialize = materializePendingCommitments(imported, targetCycleId, targetCycleId);
  assert.equal(afterMaterialize.cycles[targetCycleId].length, 2);

  // Ciclo seguinte projeta parcela 4/10 (sem persistir)
  const nextCycleId = adjacentCycle(targetCycleId, 1).id;
  assert.equal(nextCycleId, '2026-12-16');
  const nextPlanned = plannedCommitments(imported, nextCycleId);
  assert.equal(nextPlanned.length, 1);
  assert.deepEqual(nextPlanned[0].installment, { number: 4, total: 10 });
  assert.equal(imported.cycles[nextCycleId], undefined);

  // Integridade de backup v3 preservada com dados importados
  const cycle = createFinancialCycle(targetCycleId, 16);
  const storage = memoryStorage({
    [CYCLE_STORAGE_KEY]: JSON.stringify({ version: 1, selectedCycleId: targetCycleId, cycles: { [targetCycleId]: cycle }, startDay: 16 }),
    [PLANNING_STORAGE_KEY]: JSON.stringify({ version: 1, plans: { [targetCycleId]: createEmptyPlanning(targetCycleId) } }),
    [EXPENSE_DOMAIN_STORAGE_KEY]: JSON.stringify(imported),
  });
  const backup = buildBackup(storage, {});
  const restored = memoryStorage();
  applyBackup(restored, backup);
  assert.deepEqual(JSON.parse(restored.getItem(EXPENSE_DOMAIN_STORAGE_KEY)!), imported);

  // Atomicidade: se 1 item falhar (ex.: parcelado no grupo diarias que só aceita avulso), nenhum item é gravado
  assert.throws(() => importExpensesBatch(base, targetCycleId, [
    {
      mode: 'avulso',
      description: 'Item válido que não deve ser gravado',
      amount: 50,
      group: 'diarias',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-credito',
      date: '2026-11-18',
    },
    {
      mode: 'parcelado',
      description: 'Inválido para diarias',
      amount: 100,
      group: 'diarias',
      categoryId: 'category-outros',
      paymentMethodId: 'payment-credito',
      date: '2026-11-18',
      firstInstallment: 1,
      totalInstallments: 3,
    },
  ]));
  assert.deepEqual(base.cycles, {});
  assert.deepEqual(base.installmentDefinitions, {});
});

test('importExpensesBatch suporta lote misto avulso + recorrente + parcelado com atomicidade, idempotência e projeção', () => {
  const base = createExpenseDomainState();
  const targetCycleId = '2026-11-04';

  const imported = importExpensesBatch(base, targetCycleId, [
    {
      mode: 'avulso',
      description: 'PADARIA BOM DIA',
      amount: 25.9,
      group: 'diarias',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-pix',
      date: '2026-11-05',
    },
    {
      mode: 'recorrente',
      description: 'NETFLIX',
      amount: 55.9,
      group: 'fixos',
      categoryId: 'category-assinaturas',
      paymentMethodId: 'payment-credito',
      date: '2026-11-10',
      dayOfMonth: 10,
    },
    {
      mode: 'parcelado',
      description: 'MERCADO LIVRE',
      amount: 149.9,
      group: 'parcelados',
      categoryId: 'category-outros',
      paymentMethodId: 'payment-credito',
      date: '2026-11-12',
      firstInstallment: 3,
      totalInstallments: 10,
    },
  ]);

  const items = imported.cycles[targetCycleId];
  assert.equal(items.length, 3);
  const recurringDefs = Object.values(imported.recurringDefinitions);
  assert.equal(recurringDefs.length, 1);
  assert.equal(recurringDefs[0].group, 'fixos');
  assert.equal(recurringDefs[0].dayOfMonth, 10);
  assert.equal(recurringDefs[0].startDate, targetCycleId);
  assert.equal(recurringDefs[0].active, true);
  assert.equal(recurringDefs[0].status, 'ativa');

  const recOccurrence = items.find(item => item.nature === 'recorrente');
  const avulsoOccurrence = items.find(item => item.nature === 'avulso');
  const instOccurrence = items.find(item => item.nature === 'parcelado');
  assert.equal(recOccurrence?.id, `commitment:${recurringDefs[0].id}:${targetCycleId}`);
  assert.equal(recOccurrence?.definitionId, recurringDefs[0].id);
  assert.equal(recOccurrence?.origin, 'importacao');
  assert.equal(recOccurrence?.paid, true);
  assert.equal(recOccurrence?.date, '2026-11-10');
  assert.equal(avulsoOccurrence?.paid, undefined);
  assert.equal(instOccurrence?.paid, undefined);

  // Recorrente importada com origin !== 'importacao' (ex.: 'notificacao') nasce sem paid
  const fromNotif = importExpensesBatch(base, targetCycleId, [{
    mode: 'recorrente',
    description: 'SPOTIFY',
    amount: 21.9,
    group: 'fixos',
    categoryId: 'category-assinaturas',
    paymentMethodId: 'payment-credito',
    date: '2026-11-10',
    dayOfMonth: 10,
    origin: 'notificacao',
  }]);
  assert.equal(fromNotif.cycles[targetCycleId][0].paid, undefined);

  // Idempotência no ciclo destino (preserva paid: true)
  assert.equal(generateCycleCommitments(imported, targetCycleId, targetCycleId).cycles[targetCycleId].length, 3);
  assert.equal(materializePendingCommitments(imported, targetCycleId, targetCycleId).cycles[targetCycleId].find(i => i.nature === 'recorrente')?.paid, true);

  // Ciclo seguinte projeta recorrência (sem paid) + parcela 4/10 sem persistir
  const nextCycleId = adjacentCycle(targetCycleId, 1).id;
  const nextPlanned = plannedCommitments(imported, nextCycleId);
  assert.equal(nextPlanned.length, 2);
  const nextRec = nextPlanned.find(item => item.nature === 'recorrente');
  const nextInst = nextPlanned.find(item => item.nature === 'parcelado');
  assert.equal(nextRec?.description, 'NETFLIX');
  assert.equal(nextRec?.date, '2026-12-10');
  assert.equal(nextRec?.paid, undefined);
  assert.deepEqual(nextInst?.installment, { number: 4, total: 10 });
  assert.equal(imported.cycles[nextCycleId], undefined);

  // Backup v3 com recorrência importada continua válido e restaurável
  const cycle = createFinancialCycle(targetCycleId);
  const storage = memoryStorage({
    [CYCLE_STORAGE_KEY]: JSON.stringify({ version: 1, selectedCycleId: targetCycleId, cycles: { [targetCycleId]: cycle }, startDay: 4 }),
    [PLANNING_STORAGE_KEY]: JSON.stringify({ version: 1, plans: { [targetCycleId]: createEmptyPlanning(targetCycleId) } }),
    [EXPENSE_DOMAIN_STORAGE_KEY]: JSON.stringify(imported),
  });
  const backup = buildBackup(storage, {});
  const restored = memoryStorage();
  applyBackup(restored, backup);
  assert.deepEqual(JSON.parse(restored.getItem(EXPENSE_DOMAIN_STORAGE_KEY)!), imported);

  // Rejeição atômica: grupo incompatível (diarias) e dayOfMonth inválido (0, 32, 1.5)
  const validAvulso = {
    mode: 'avulso' as const,
    description: 'Não deve ser gravado',
    amount: 30,
    group: 'diarias',
    categoryId: 'category-alimentacao',
    paymentMethodId: 'payment-pix',
    date: '2026-11-05',
  };
  assert.throws(() => importExpensesBatch(base, targetCycleId, [
    validAvulso,
    {
      mode: 'recorrente',
      description: 'Incompatível com diarias',
      amount: 40,
      group: 'diarias',
      categoryId: 'category-assinaturas',
      paymentMethodId: 'payment-credito',
      date: '2026-11-10',
      dayOfMonth: 10,
    },
  ]));
  for (const invalidDay of [0, 32, 1.5]) {
    assert.throws(() => importExpensesBatch(base, targetCycleId, [
      validAvulso,
      {
        mode: 'recorrente',
        description: 'Dia inválido',
        amount: 40,
        group: 'fixos',
        categoryId: 'category-assinaturas',
        paymentMethodId: 'payment-credito',
        date: '2026-11-10',
        dayOfMonth: invalidDay,
      },
    ]));
  }
  assert.deepEqual(base.cycles, {});
  assert.deepEqual(base.recurringDefinitions, {});
  assert.deepEqual(base.installmentDefinitions, {});
});

test('buildImportCandidates preenche suggestedNature (avulso, recorrente e parcelado) pelo histórico ativo', () => {
  let domain = createExpenseDomainState();
  domain = importExpensesBatch(domain, '2026-10-04', [
    {
      mode: 'recorrente',
      description: 'NETFLIX',
      amount: 55.9,
      group: 'fixos',
      categoryId: 'category-assinaturas',
      paymentMethodId: 'payment-credito',
      date: '2026-10-10',
      dayOfMonth: 10,
    },
    {
      mode: 'avulso',
      description: 'PADARIA CENTRAL',
      amount: 18,
      group: 'diarias',
      categoryId: 'category-alimentacao',
      paymentMethodId: 'payment-pix',
      date: '2026-10-11',
    },
    {
      mode: 'parcelado',
      description: 'MAGALU',
      amount: 120,
      group: 'parcelados',
      categoryId: 'category-outros',
      paymentMethodId: 'payment-credito',
      date: '2026-10-12',
      firstInstallment: 1,
      totalInstallments: 6,
    },
  ]);

  // Histórico cuja categoria será desativada: não deve sugerir grupo, categoria nem natureza
  domain = importExpensesBatch(domain, '2026-10-04', [{
    mode: 'recorrente',
    description: 'CLUBE INATIVO',
    amount: 99,
    group: 'fixos',
    categoryId: 'category-lazer',
    paymentMethodId: 'payment-credito',
    date: '2026-10-15',
    dayOfMonth: 15,
  }]);
  domain = deactivateExpenseCatalogRecord(domain, 'categories', 'category-lazer');

  const parsed = parseBankCsvStatement([
    'Data,Lançamento,Categoria,Tipo,Valor',
    '10/11/2026,NETFLIX,Assinaturas,Compra à vista,"R$\u00A055,90"',
    '11/11/2026,PADARIA CENTRAL,Alimentação,Compra à vista,"R$\u00A020,00"',
    '12/11/2026,MAGALU,Compras,Parcela 2/6,"R$\u00A0120,00"',
    '15/11/2026,CLUBE INATIVO,Lazer,Compra à vista,"R$\u00A099,00"',
    '16/11/2026,NOVO SERVICO,Outros,Compra à vista,"R$\u00A045,00"',
  ].join('\n'));

  const candidates = buildImportCandidates(parsed.rows, domain, '2026-11-04');
  assert.equal(candidates.length, 5);

  assert.equal(candidates[0].suggestedGroup, 'fixos');
  assert.equal(candidates[0].suggestedCategoryId, 'category-assinaturas');
  assert.equal(candidates[0].suggestedNature, 'recorrente');

  assert.equal(candidates[1].suggestedGroup, 'diarias');
  assert.equal(candidates[1].suggestedCategoryId, 'category-alimentacao');
  assert.equal(candidates[1].suggestedNature, 'avulso');

  assert.equal(candidates[2].suggestedGroup, 'parcelados');
  assert.equal(candidates[2].suggestedCategoryId, 'category-outros');
  assert.equal(candidates[2].suggestedNature, 'parcelado');

  assert.equal(candidates[3].suggestedGroup, undefined);
  assert.equal(candidates[3].suggestedCategoryId, undefined);
  assert.equal(candidates[3].suggestedNature, undefined);

  assert.equal(candidates[4].suggestedNature, undefined);
});
