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

### `TASK-BE-004` — Suporte a `mode: 'recorrente'` em `importExpensesBatch` e `suggestedNature` pelo histórico (`DEC-013`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-006`, `DEC-012`, `DEC-013` + regras de recorrências e `allowedNatures` em `AGENTS.md`
- **Objetivo:** habilitar o cadastro de despesas recorrentes (ex.: *Gastos fixos*) no lote atômico de importação CSV e sugerir a natureza a partir do histórico ativo do usuário.
- **Escopo e contrato:**
  - **Em `src/lib/expenseDomain.ts`:**
    - Estender `ImportExpenseBatchItem` para aceitar também:
      - `{ mode: 'recorrente'; description: string; amount: number; group: string; categoryId: string; paymentMethodId: string; date: string; dayOfMonth: number; note?: string; origin?: ExpenseOrigin }`.
    - Em `importExpensesBatch(state, targetCycleId, items)`:
      - Validar que o grupo existe, está ativo e aceita `'recorrente'` (`isExpenseNatureCompatible(item.group, 'recorrente', groupsMap)`), e que `dayOfMonth` é inteiro entre `1` e `31`.
      - Criar `RecurringDefinition` em `newRecurring[recordId]` (`startDate: targetCycleId`, `dayOfMonth`, `active: true`, `status: 'ativa'`) e materializar imediatamente a ocorrência no `targetCycleId` com `id: commitment:${recordId}:${targetCycleId}`, `nature: 'recorrente'`, `origin` (`'importacao'`), mantendo atomicidade total do lote e idempotência com `generateCycleCommitments` / `materializePendingCommitments`.
  - **Em `src/lib/csvStatementImport.ts`:**
    - Em `ImportCandidateItem` e `buildImportCandidates`: incluir `suggestedNature?: ExpenseNature` derivada da mesma ocorrência mais recente do histórico que gerou `suggestedGroup`/`suggestedCategoryId` (somente se o grupo sugerido aceitar essa natureza).
  - **Testes unitários em `src/lib/csvStatementImport.test.ts`:**
    - Lote misto com `avulso`, `recorrente` (ex.: grupo `fixos`) e `parcelado` validando atomicidade, `origin: 'importacao'`, idempotência no ciclo destino e geração/projeção correta no ciclo seguinte.
    - Rejeição atômica se `mode: 'recorrente'` for enviado para grupo incompatível (ex.: `diarias`) ou com `dayOfMonth` inválido (`0`/`32`), sem gravar nenhum item do lote.
    - `buildImportCandidates` preenchendo `suggestedNature: 'recorrente'` + `suggestedGroup: 'fixos'` a partir do histórico ativo.
  - **Fora de escopo:** alterações em componentes React / UI (ficam na `TASK-FE-009`), novas dependências ou novas chaves no `localStorage`.
- **Critérios de aceitação:**
  - `importExpensesBatch` suporta `avulso`, `recorrente` e `parcelado` de forma 100% atômica e retrocompatível com backups v3.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/csv-import-recurring-support` (PR aberto sobre `main`)
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (135/135), `npm run build` (ok, `854.73 kB`). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-009` — Seleção bidirecional de todos os grupos ativos e `Avulsa | Recorrente | Parcelada` na revisão CSV (`DEC-013`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída` *(aguardando aprovação do usuário para commit/PR)*
- **Dependências:** `TASK-BE-004`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-006`, `DEC-012`, `DEC-013` + regras de campos numéricos inteiros (`type="text" inputMode="numeric"`) em `AGENTS.md`
- **Objetivo:** permitir classificar qualquer item da importação CSV como **Avulsa**, **Recorrente** (*Gastos fixos*, etc.) ou **Parcelada** (*Parcelados*, etc.) — mesmo quando o CSV não traz `X/Y` — exibindo todos os grupos ativos com sincronização bidirecional entre Grupo e Natureza.
- **Escopo:**
  - **Em `src/components/CycleCsvImportDialog.tsx`:**
    - **Todos os grupos ativos visíveis no seletor de Grupo** (incluindo *Gastos fixos* e *Parcelados*). Ao selecionar um grupo que não aceita a natureza atual da linha, ajustar automaticamente para a primeira natureza permitida por esse grupo (ex.: escolher *Gastos fixos* muda para `recorrente`; escolher *Parcelados* muda para `parcelado`).
    - **Seletor `Avulsa | Recorrente | Parcelada` disponível em toda linha** (filtrado apenas pelas naturezas aceitas por pelo menos um grupo ativo, igual a `DEC-006`). Ao trocar a natureza para uma incompatível com o grupo atual, ajustar automaticamente para o primeiro grupo ativo compatível.
    - **Pré-seleção inteligente do histórico:** respeitar `candidate.suggestedNature` (da `TASK-BE-004`) junto com `suggestedGroup`/`suggestedCategoryId` quando disponível.
    - **Campos condicionais por natureza** (usando `type="text" inputMode="numeric"` com estado de texto para apagar/digitar livremente conforme `AGENTS.md`, e validação clara antes de importar):
      - `recorrente`: campo editável **Dia do mês** (`1..31`, pré-preenchido com o dia da data civil do lançamento).
      - `parcelado`: campos editáveis **Parcela atual** (`>= 1`) e **Total de parcelas** (`>= Parcela atual`), pré-preenchidos com `detectedInstallment` quando detectado, ou valores iniciais editáveis (ex.: `1` e `2`) quando ativado manualmente.
    - **Atalho *"Aplicar às X iguais"*:** propagar também natureza (e grupo compatível) de forma consistente quando aplicado no lote, preservando dados válidos de parcela/dia de cada linha.
    - **Envio ao domínio:** enviar `mode: 'avulso' | 'recorrente' | 'parcelado'` para `importExpensesBatch` e refletir no `toast.success` o resumo do lote (avulsas, recorrências e parcelamentos).
  - **Fora de escopo:** alterações em `src/lib/*`, `useCloudAuth.ts` ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Usuário consegue jogar qualquer linha do CSV para *Gastos fixos* (como recorrente) ou para *Parcelados* (com parcela atual/total editáveis mesmo sem `X/Y` no CSV) sem travamento de teclado numérico.
  - Validado no navegador em `1440×900`, `390×844` e `320×568` (claro e escuro), `>= 44px` no mobile, zero overflow horizontal.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/csv-import-natures-and-groups` *(PR pendente de aprovação do usuário)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (135/135), `npm run build` OK (`858.10 kB`) e verificação visual/funcional no navegador (`1440×900`, `390×844` e `320×568`, claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~854 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-009` — `DEC-013`)*
- **Dependências:** `TASK-FE-009`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009`, `DEC-011`, `DEC-012`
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
