# DinDin Flow — Fila Oficial de Tarefas

> **Coordenação:** mantida pela conversa **DinDinFlow — Arquitetura** (`DEC-007`).
> Este arquivo coordena objetivo, escopo, dependências e critérios de aceitação. Ele **não** substitui as skills especializadas nem prescreve a abordagem técnica interna de cada implementação.

## Regras de Operação

1. A conversa **Arquitetura** define objetivo, escopo, dependências, branch base esperada e critérios de aceitação de cada tarefa.
2. Toda tarefa identifica explicitamente seu responsável: **Frontend**, **Backend**, **Arquitetura** ou **Testes**.
3. Tarefas de **Frontend** devem ser executadas utilizando a skill **Impeccable**.
4. Tarefas de **Backend** devem ser executadas utilizando a skill **Ponytail**.
5. Antes de implementar, o agente executor deve consultar `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` e ativar sua skill especializada.
6. As skills continuam responsáveis por orientar a abordagem técnica e a qualidade da implementação.
7. **Permissão de escrita:** somente a **Arquitetura** cria ou altera objetivo, escopo, dependências e critérios de aceitação. O executor atualiza **apenas** `Status`, `Branch/PR` e a linha resumida `Validação` da própria tarefa, registrando o detalhamento completo em `docs/CHANGELOG-AGENTES.md`.
8. Nenhuma tarefa é considerada **Concluída** sem executar as verificações previstas (`npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build`).
9. Tarefas que envolvam **Frontend** e **Backend** simultaneamente são decompostas em subtarefas com contratos e dependências explícitos.
10. A aprovação para iniciar qualquer implementação é sempre do usuário. Como todas as conversas compartilham o mesmo diretório local, não executar duas conversas alterando branches/arquivos simultaneamente.

### Status válidos
`Aguardando aprovação` · `Pronta` · `Bloqueada` · `Em andamento` · `Concluída`

---

## Fila Ativa

