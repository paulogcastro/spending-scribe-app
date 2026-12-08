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

### `TASK-BE-005` — Domínio: edição de grupo, destino de rendas extras e conferência de fechamento (`DEC-014`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma (`TASK-BE-004` e `TASK-FE-009` já mergeadas em `main`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-014` + regras de ciclos, `allowedNatures`, rendas extras e retrocompatibilidade de backups v1/v2/v3 em `AGENTS.md`
- **Objetivo:** implementar na camada pura de domínio (`src/types/finance.ts`, `src/lib/expenseDomain.ts`, `src/lib/cyclePlanning.ts`, `src/lib/cycleOverview.ts`) os 3 novos contratos de dados/cálculo da `DEC-014` com 100% de retrocompatibilidade e cobertura de testes unitários.
- **Escopo e contrato:**
  - **1. Alterar grupo em `src/lib/expenseDomain.ts`:**
    - `updateManualExpense`: aceitar `group?: ManualExpenseGroup` no input; quando informado e diferente de `item.group`, validar que o grupo existe, está ativo e aceita `'avulso'` (`isExpenseNatureCompatible(nextGroup, 'avulso', groupsMap)`).
    - `updateCommitmentFromCycle`: aceitar `group?: string` em `CommitmentOccurrenceUpdate`; quando informado e diferente de `current.group`, validar que o grupo existe, está ativo e aceita `kind`, gravar o novo `group` na revisão a partir de `fromCycleId` (ou na definição base se não houver histórico/ocorrência anterior, preservando ciclos `< fromCycleId` no grupo antigo!) e atualizar `occurrence.group` nas ocorrências materializadas `>= fromCycleId` (mantendo o invariante `definitionAtCycle(original, key).group === occurrence.group`).
    - Em `saveBudgetGroup`: ao bloquear a remoção de uma natureza em `allowedNatures`, checar também revisões (usando `allDefinitionRecords(state)`), não apenas `def.group` raiz.
  - **2. Destino individual por renda extra (`src/types/finance.ts`, `src/lib/cyclePlanning.ts`, `src/lib/cycleOverview.ts`):**
    - Em `ExtraIncome`: adicionar `destination?: 'balance' | 'investment'` (padrão `'balance'` quando omitido).
    - Em `cyclePlanning.ts`:
      - `addExtraIncome` e `updateExtraIncome` aceitam `destination?: 'balance' | 'investment'`.
      - `parsePlan` valida `destination` opcional (`'balance' | 'investment'`) preservando planos/backups antigos sem o campo.
      - Exportar `extraIncomeToBalanceTotal(plan)` (soma de rendas extras com `(item.destination ?? 'balance') === 'balance'`).
      - Atualizar `investmentIncrement(plan)` para somar rendas extras com `item.destination === 'investment'`.
      - Atualizar `totalInvestmentGoal(plan)` para `roundMoney(plan.investmentBaseGoal + investmentIncrement(plan))`.
      - Manter `mainExpenseGoal(plan) = roundMoney(plan.plannedSalary - plan.investmentBaseGoal)` inalterado.
      - Incluir `extraIncomeToBalanceTotal` no retorno de `computePlanning(plan)`.
  - **3. Conferência de fechamento de ciclo (`src/types/finance.ts`, `src/lib/cyclePlanning.ts`, `src/lib/cycleOverview.ts`):**
    - Em `CyclePlanning`: adicionar `actualClosingBalance?: number` (`>= 0`, **nunca copiado** em `copyConfigFrom`, validado em `parsePlan` e preservado opcionalmente).
    - Exportar `setActualClosingBalance(plan, value: number | undefined): CyclePlanning` (quando `undefined`, remove o campo do plano; quando número, valida `>= 0` e arredonda).
    - Em `computeCycleOverview`: retornar também:
      - `expectedClosingBalance: roundMoney(income - expenses - planning.investedAmount)`
      - `actualClosingBalance: plan.actualClosingBalance`
      - `closingBalanceDiff: plan.actualClosingBalance !== undefined ? roundMoney(plan.actualClosingBalance - expectedClosingBalance) : null`.
  - **4. Testes unitários:**
    - `expenseDomain.test.ts` / `manualExpenses.test.ts`: trocar grupo em avulsa (válido, inativo e incompatível rejeitados).
    - `commitments.test.ts`: trocar grupo de recorrência/parcelamento em `updateCommitmentFromCycle` preservando ciclos passados no grupo antigo, atualizando `>= fromCycleId` e respeitando `allowedNatures` inclusive em revisões.
    - `cyclePlanning.test.ts` / `cycleOverview.test.ts`: rendas extras com `destination: 'balance'` vs `'investment'` (verificando `investmentIncrement`, `totalInvestmentGoal`, `mainExpenseGoal` intacto, `balanceAfterReserve` neutro para extra de investimento); `setActualClosingBalance`, `copyConfigFrom` não copiando `actualClosingBalance`, e `expectedClosingBalance`/`closingBalanceDiff` positivo, negativo, zero e `null`.
    - `backup.test.ts`: confirmar retrocompatibilidade com backups v2/v3 sem `destination` e sem `actualClosingBalance`, e preservação dos novos campos no round-trip v3.
  - **Fora de escopo:** alterações em componentes React / UI (ficam na `TASK-FE-010`), novas dependências ou alterações em `useCloudAuth.ts`.