### `TASK-FE-002` — Code-splitting do bundle inicial (~874 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta`
- **Dependências:** nenhuma (`TASK-FE-012` e PR #40 já mergeados em `main`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009`, `DEC-011`, `DEC-012`, `DEC-014`, `DEC-015`, `DEC-016`
- **Objetivo:** reduzir o tamanho do chunk JS inicial carregado no celular separando abas secundárias (*Planejamento*, *Configurações*) e modais pesados (relatórios, compromissos, importação CSV, onboarding, tour) sob demanda (`React.lazy` / `manualChunks`), preservando fallback suave e funcionamento offline do Service Worker (`public/sw.js`).
- **Critérios de aceitação:**
  - Chunk principal de entrada significativamente abaixo de 500 kB no `npm run build`.
  - Transições entre abas e abertura de modais sem quebra nem flicker brusco (preservando avisos pós-reload `dindin-post-reload-notice-v1` e guarda de rascunhos não salvos em `Index.tsx`).
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** *(a preencher pelo executor de TASK-FE-002)*
- **Validação:** *(a preencher pelo executor de TASK-FE-002 + detalhar em `docs/CHANGELOG-AGENTES.md`)*

---

### `TASK-ARQ-001` — Especificação de contrato: Automação Android (MacroDroid + Caixa de Entrada)
- **Responsável:** Arquitetura
- **Status:** `Bloqueada` *(aguardando conclusão de `TASK-FE-002` ou liberação antecipada pelo usuário)*
- **Dependências:** `TASK-FE-002`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009` + regras de LGPD e não duplicação de fatura em `AGENTS.md`
- **Objetivo:** definir em `docs/DECISIONS.md` o schema `pending_expenses` (com RLS), o contrato de autenticação/payload da Edge Function para o MacroDroid e o fluxo de aprovação/descarte na UI, decompondo em subtarefas explícitas de Backend e Frontend.
- **Critérios de aceitação:**
  - Decisões registradas em `docs/DECISIONS.md` e aprovadas pelo usuário.
  - Subtarefas de Backend e Frontend criadas com contratos explícitos.
- **Branch/PR:** *(somente documentação — TASK-ARQ-001)*
- **Validação:** *(a preencher pela Arquitetura em TASK-ARQ-001)*

---

## Histórico de Tarefas Concluídas

- **Polimento visual ad-hoc da aba *Despesas* — PR #40 (`polish/despesas-main-page`, mergeado em `main`, commit `bd821db`):** ajuste responsivo em `768px`/`320px` na barra de navegação e grade de indicadores (`Index.tsx`, `CycleOverview.tsx`), espaçamento inferior `pb-36` acima do FAB mobile, alinhamento de altura dos cabeçalhos de cards de grupo (`lg:min-h-[6.5rem]`) e reorganização limpa do controle *Paga/Não paga* ao lado das ações em `CycleExpenses.tsx`.
- **`TASK-FE-012` — PR #39 (`feat/report-nature-paid-recurring-and-installments-ui`, mergeado em `main`):** filtro por natureza no *Relatório do ciclo*, controle acessível *Paga/Não paga* em recorrentes, badge semântica `Última parcela` (`X/X`, `X > 1`) e botão discreto de ícone (`FastForward`) para *Antecipar* (`DEC-016`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `143/143` testes, `build` ok (`873.64 kB`), inspeção visual 1440/390/320px.
- **`TASK-BE-007` — PR #38 (`feat/report-nature-filter-and-recurring-paid`, mergeado em `main`):** filtro `nature` em `computeCycleReport`, `paid?: boolean` exclusivo para recorrentes em `expenseOccurrenceSchema` + `setRecurringOccurrencePaid` + `paid: true` automático na importação CSV de recorrentes + testes (`143/143`, `DEC-016`).
- **`TASK-FE-011` — PR #37 (`feat/extra-income-balance-goal-copy`, mergeado em `main`):** alinhamento de copy e estados em `CyclePlanningSection.tsx` e `CycleOverview.tsx` à `DEC-015` (extras `'balance'` compondo limite principal e distribuição; banner de salário oculto quando há renda extra para saldo). Validação: `tsc` 0 erros, `eslint .` 0 erros, `141/141` testes, `build` ok (`871.10 kB`), inspeção visual 1440/390/320px.
- **`TASK-BE-006` — PR #36 (`feat/main-expense-goal-balance-extras`, mergeado em `main`):** atualização de `mainExpenseGoal(plan)` em `src/lib/cyclePlanning.ts` somando `extraIncomeToBalanceTotal(plan)` + testes em `cyclePlanning.test.ts` e `cycleOverview.test.ts` (`141/141`, `DEC-015`).
- **`TASK-FE-010` — PR #35 (`feat/group-edit-invest-extras-and-closing-check`, mergeado em `main`):** UI de troca de grupo em avulsas/compromissos, destino individual de rendas extras, meta de investimento em `% ↔ R$` e conferência opcional de fechamento sob toggle `dindin-feature-closing-check-v1` (`DEC-014`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `141/141` testes, `build` ok (`870.51 kB`), inspeção visual 1440/390/320px.
- **`TASK-BE-005` — PR #34 (`feat/domain-group-edit-extra-dest-closing`, mergeado em `main`):** domínio de edição de grupo em `updateManualExpense`/`updateCommitmentFromCycle`, destino individual por renda extra e conferência opcional de fechamento (`actualClosingBalance`/`expectedClosingBalance`/`closingBalanceDiff`) + 6 testes (`141/141`).
- **`TASK-FE-009` — PR #33 (`feat/csv-import-natures-and-groups`, mergeado em `main`):** seleção bidirecional de todos os grupos ativos e `Avulsa | Recorrente | Parcelada` com campos editáveis de dia do mês e parcela atual/total na revisão CSV (`DEC-013`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `135/135` testes, `build` ok (`858.10 kB`), inspeção visual 1440/390/320px.
- **`TASK-BE-004` — PR #32 (`feat/csv-import-recurring-support`, mergeado em `main`):** suporte a `mode: 'recorrente'` em `importExpensesBatch` e `suggestedNature` pelo histórico em `buildImportCandidates` + 2 testes (`135/135`).
- **`TASK-FE-008` — PR #31 (`feat/csv-statement-import-ui`, mergeado em `main`):** tela/modal de importação CSV e revisão/de-para (`CycleCsvImportDialog.tsx`, botão `Importar CSV` em `CycleExpenses.tsx`, alvo `44×44px` no botão fechar de `dialog.tsx`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `133/133` testes, `build` ok (`853.87 kB`), teste visual/funcional 1440/390/320px com CSV do Inter.
- **`TASK-BE-003` — PR #30 (`feat/csv-statement-import-engine`, mergeado em `main`):** motor puro `src/lib/csvStatementImport.ts` (UTF-8/Windows-1252, Fatura e Extrato do Banco Inter + padrão BR, ignorados transparentes, parcelas `X/Y`, de-para pelo histórico ativo, detecção de duplicatas) + `importExpensesBatch` atômico em `src/lib/expenseDomain.ts` + 7 testes em `csvStatementImport.test.ts` (`133/133`).
- **`TASK-FE-007` — PR #29 (`feat/configuracoes-ux`, mergeado em `main`):** polimento completo da aba *Configurações* (`F1`–`F18`, `DEC-011`: confirmação + `dindin-post-reload-notice-v1` em `src/lib/postReloadNotice.ts` sem `setState` pré-reload, card `Gastos diários` calmo `DEC-004`, modais de grupo/catálogo, confirmação de exclusões, previews de ícone/cor, layout `320px`, copy simples de backup, acessibilidade e ocultação de `· Outros`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok (`820.71 kB`), inspeção visual 1440/390/320px.
- **`TASK-FE-005` (diagnóstico em `main`, 2026-12-07):** crítica dual-agent da aba *Configurações* (`24/40`, 18 achados: `1 P0`, `6 P1`, `8 P2`, `3 P3`, nenhum código alterado), salva em `.impeccable/critique/2026-12-07T14-43-26Z__src-components-settingssection-tsx.md` e triada em `DEC-011` → `TASK-FE-007`.
- **`TASK-FE-006` — PR #28 (`feat/planejamento-ux`, mergeado em `main`):** polimento completo da aba *Planejamento* (`F1`–`F13`, `DEC-010`) + ajuste pós-teste do usuário (`997b232`: alinhamento de campos de investimento na web e troca de `-100% abaixo da meta` por **Aguardando registro** quando `investedDraft <= 0`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok (`813.37 kB`), inspeção visual 1440/390/320px.
- **`TASK-FE-004` (diagnóstico em `main`, 2026-12-07):** crítica dual-agent da aba *Planejamento* (`26/40`, 13 achados: `5 P1`, `5 P2`, `3 P3`, nenhum código alterado), salva em `.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md` e triada em `DEC-010` → `TASK-FE-006`.

- **`TASK-BE-002` — PR #27 (`chore/tailwind-esm-import`, mergeado em `main`):** substituído `require("tailwindcss-animate")` por import ESM em `tailwind.config.ts`, zerando erros em `npx eslint .`.
- **`TASK-FE-003` — PR #26 (`feat/despesas-ux-p2`, mergeado em `main`):** pacote completo de UX P2 da tela *Despesas* (`F10`–`F19`, `F26`–`F29`, `BudgetProgressBar`, `CycleMonthSelect` respeitando `startDay`, ajuda contextual sem novas dependências, `DEC-008`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok, inspeção visual 1440/390/320px.

- **`TASK-FE-001` — PR #25 (`feat/despesas-ux-p1`, mergeado em `main`):** pacote restante de UX P1 da tela *Despesas* (`F1`, `F3`, `F6`, `F7`, `F8`, `F9` + Desfazer 5s, `F24`, `F25`, `Salvar e lançar outra` e atalho `N`, respeitando `DEC-004`/`DEC-005`/`DEC-006`). Validação: `tsc` 0 erros, `eslint` 0 erros, `126/126` testes na `main`, `build` ok, inspeção visual 1440/390/320px.
- **`TASK-BE-001` — PR #24 (`feat/diarias-default-color-migration`, mergeado em `main`):** cor padrão `'emerald'` para `diarias` e migração one-shot `migrateDiariasDefaultColorOnce` (`dindin-migrated-diarias-color-v1`) + 3 testes unitários (`126/126`).
- **PR #23 (`fix/offline-sync-and-type-hardening`, mergeado em `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7`.
- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