- **Critérios de aceitação:**
  - Todos os testes existentes + novos testes passando (`npm test`).
  - 100% retrocompatível com backups v1/v2/v3 e `localStorage` existente.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/domain-group-edit-extra-dest-closing` (PR aberto sobre `main`)
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (141/141), `npm run build` (ok, `859.29 kB`). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-010` — UI: edição de grupo, destino de rendas extras, meta em `% ↔ R$` e conferência opcional de fechamento (`DEC-014`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída` *(aguardando aprovação do usuário para commit/PR)*
- **Dependências:** `TASK-BE-005`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-006`, `DEC-010`, `DEC-011`, `DEC-014` + regras de UX/tokens semânticos em `AGENTS.md`
- **Objetivo:** expor na interface de forma limpa, responsiva (`320px+`, claro/escuro) e não intrusiva as 4 funcionalidades da `DEC-014` consumindo o contrato entregue em `TASK-BE-005`.
- **Escopo:**
  - **1. Alterar grupo na edição de despesas:**
    - `src/components/CycleExpenseDialog.tsx`: habilitar o `<Select>` de **Grupo** ao editar despesa avulsa (`!editor.id` deixa de travar o campo), exibindo grupos ativos que aceitem `'avulso'` (mais o grupo atual caso esteja inativo) e enviando `group` em `updateManualExpense`.
    - `src/components/CycleExpenses.tsx`: no modal de edição de recorrência/parcelamento, exibir seletor de **Grupo** (grupos ativos compatíveis com a natureza do compromisso) habilitado **somente no escopo *"Este ciclo e os próximos"*** (mesmo padrão seguro de *Total de parcelas*, com nota discreta explicando quando estiver em *"Apenas este ciclo"*).
  - **2. Destino das rendas extras (`src/components/CyclePlanningSection.tsx`):**
    - No modal *Nova / Editar renda extra*, adicionar escolha clara de destino: **`Saldo disponível do ciclo`** *(padrão)* vs **`Meta de investimentos`**.
    - Na lista de rendas extras, exibir badge discreta **`→ Investimento`** quando `destination === 'investment'`.
    - No card *Meta de investimento*, quando `investmentIncrement > 0`, exibir claramente o detalhamento (`Meta-base + Rendas extras para investimento = Meta total`), mantendo a explicação no resumo coerente com o destino escolhido.
  - **3. Meta de investimento em `% ↔ R$` (`src/components/CyclePlanningSection.tsx`):**
    - No card *Meta de investimento*, exibir campo **`% do salário`** sincronizado bidirecionalmente com **`Meta de investimento (R$)`** (desabilitando `%` com dica quando `salaryDraft <= 0`, usando `onBlur` suave para dízimas sem mudar a persistência em `investmentBaseGoal` em `R$`).
  - **4. Conferência de fechamento de ciclo — oculta por padrão (`src/components/SettingsSection.tsx`, `src/components/CyclePlanningSection.tsx`, `src/pages/Index.tsx`):**
    - Em **Configurações**, adicionar toggle discreto (ex.: seção *Recursos avançados* → `Switch`: *"Conferência de fechamento de ciclo"*) persistido em `localStorage` sob `dindin-feature-closing-check-v1` (**desligado por padrão**; não aparece nada extra para quem não ativar).
    - Quando ativado, exibir no rodapé da aba **Planejamento** um card recolhível/discreto **Conferência de fechamento** mostrando:
      - `Saldo esperado no app` (`Renda total − Despesas − Investido registrado`),
      - campo `CurrencyInput` para **Valor real na conta** com botões explícitos **Salvar** / **Limpar** (chamando `setActualClosingBalance`),
      - diagnóstico objetivo da diferença (`Faltam R$ X — verifique lançamentos não registrados`, `Sobram R$ X` ou `Valores batendo!`), com nota breve lembrando que compras no cartão entram no ciclo antes do pagamento da fatura.
  - **Fora de escopo:** alterações na lógica pura de `src/lib/*`, `useCloudAuth.ts` ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Todas as 4 entregas validadas no navegador em `1440×900`, `390×844` e `320×568` (claro e escuro), confirmando que com o toggle de conferência desligado a interface de *Planejamento* permanece visualmente limpa e inalterada.
  - `DEC-004`, `DEC-010`, `DEC-011` e `DEC-014` preservados integralmente.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/group-edit-invest-extras-and-closing-check` *(PR pendente de aprovação do usuário)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (141/141), `npm run build` OK (`870.51 kB`) e verificação visual/funcional no navegador (`1440×900`, `390×844` e `320×568`, claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~858 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-010` — `DEC-014`)*
- **Dependências:** `TASK-FE-010`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009`, `DEC-011`, `DEC-012`, `DEC-014`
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
