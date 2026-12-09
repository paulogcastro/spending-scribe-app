# DinDin Flow — Changelog de Agentes e Coordenação

> **Regra de uso:** toda conversa (Arquitetura, Frontend, Backend) deve acrescentar uma entrada no topo da seção **Registro de Entregas** ao concluir uma tarefa.
> Para solicitar alteração de regra de negócio, contrato ou persistência, abra um item em **Pedidos de Decisão Pendentes** para a conversa **DinDinFlow — Arquitetura** avaliar.

## Modelo de Entrada

```markdown
### YYYY-MM-DD — [Conversa: Arquitetura | Frontend | Backend] — Título curto
- **O que foi alterado:** resumo objetivo.
- **Arquivos envolvidos:** lista de caminhos relativos.
- **Validações executadas:** comandos rodados e resultado.
- **Pendências / Observações:** itens em aberto ou impactos para outras conversas.
```

---

## Pedidos de Decisão Pendentes

*(Nenhum pedido em aberto no momento.)*

---

## Registro de Entregas

### 2026-12-09 — [Conversa: Frontend] — `TASK-FE-014`: divisão percentual de renda extra e média semanal em *Planejamento* (`DEC-018`)
- **O que foi alterado:**
  - No modal *Nova / Editar renda extra* de `src/components/CyclePlanningSection.tsx`, substituído o seletor binário de destino por 3 modos rápidos (**100% Orçamento de gastos**, **100% Investimentos** e **Dividir (%)**), com dois campos sincronizados (`% para gastos` ↔ `% para investimento`, somando 100%) e preview em tempo real em `R$` calculado via `extraIncomeSplit`.
  - Atualizados edição (abrindo no modo correspondente ao item salvo), exclusão com **Desfazer** (preservando `investmentPercent` no snapshot) e lista de rendas extras com badge compacta para itens divididos (ex.: `70% gastos · 30% invest.`), mantendo sem badge para 100% gastos e `→ Investimento` para 100% investimento.
  - No rodapé de *Resumo do fluxo da renda*, adicionado o valor semanal previsto (`roundMoney(dailyAvg * Math.min(7, totalDays))` `/ semana`) junto à média diária (`/ dia`) no card *Média prevista em Gastos diários*.
- **Arquivos envolvidos:**
  - `src/components/CyclePlanningSection.tsx`
  - `docs/TASKS.md`
  - `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit`: 0 erros.
  - `npx eslint .`: 0 erros (apenas os 3 avisos pré-existentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test`: 146/146 testes passando.
  - `npm run build`: build Vite concluído sem erros.
  - Validação visual e funcional no navegador em `1440×900`, `390×844` e `320×568` (modos claro e escuro) criando, editando e desfazendo exclusão de renda extra dividida (`70%` / `30%`) e conferindo `/ dia` e `/ semana`, sem erros de console nem overflow horizontal.
- **Pendências / Observações:**
  - Aguardando aprovação do usuário para commitar e abrir Pull Request na branch `feat/extra-income-split-and-weekly-avg-ui`.

### 2026-12-09 — [Conversa: Backend] — `TASK-BE-009`: divisão percentual individual de rendas extras (`DEC-018`)
- **O que foi alterado:**
  - Adicionado `investmentPercent?: number` (`0..100`) em `ExtraIncome` (`src/types/finance.ts`).
  - Exportadas `ExtraIncomeSplit` e `extraIncomeSplit(item)` em `src/lib/cyclePlanning.ts` calculando `investmentPercent` (ou `100`/`0` via `destination` legado), `investmentAmount = roundMoney((amount * investmentPercent) / 100)`, `balanceAmount = roundMoney(amount - investmentAmount)` (residual exato em centavos) e `balancePercent = roundMoney(100 - investmentPercent)`.
  - Atualizadas `extraIncomeToBalanceTotal(plan)` e `investmentIncrement(plan)` para usar `extraIncomeSplit(item)`, propagando automaticamente para `mainExpenseGoal`, `computeSubgoals`, `totalInvestmentGoal`, `computePlanning` e `computeCycleOverview`.
  - Atualizados `addExtraIncome`, `updateExtraIncome` e `parsePlan` para validar `investmentPercent` (`0..100`), normalizar extremos (`0%` → `destination: 'balance'` sem `investmentPercent`; `100%` → `destination: 'investment'` sem `investmentPercent`; `0 < pct < 100` → grava `investmentPercent` e omite `destination`) e preservar 100% de retrocompatibilidade com backups v1/v2/v3 antigos.
  - Adicionados testes unitários em `src/lib/cyclePlanning.test.ts`, `src/lib/cycleOverview.test.ts` e `src/lib/backup.test.ts` (dízimas `33.33%` fechando no centavo, normalização `0%`/`100%`, validação de limites, edição entre 100% e dividido, propagação no overview/pace e round-trip v3).
- **Arquivos envolvidos:**
  - `src/types/finance.ts`
  - `src/lib/cyclePlanning.ts`
  - `src/lib/cyclePlanning.test.ts`
  - `src/lib/cycleOverview.test.ts`
  - `src/lib/backup.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**146/146 testes**).
  - `npm run build` → passou (`dist/assets/index-KLh-eETl.js` `876.78 kB`).
- **Pendências / Observações:**
  - Zero alterações em componentes React/UI e zero novas dependências.
  - PR aberto a partir da branch `feat/extra-income-percent-split-domain` sobre `main`; após merge em `main`, `TASK-FE-014` fica desbloqueada.

### 2026-12-09 — [Conversa: Arquitetura] — Sincronização pós-PRs #41/#42, registro de `DEC-018` e publicação de `TASK-BE-009` + `TASK-FE-014`
- **O que foi alterado:**
  - Validada na `main` (`dc0e772`) a integração completa de `PR #41` (`TASK-BE-008`) e `PR #42` (`TASK-FE-013`), movendo ambas para o histórico de concluídas em `docs/TASKS.md` e `roadmap.md` e atualizando `docs/ARCHITECTURE.md` (`144` testes, bundle `~876 kB`).
  - Registrada `DEC-018` em `docs/DECISIONS.md` e publicadas `TASK-BE-009` (Backend · `ponytail`, `Pronta`) e `TASK-FE-014` (Frontend · `impeccable`, aguardando `TASK-BE-009`) em `docs/TASKS.md`, cobrindo divisão percentual individual por renda extra (`investmentPercent?: number` + `extraIncomeSplit`) e média semanal prevista (`/ semana`) em *Planejamento*.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**144/144 testes**).
  - `npm run build` → passou (`876.08 kB`).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-009`** (Back-End) → merge em `main` → 2º **`TASK-FE-014`** (Front-End) → depois `TASK-FE-002` (code-splitting).

### 2026-12-08 — [Conversa: Frontend] — `TASK-FE-013`: toggle opcional e transparência de absorção de estouros em `Gastos diários` (`DEC-017`)
- **O que foi alterado:**
  - **Preferência local e wiring (`src/pages/Index.tsx`, `src/components/SettingsSection.tsx`):**
    - Adicionado switch acessível *"Ajustar Gastos diários com estouros"* em **Configurações → Recursos avançados**, persistido em `localStorage` sob `dindin-feature-diarias-overrun-v1` (desligado por padrão), com toast ao ligar/desligar e repasse de `{ absorbOverrunInDiarias }` para `computeCycleOverview`.
  - **Transparência em *Ritmo · Gastos diários* (`src/components/CycleOverview.tsx`):**
    - Quando `summary.diariasOverrunDiscount > 0`, exibe linha discreta com tokens semânticos (`− R$ X por estouros em outros grupos`), mantendo o visual idêntico quando desligado ou sem estouros.
  - **Transparência no card *Gastos diários* (`src/components/CycleExpenses.tsx`, `src/components/BudgetProgressBar.tsx`):**
    - Quando `diariasOverrun.discount > 0`, usa `effectiveGoal` como meta exibida e `remaining` (`pace.remaining`) como restante/excedido, exibe nota curta (`Planejado R$ X · −R$ Y de estouros em outros grupos`) e suporta `forceExceeded` em `BudgetProgressBar` para mostrar barra cheia excedida (`100%`, `bg-destructive`, badge `Excedido`) mesmo quando `effectiveGoal === 0`.
- **Arquivos envolvidos:** `src/pages/Index.tsx`, `src/components/SettingsSection.tsx`, `src/components/CycleOverview.tsx`, `src/components/CycleExpenses.tsx`, `src/components/BudgetProgressBar.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (144/144).
  - `npm run build` → passou (`dist/assets/index-DxjC25Go.js`, `876.08 kB`).
  - Verificação visual e funcional no navegador (`http://localhost:4186/`) em `1440×900`, `390×844` e `320×568` (claro e escuro): cenário A (toggle desligado por padrão sem alteração visual), cenário B (toggle ligado + persistência após reload + estouro parcial `R$ 300,00` reduzindo diários de `R$ 1.000,00` para `R$ 700,00` e restante `R$ 600,00` idêntico nos dois cards), cenário C (estouro `R$ 1.200,00 > 100%` com `effectiveGoal = R$ 0,00`, `pace = R$ 0,00/dia`, restante `-R$ 300,00`, barra cheia `Excedido` em `bg-destructive`), `0` erros de console e `0` overflow horizontal.
- **Pendências / Observações:** Alterações prontas na branch `feat/diarias-overrun-absorption-ui` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-08 — [Conversa: Backend] — `TASK-BE-008`: cálculo dinâmico de absorção de estouros em `Gastos diários` (`DEC-017`)
- **O que foi alterado:**
  - Exportada a interface `CycleOverviewOptions` (`{ absorbOverrunInDiarias?: boolean }`) e adicionado o parâmetro opcional `options?: CycleOverviewOptions` em `computeCycleOverview` (`src/lib/cycleOverview.ts`, 100% retrocompatível, padrão `false`).
  - Calculados e expostos `otherGroupsOverrun` (soma conservadora de `max(0, spent - goal)` para todo `id !== 'diarias'`, incluindo grupos com meta `0%`, sem compensar sobras de outros grupos), `diariasOverrunDiscount` (`otherGroupsOverrun` quando ativo e `subgoals.diarias.amount > 0`, senão `0`) e `effectiveDiariasGoal` (`max(0, subgoals.diarias.amount - diariasOverrunDiscount)`).
  - Atualizado `pace` para usar `getCyclePace(plan.cycleId, subgoals.diarias.amount, roundMoney(groupTotals.diarias + diariasOverrunDiscount), today)`, preservando `pace.hasGoal === true` e `pace.remaining` negativo exato mesmo quando o estouro excede 100% da meta de diários, sem alterar `subgoals`, `income`, `expenses`, `expenseRemaining`, `balanceAfterReserve` nem `expectedClosingBalance`.
  - Adicionado teste abrangente em `src/lib/cycleOverview.test.ts` cobrindo opção omitida/`false`, estouro parcial + grupo `0%`, sobras em outros grupos não inflando diários, estouro >100% da meta de diários e meta de diários zerada (`hasGoal === false`).
- **Arquivos envolvidos:**
  - `src/lib/cycleOverview.ts`
  - `src/lib/cycleOverview.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**144/144 testes**).
  - `npm run build` → passou (`dist/assets/index-4ydwWP2g.js` `874.06 kB`).
- **Pendências / Observações:**
  - Zero alterações em componentes React/UI, schemas/backups ou dependências.
  - PR aberto a partir da branch `feat/diarias-overrun-absorption-domain` sobre `main`; após merge em `main`, `TASK-FE-013` fica desbloqueada.

### 2026-12-08 — [Conversa: Arquitetura] — Registro de `DEC-017` e publicação de `TASK-BE-008` + `TASK-FE-013`
- **O que foi alterado:**
  - Registrada `DEC-017` em `docs/DECISIONS.md` (absorção opcional e conservadora de estouros de outros grupos no limite/ritmo de `Gastos diários`, sob toggle local `dindin-feature-diarias-overrun-v1` desligado por padrão em *Configurações → Recursos avançados*, sem alterar `%` salvos no Planejamento).
  - Publicadas `TASK-BE-008` (Backend · `ponytail`, `Pronta`) e `TASK-FE-013` (Frontend · `impeccable`, aguardando `TASK-BE-008`) em `docs/TASKS.md`, priorizadas antes de `TASK-FE-002`.
  - Atualizados `docs/ARCHITECTURE.md` (chave `dindin-feature-diarias-overrun-v1`) e `roadmap.md`.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:** documentação pura sobre `main` já validada (`tsc` 0 erros, `eslint .` 0 erros, `143/143` testes, `build` `873.81 kB`).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-008`** (Back-End) → merge em `main` → 2º **`TASK-FE-013`** (Front-End) → depois `TASK-FE-002` (code-splitting).

### 2026-12-08 — [Conversa: Arquitetura] — Sincronização pós-PRs #38, #39 e #40 (`DEC-016` + polimento *Despesas*)
- **O que foi alterado:**
  - Validada na `main` (`d2949cb`) a integração completa de `PR #38` (`TASK-BE-007`), `PR #39` (`TASK-FE-012`) e `PR #40` (`polish/despesas-main-page`, executado via `impeccable polish` em `Index.tsx`, `CycleOverview.tsx` e `CycleExpenses.tsx`).
  - Movidas `TASK-BE-007` e `TASK-FE-012` e registrado o PR #40 no histórico de concluídas em `docs/TASKS.md` e `roadmap.md`, liberando `TASK-FE-002` (`Pronta`).
  - Atualizados `AGENTS.md` (menção à regra `paid?: boolean` da `DEC-016`), `docs/ARCHITECTURE.md` (commit `d2949cb`, `143` testes, bundle `~874 kB`, filtro por natureza em `computeCycleReport`) e `docs/DECISIONS.md`.
- **Arquivos envolvidos:** `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**143/143 testes**).
  - `npm run build` → passou (`dist/assets/index-B2tqmOqu.js`, `873.81 kB`, gzip `245.61 kB`).
- **Pendências / Observações:**
  - `TASK-FE-002` (code-splitting) está `Pronta`; em discussão com o usuário (`/grill-me`) uma possível regra para ajustar o orçamento/ritmo de `Gastos diários` quando outros grupos estouram suas metas.

### 2026-12-08 — [Conversa: Frontend] — `TASK-FE-012`: filtro por natureza no relatório, checklist pago em recorrentes, badge de última parcela e polimento do botão *Antecipar* (`DEC-016`)
- **O que foi alterado:**
  - **Filtro por natureza em `src/components/CycleCategoryReportDialog.tsx`:** adicionado seletor de tipo/natureza (*Todos os tipos*, *Avulso*, *Recorrente*, *Parcelado*) combinável com Grupo e Forma de pagamento (`aria-label` adequado, `h-11 sm:h-9`), enviando `nature` para `computeCycleReport`, filtrando também `drilldownItems` e resetando via *Limpar filtros* (`hasFilters`).
  - **Checklist pago/não pago em recorrentes (`src/components/CycleExpenses.tsx`):** em ocorrências realizadas (`!isProjected && item.nature === 'recorrente'`), adicionado botão acessível (`aria-pressed={Boolean(item.paid)}`, `min-h-11 sm:min-h-8`, respeitando `domain.readOnly`) para alternar **Paga** ↔ **Não paga** via `setRecurringOccurrencePaid`, usando apenas tokens semânticos (`success`/`secondary`/`border`). Oculto em previstas, avulsas e parceladas.
  - **Destaque de última parcela e botão *Antecipar* discreto (`src/components/CycleExpenses.tsx`):**
    - Em parcelamentos com `item.installment.total > 1 && item.installment.number === item.installment.total`, exibida badge semântica **`Última parcela`** (`bg-success/15 text-success`), sem marcar quitações `1/1`.
    - Botão largo `outline` *"Antecipar"* substituído por botão de ícone discreto (`FastForward`, `variant="ghost"`, `size="icon"`, `h-11 w-11`) alinhado visualmente com Editar/Excluir e com `title`/`aria-label` descritivos.
- **Arquivos envolvidos:** `src/components/CycleCategoryReportDialog.tsx`, `src/components/CycleExpenses.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (143/143).
  - `npm run build` → passou (`dist/assets/index-B6zv4ioh.js`, `873.64 kB`).
  - Verificação visual e funcional no navegador (`http://localhost:4184/`) em `1440×900`, `390×844` e `320×568` (claro e escuro): filtro por natureza isolado/combinado e drill-down no *Relatório*, persistência de `Paga`/`Não paga` após reload (ausente em previstas/avulsas/parceladas), badge `Última parcela` em `2/2` (ausente em `1/2` e `1/1`), botão `FastForward` `44×44px` abrindo antecipação, `0` erros de console e `0` overflow horizontal.
- **Pendências / Observações:** Alterações prontas na branch `feat/report-nature-paid-recurring-and-installments-ui` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-08 — [Conversa: Backend] — `TASK-BE-007`: filtro por natureza no relatório e status `paid` em recorrentes (`DEC-016`)
- **O que foi alterado:**
  - **Filtro por natureza (`src/lib/cycleOverview.ts`):** adicionado `nature?: ExpenseNature` em `CategoryBreakdownFilter` e aplicado em `matchesFilter` dentro de `computeCycleReport`, filtrando igualmente `currentItems` e `previousItems` (combinável com `groupId` e `paymentMethodId`), sem alterar nenhuma fórmula de `computeCycleOverview`.
  - **Status `paid?: boolean` em recorrentes (`src/lib/expenseDomain.ts`):**
    - Adicionado `paid: z.boolean().optional()` em `expenseOccurrenceSchema` e validação no `superRefine` rejeitando `paid !== undefined` quando `nature !== 'recorrente'`.
    - Exportada `setRecurringOccurrencePaid(state, cycleId, occurrenceId, paid)` validando ocorrência recorrente no ciclo (grava `paid: true` ou remove `paid` quando `false`, passando por `parseExpenseDomainState`).
    - Em `importExpensesBatch`: para `mode === 'recorrente'` com `origin === 'importacao'`, materializa a ocorrência no `targetCycleId` com `paid: true` (ciclos futuros e outras origens seguem sem `paid`).
    - Confirmada a preservação de `paid` em `correctCommitmentOccurrence`, `updateCommitmentOccurrenceInCycle`, `updateCommitmentFromCycle`, geração idempotente e `migrateCycleStartDay`, mantendo 100% de retrocompatibilidade com backups v1/v2/v3.
  - **Testes unitários:** adicionados 2 testes e expandido 1 teste em `src/lib/cycleOverview.test.ts`, `src/lib/commitments.test.ts` e `src/lib/csvStatementImport.test.ts` (143/143 passando).
- **Arquivos envolvidos:**
  - `src/lib/cycleOverview.ts`
  - `src/lib/expenseDomain.ts`
  - `src/lib/cycleOverview.test.ts`
  - `src/lib/commitments.test.ts`
  - `src/lib/csvStatementImport.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**143/143 testes**).
  - `npm run build` → passou (`dist/assets/index-GqpFyBg2.js` `871.33 kB`).
- **Pendências / Observações:**
  - Zero alterações em componentes React/UI e zero novas dependências.
  - PR aberto a partir da branch `feat/report-nature-filter-and-recurring-paid` sobre `main`; após merge em `main`, `TASK-FE-012` fica desbloqueada.

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #36/#37, registro de `DEC-016` e publicação de `TASK-BE-007` + `TASK-FE-012`
- **O que foi alterado:**
  - Validada na `main` (`8e80f13`) a integração dos PRs #36 (`TASK-BE-006`) e #37 (`TASK-FE-011`), movendo ambas para o histórico de concluídas em `docs/TASKS.md` e `roadmap.md`.
  - Registrado nos planos futuros (`roadmap.md`) o campo opcional de **observação (`note`) na tela de conferência da importação CSV** (`CycleCsvImportDialog.tsx`).
  - Registrada `DEC-016` em `docs/DECISIONS.md` e publicadas `TASK-BE-007` (Backend · `ponytail`) e `TASK-FE-012` (Frontend · `impeccable`) em `docs/TASKS.md`, cobrindo: filtro por natureza no relatório, controle visual `paid?: boolean` em recorrentes (checklist sem impacto financeiro; `paid: true` automático na importação CSV), badge **`Última parcela`** em parcelamentos (`X/X`, `X > 1`) e botão discreto de ícone (`FastForward`) para *Antecipar*.
  - Atualizado `docs/ARCHITECTURE.md` para o commit `8e80f13`.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**141/141 testes**).
  - `npm run build` → passou (`dist/assets/index-BV-q6Sem.js`, `871.10 kB`).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-007`** (Back-End) → merge em `main` → 2º **`TASK-FE-012`** (Front-End). `TASK-FE-002` (code-splitting) segue logo após `TASK-FE-012`.

### 2026-12-07 — [Conversa: Frontend] — `TASK-FE-011`: alinhamento de copy e estados de *Planejamento* e *Despesas* à `DEC-015`
- **O que foi alterado:**
  - **Em `src/components/CyclePlanningSection.tsx`:**
    - Atualizados os textos explicativos do modal de **Renda extra** (`Saldo disponível do ciclo` soma ao saldo e ao limite de gastos; `Meta de investimentos` soma só à meta de investimentos), do cabeçalho e estado vazio de **Distribuição do orçamento** (`Salário + extras para o saldo − meta-base de investimento`, badge `Aguardando renda`) e do **Resumo do fluxo da renda** (incluindo linha `(+) Rendas extras para o saldo` quando `extraIncomeToBalanceTotal > 0` e calculando `incomeInvestPct`/`incomeExpensePct` sobre `plannedSalary + extraIncomeToBalanceTotal`).
    - Ajustado o banner `Passo 1: informe seu Salário do ciclo` para ocultar também quando `derived.mainExpenseGoal > 0` via renda extra destinada ao saldo mesmo com `plannedSalary === 0`.
  - **Em `src/components/CycleOverview.tsx`:**
    - Atualizada a ajuda contextual de *Saldo vs. Limite* (`showFormula`) para explicar a regra da `DEC-015`: extras para *Saldo do ciclo* compõem o limite principal de gastos e a distribuição por grupo; extras para *Meta de investimentos* somam apenas à reserva.
- **Arquivos envolvidos:** `src/components/CyclePlanningSection.tsx`, `src/components/CycleOverview.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (141/141).
  - `npm run build` → passou (`dist/assets/index-BV-q6Sem.js`, `871.10 kB`).
  - Verificação visual e funcional no navegador (`http://localhost:4183/`) em `1440×900`, `390×844` e `320×568` (modos claro e escuro) com `Salário = R$ 0,00`, extra `'balance'` (`R$ 1.000,00` liberando limite/distribuição em `R$`) e extra `'investment'` (`R$ 500,00` somando apenas à meta de investimento), zero erros de console e zero overflow horizontal.
- **Pendências / Observações:** Alterações prontas na branch `feat/extra-income-balance-goal-copy` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-006`: incluir `extraIncomeToBalanceTotal` em `mainExpenseGoal` (`DEC-015`)
- **O que foi alterado:**
  - Atualizada `mainExpenseGoal(plan)` em `src/lib/cyclePlanning.ts` para `roundMoney(plan.plannedSalary + extraIncomeToBalanceTotal(plan) - plan.investmentBaseGoal)`, propagando automaticamente para `computeSubgoals`, `computePlanning`, `setDistributionAmount`, `computeCycleOverview` e ritmo (`pace`), mantendo `investmentBaseGoal <= plannedSalary` e rendas extras com `destination: 'investment'` fora do limite de despesas.
  - Atualizados e complementados os testes em `src/lib/cyclePlanning.test.ts` e `src/lib/cycleOverview.test.ts` comprovando: (a) extra `'balance'` aumenta `mainExpenseGoal`, recalcula submetas proporcionais (inclusive residual `diarias`) e atualiza `expenseRemaining`/`pace`; (b) extra `'investment'` não altera `mainExpenseGoal`, submetas nem `pace` (somando apenas em `totalInvestmentGoal`); (c) `expenseRemaining === balanceAfterReserve` fecha no centavo quando `receivedSalary === plannedSalary` mesmo com mistura de extras `'balance'` e `'investment'`.
- **Arquivos envolvidos:**
  - `src/lib/cyclePlanning.ts`
  - `src/lib/cyclePlanning.test.ts`
  - `src/lib/cycleOverview.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**141/141 testes**).
  - `npm run build` → passou (`dist/assets/index-CQk5S33T.js` `870.52 kB`).
- **Pendências / Observações:**
  - Zero alterações em UI, schema ou backups.
  - PR aberto a partir da branch `feat/main-expense-goal-balance-extras` sobre `main`; após merge em `main`, `TASK-FE-011` fica desbloqueada para alinhar os textos contextuais em `CyclePlanningSection.tsx` e `CycleOverview.tsx`.

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #34/#35, registro de `DEC-015` e publicação de `TASK-BE-006` + `TASK-FE-011`
- **O que foi alterado:**
  - Validada na `main` (`d017813`) a integração dos PRs #34 (`TASK-BE-005`) e #35 (`TASK-FE-010`), movendo ambas para o histórico de concluídas em `docs/TASKS.md` e `roadmap.md`.
  - Registrada `DEC-015` (Modelo A): rendas extras destinadas ao *Saldo do ciclo* (`'balance'`) passam a compor `mainExpenseGoal = plannedSalary + extraIncomeToBalanceTotal - investmentBaseGoal` e distribuem proporcionalmente pelos `%` dos grupos, enquanto rendas extras para *Meta de investimentos* (`'investment'`) seguem fora do limite de despesas.
  - Atualizados `AGENTS.md`, `PRODUCT.md`, `docs/ARCHITECTURE.md` (flag `dindin-feature-closing-check-v1`, 141 testes, bundle ~871 kB), `docs/DECISIONS.md`, `docs/TASKS.md` (publicando `TASK-BE-006` e `TASK-FE-011`) e `roadmap.md`.
- **Arquivos envolvidos:** `AGENTS.md`, `PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**141/141 testes**).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-006`** (Back-End, alteração cirúrgica em `cyclePlanning.ts` + testes) → merge em `main` → 2º **`TASK-FE-011`** (Front-End, ajuste de copy/estados em `CyclePlanningSection.tsx` e `CycleOverview.tsx`).

### 2026-12-07 — [Conversa: Frontend] — `TASK-FE-010`: edição de grupo, destino de rendas extras, meta em `% ↔ R$` e conferência opcional de fechamento (`DEC-014`)
- **O que foi alterado:**
  - **Edição de grupo de despesas (`src/components/CycleExpenseDialog.tsx`, `src/components/CycleExpenses.tsx`):**
    - Em `CycleExpenseDialog.tsx`, habilitado o `<Select>` de **Grupo** na edição de despesas avulsas (exibindo grupos ativos compatíveis com `'avulso'` e mantendo o grupo atual caso inativo) e enviado `group` em `updateManualExpense`.
    - Em `CycleExpenses.tsx`, adicionado o seletor de **Grupo** no modal de edição de recorrências e parcelamentos, habilitado exclusivamente no escopo *"Este ciclo e os próximos"* / *"Esta e as próximas parcelas"* (com nota orientativa quando em *"Apenas neste ciclo"*), enviando `group` em `updateCommitmentFromCycle`.
  - **Destino de rendas extras e meta em `% ↔ R$` (`src/components/CyclePlanningSection.tsx`):**
    - No modal *Nova / Editar renda extra*, adicionada seleção entre **`Saldo disponível do ciclo`** *(padrão)* e **`Meta de investimentos`**, com badge discreta **`→ Investimento`** na lista, preservação de `destination` no *Desfazer* e detalhamento (`Meta-base + Rendas extras para investimento = Meta total`) no card *Meta de investimento* e no *Resumo do fluxo da renda*.
    - Adicionado o campo **`% do salário`** sincronizado bidirecionalmente com **`Meta de investimento (R$)`** (mantendo persistência em `investmentBaseGoal`, desabilitado com orientação quando `salaryDraft <= 0` e com botão *Igual à meta* ajustado para a meta total).
  - **Conferência opcional de fechamento (`src/components/SettingsSection.tsx`, `src/pages/Index.tsx`, `src/components/CyclePlanningSection.tsx`):**
    - Em `SettingsSection.tsx`, adicionada seção discreta *Recursos avançados* com switch *"Conferência de fechamento de ciclo"* persistido em `localStorage` (`dindin-feature-closing-check-v1`, **desligado por padrão**).
    - Quando ativado, exibe no rodapé de *Planejamento* o card recolhível **Conferência de fechamento** comparando **Valor real na conta** (`CurrencyInput` com botões **Salvar** / **Limpar** via `setActualClosingBalance`) contra `expectedClosingBalance` (`Renda − Despesas − Investido`), com diagnóstico objetivo (`Faltam`, `Sobram` ou `Valores batendo!`). Quando desligado, nada muda na aba *Planejamento*.
- **Arquivos envolvidos:** `src/components/CycleExpenseDialog.tsx`, `src/components/CycleExpenses.tsx`, `src/components/CyclePlanningSection.tsx`, `src/components/SettingsSection.tsx`, `src/pages/Index.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (141/141).
  - `npm run build` → passou (`npm run build` após ajuste final de `min-h-11` no botão *Igual à meta* no mobile).
  - Verificação visual e funcional no navegador (`http://localhost:4182/`) em `1440×900`, `390×844` e `320×568` (modos claro e escuro): troca de grupo em avulsa e recorrente, `% ↔ R$` bidirecional, renda extra direcionada a investimentos com badge `→ Investimento`, toggle em *Configurações* oculto por padrão e card *Conferência de fechamento* recolhível funcionando com `0` erros de console e `0` overflow horizontal.
- **Pendências / Observações:** Alterações prontas na branch `feat/group-edit-invest-extras-and-closing-check` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-005`: edição de grupo, destino individual de rendas extras e conferência de fechamento (`DEC-014`)
- **O que foi alterado:**
  - **Edição de grupo (`src/lib/expenseDomain.ts`):**
    - `updateManualExpense` aceita `group?: ManualExpenseGroup`, validando grupo ativo e compatível com `'avulso'` quando alterado (e mantendo edição permitida no próprio grupo caso já esteja inativo).
    - `updateCommitmentFromCycle` aceita `group?: string` em `CommitmentOccurrenceUpdate`, validando grupo ativo e compatível com `kind`, gravando o novo grupo a partir de `fromCycleId` (preservando ciclos `< fromCycleId` no grupo antigo via revisão) e atualizando `occurrence.group` em ocorrências materializadas `>= fromCycleId` mantendo `definitionAtCycle(original, key).group === occurrence.group`.
    - `saveBudgetGroup` passou a validar remoção de `allowedNatures` contra todas as definições e revisões (`allDefinitionRecords(state)`).
  - **Destino individual por renda extra (`src/types/finance.ts`, `src/lib/cyclePlanning.ts`, `src/lib/cycleOverview.ts`):**
    - Adicionados `ExtraIncomeDestination = 'balance' | 'investment'` e `destination?: ExtraIncomeDestination` em `ExtraIncome` (padrão `'balance'` quando omitido).
    - `addExtraIncome`, `updateExtraIncome` e `parsePlan` validam e preservam `destination` opcionalmente (100% retrocompatível com backups antigos).
    - Exportada `extraIncomeToBalanceTotal(plan)`, atualizadas `investmentIncrement(plan)` (soma extras com `destination === 'investment'`) e `totalInvestmentGoal(plan)` (`investmentBaseGoal + investmentIncrement`), incluído `extraIncomeToBalanceTotal` em `computePlanning`, e mantido `mainExpenseGoal = plannedSalary - investmentBaseGoal` inalterado (com `balanceAfterReserve` neutro para extras direcionados a investimento).
  - **Conferência de fechamento (`src/types/finance.ts`, `src/lib/cyclePlanning.ts`, `src/lib/cycleOverview.ts`):**
    - Adicionado `actualClosingBalance?: number` em `CyclePlanning` (`>= 0`, validado em `parsePlan`, nunca copiado em `copyConfigFrom`) e exportada `setActualClosingBalance(plan, value | undefined)`.
    - `computeCycleOverview` passou a expor `expectedClosingBalance` (`income - expenses - planning.investedAmount`), `actualClosingBalance` e `closingBalanceDiff` (`actual - expected` ou `null`).
  - **Testes unitários:** 6 novos testes em `manualExpenses.test.ts`, `commitments.test.ts`, `cyclePlanning.test.ts`, `cycleOverview.test.ts` e `backup.test.ts`.
- **Arquivos envolvidos:**
  - `src/types/finance.ts`
  - `src/lib/expenseDomain.ts`
  - `src/lib/cyclePlanning.ts`
  - `src/lib/cycleOverview.ts`
  - `src/lib/manualExpenses.test.ts`, `src/lib/commitments.test.ts`, `src/lib/cyclePlanning.test.ts`, `src/lib/cycleOverview.test.ts`, `src/lib/backup.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**141/141 testes**).
  - `npm run build` → passou (`dist/assets/index-DY8nwJr7.js` `859.29 kB`).
- **Pendências / Observações:**
  - Zero alterações em UI, zero novas dependências, 100% retrocompatível com backups v1/v2/v3 e `localStorage` existente.
  - PR aberto a partir da branch `feat/domain-group-edit-extra-dest-closing` sobre `main`; após merge em `main`, `TASK-FE-010` fica desbloqueada.

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #32/#33, registro de `DEC-014` e publicação de `TASK-BE-005` + `TASK-FE-010`
- **O que foi alterado:**
  - Sincronizada e validada a `main` (`b3acb23`) após os merges de `TASK-BE-004` (PR #32) e `TASK-FE-009` (PR #33), movendo ambas para o histórico de concluídas em `docs/TASKS.md` e `roadmap.md`.
  - Registrada `DEC-014` em `docs/DECISIONS.md` especificando 4 evoluções vindas do teste real: (1) edição de grupo em avulsas e compromissos (escopo futuro preservando histórico), (2) destino individual por renda extra (`balance` vs `investment`), (3) meta de investimento em `% ↔ R$` (persistindo em `R$`) e (4) conferência opcional de fechamento de ciclo (`Renda − Despesas − Investido`, oculta por padrão sob toggle em *Configurações* `dindin-feature-closing-check-v1`).
  - Publicadas `TASK-BE-005` (Backend · `ponytail`) e `TASK-FE-010` (Frontend · `impeccable`) no topo da fila ativa em `docs/TASKS.md` e atualizados `docs/ARCHITECTURE.md` (135 testes, bundle ~858 kB) e `roadmap.md`.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**135/135 testes**).
  - `npm run build` → passou (`dist/assets/index-*.js`, ~858 kB).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-005`** (Back-End) → merge em `main` → 2º **`TASK-FE-010`** (Front-End).

### 2026-12-07 — [Conversa: Frontend] — `TASK-FE-009`: seleção bidirecional de todos os grupos ativos e `Avulsa | Recorrente | Parcelada` na revisão CSV (`DEC-013`)
- **O que foi alterado:**
  - **Em `src/components/CycleCsvImportDialog.tsx`:**
    - **Todos os grupos ativos no seletor de Grupo:** `orderedGroups` completos exibidos em todas as linhas (incluindo *Gastos fixos* e *Parcelados*), sincronizando bidirecionalmente com `Avulsa | Recorrente | Parcelada` (`DEC-006` / `DEC-013`).
    - **Seletor `Avulsa | Recorrente | Parcelada` em toda linha:** filtrado pelas naturezas aceitas por ao menos um grupo ativo, trocando automaticamente para o primeiro grupo compatível quando necessário (e ajustando a natureza quando o grupo escolhido não aceita a atual).
    - **Pré-seleção por `candidate.suggestedNature`:** `buildReviewRows` respeita `suggestedNature` do histórico ativo junto de `suggestedGroup` e `suggestedCategoryId`.
    - **Campos numéricos condicionais (`type="text" inputMode="numeric"`):** estado de texto livre sem travamento de apagamento/digitação — **Dia do mês** (`1..31`, padrão = dia da compra) para `recorrente`, e **Parcela atual** (`>= 1`) / **Total de parcelas** (`>= Parcela atual`) para `parcelado` (pré-preenchidos por `detectedInstallment` ou `1`/`2` quando ativado manualmente), com validação inline e bloqueio no rodapé quando inválidos.
    - **Atalho *"Aplicar às X iguais"* e envio em lote:** propaga grupo e natureza compatível mantendo dia do mês / parcela de cada linha, envia `mode: 'avulso' | 'recorrente' | 'parcelado'` para `importExpensesBatch` e resume recorrências e parcelamentos no `toast.success`.
- **Arquivos envolvidos:** `src/components/CycleCsvImportDialog.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (135/135).
  - `npm run build` → passou (`dist/assets/index-qnH_RFH5.js`, 858.10 kB).
  - Verificação visual e funcional no navegador (`http://localhost:4181/`) em `1440×900`, `390×844` e `320×568` (modos claro e escuro) com `inter_fatura_v2.csv`: envio para *Gastos fixos* (`recorrente` com validação 1..31 e digitação livre), *Parcelados* manual (`AMAZON COMPRA` 2/5) e detectado (`MERCADO LIVRE` 3/10), *"Aplicar à 1 igual"* (`NETFLIX.COM` propagando `Gastos fixos` + `Recorrente` preservando dias 14 e 15), toast combinado, re-upload com `Do histórico` + `suggestedNature`, zero overflow horizontal, zero erros de console e alvos mobile `>= 44px`.
- **Pendências / Observações:** Alterações prontas na branch `feat/csv-import-natures-and-groups` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-004`: suporte a `mode: 'recorrente'` em `importExpensesBatch` e `suggestedNature` pelo histórico (`DEC-013`)
- **O que foi alterado:**
  - Estendido `ImportExpenseBatchItem` e `importExpensesBatch` em `src/lib/expenseDomain.ts` para suportar `mode: 'recorrente'` (`dayOfMonth` inteiro `1..31`), validando grupo ativo e `isExpenseNatureCompatible(group, 'recorrente', groupsMap)`, criando `RecurringDefinition` (`startDate: targetCycleId`, `active: true`, `status: 'ativa'`) e materializando a ocorrência idempotente no `targetCycleId` (`id: commitment:${recordId}:${targetCycleId}`, `nature: 'recorrente'`, `origin: 'importacao'`), mantendo atomicidade total do lote e compatibilidade com backups v3.
  - Adicionado `suggestedNature?: ExpenseNature` em `ImportCandidateItem` e `buildImportCandidates` (`src/lib/csvStatementImport.ts`), preenchido a partir da mesma ocorrência mais recente do histórico que gerou `suggestedGroup`/`suggestedCategoryId`, somente quando o grupo sugerido aceitar essa natureza.
  - Adicionados 2 testes unitários em `src/lib/csvStatementImport.test.ts` cobrindo lote misto `avulso + recorrente + parcelado`, idempotência no ciclo destino, projeção no ciclo seguinte, backup v3, rejeição atômica para grupo incompatível (`diarias`) ou `dayOfMonth` inválido (`0`, `32`, `1.5`), e `suggestedNature` (ativo vs. inativo vs. sem histórico).
- **Arquivos envolvidos:**
  - `src/lib/expenseDomain.ts`
  - `src/lib/csvStatementImport.ts`
  - `src/lib/csvStatementImport.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**135/135 testes**).
  - `npm run build` → passou (`dist/assets/index-CvE2Ghks.js` `854.73 kB`).
- **Pendências / Observações:**
  - Zero dependências adicionadas ao `package.json`, zero chaves novas no `localStorage`, zero alterações em componentes de UI.
  - PR aberto a partir da branch `feat/csv-import-recurring-support` sobre `main`; após merge em `main`, `TASK-FE-009` fica desbloqueada para consumir `mode: 'recorrente'` e `suggestedNature`.

### 2026-12-07 — [Conversa: Arquitetura] — Refinamento pós-teste real do CSV do Inter (`DEC-013`, `TASK-BE-004` e `TASK-FE-009`)
- **O que foi alterado:**
  - Diagnosticada a causa raiz relatada no teste real com o CSV do Inter: ausência de `mode: 'recorrente'` em `importExpensesBatch` (impedindo classificar em *Gastos fixos*) e filtro de grupos em `CycleCsvImportDialog.tsx` ocultando *Parcelados* quando o CSV não trazia `X/Y` detectado.
  - Registrada `DEC-013` em `docs/DECISIONS.md` estendendo a regra bidirecional de `DEC-006` à revisão CSV com todas as 3 naturezas (`Avulsa | Recorrente | Parcelada`) e todos os grupos ativos visíveis.
  - Publicadas `TASK-BE-004` (Backend · `ponytail`) e `TASK-FE-009` (Frontend · `impeccable`) no topo da fila ativa em `docs/TASKS.md` e atualizado `roadmap.md`.
- **Arquivos envolvidos:** `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:** somente documentação (nenhum arquivo de código-fonte alterado; base `main` já validada em `f5145cb`).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-004`** (Back-End) → merge em `main` → 2º **`TASK-FE-009`** (Front-End).

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #30/#31 (`TASK-BE-003` + `TASK-FE-008`) e liberação para teste prático real
- **O que foi alterado:**
  - Auditadas na `main` (`f5145cb`) as entregas de `TASK-BE-003` (PR #30) e `TASK-FE-008` (PR #31): confirmados zero usos de `toISOString`/`new Date(` no módulo de importação, atomicidade completa de `importExpensesBatch` (incluindo IDs `commitment:${recordId}:${targetCycleId}` idempotentes), zero novas dependências e aderência integral a `DEC-012`.
  - Atualizados `docs/ARCHITECTURE.md` (módulo `csvStatementImport.ts`/`CycleCsvImportDialog.tsx`, `133` testes, bundle ~854 kB), `docs/DECISIONS.md`, `docs/TASKS.md` (movendo `TASK-BE-003`/`TASK-FE-008` para concluídas e liberando `TASK-FE-002`) e `roadmap.md`.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (**133/133 testes**).
  - `npm run build` → passou (`dist/assets/index-DNVVQpZn.js`, 853.87 kB; CSS 44.98 kB).
- **Pendências / Observações:**
  - Liberado para teste prático do usuário com arquivos CSV reais de novembro do Banco Inter. Próxima tarefa técnica da fila após validação prática: **`TASK-FE-002`** (*code-splitting* dos ~854 kB).

### 2026-12-07 — [Conversa: Frontend] — `TASK-FE-008`: tela/modal de importação CSV e revisão/de-para (`DEC-012`)
- **O que foi alterado:**
  - **Ponto de entrada em `src/components/CycleExpenses.tsx`:** adicionado o botão **Importar CSV** na barra de ações ao lado de *Relatório* e *Compromissos*, com altura mínima `44px` no mobile (`h-11`), sem truncamento a partir de `320px` e desabilitado quando `domain.readOnly`.
  - **Modal `src/components/CycleCsvImportDialog.tsx`:** estruturado sobre o contrato desacoplado de `ImportCandidateItem` / `ImportExpenseBatchItem` da `TASK-BE-003` (`decodeCsvBytes`, `parseBankCsvStatement`, `buildImportCandidates`, `importExpensesBatch`), sem duplicar lógica de parsing/deduplicação e sem novas dependências:
    - Seleção de `.csv` até 5 MB via `file.arrayBuffer()`, validação de arquivo vazio/inválido e alternador **Fatura de cartão / Extrato bancário** pré-selecionado pela detecção automática do parser.
    - Cabeçalho de lote com **Ciclo de destino** via `CycleMonthSelect` (atualizando a detecção de duplicatas ao trocar o ciclo sem alterar o ciclo pela data da compra), **Forma de pagamento padrão do arquivo** com sobrescrita individual por item, resumo vivo de selecionadas/duplicatas/sem categoria/ignorados e toggle **Mostrar ignorados (W)** com motivos legíveis (`Pagamento de fatura`, `Estorno`, `Entrada / crédito`, `Valor zerado`).
    - Lista de revisão e de-para com checkbox (possíveis duplicatas desmarcadas por padrão com badge **`Possível duplicata`** + dica do lançamento existente), descrição editável, badge **`Do histórico`** quando sugerida pelo histórico ativo, seletores acessíveis (`aria-label`) respeitando `allowedNatures` (`DEC-006`), atalho **"Aplicar à(s) X igual(is)"** por descrição normalizada e controle **`Só este ciclo (Avulsa)`** *(padrão)* vs **`Parcelado (X/Y)`** ajustando automaticamente para grupo compatível.
    - Confirmação atômica via `domain.mutate(state => importExpensesBatch(...))` com bloqueio explícito enquanto houver itens selecionados sem grupo, categoria ou pagamento.
  - **Acessibilidade modal mobile em `src/components/ui/dialog.tsx`:** botão de fechar (`X`) elevado para `44×44px` no mobile (`h-11 w-11 sm:h-9 sm:w-9`) e uso de altura máxima relativa ao viewport fixo no modal CSV para garantir rodapé e cabeçalho visíveis sem overflow horizontal em `320×568`.
- **Arquivos envolvidos:** `src/components/CycleCsvImportDialog.tsx` (novo), `src/components/CycleExpenses.tsx`, `src/components/ui/dialog.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (133/133).
  - `npm run build` → passou (`dist/assets/index-DNVVQpZn.js`, 853.87 kB).
  - Verificação visual e funcional no navegador (`http://localhost:4180/`) com CSV simulado de **Fatura** e **Extrato** do Banco Inter em `1440×900`, `390×844` e `320×568` (modos claro e escuro): duplicatas desmarcadas por padrão, `Mostrar ignorados`, parcelado `3/10` com projeção `4/10`, atalho `Aplicar à 1 igual`, bloqueio sem classificação, gravação atômica, zero erros de console, zero overflow horizontal e alvos de toque mobile `>= 44px`.
- **Pendências / Observações:** Alterações prontas na branch `feat/csv-statement-import-ui` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-003`: motor puro de importação CSV (Banco Inter + padrão BR), de-para, deduplicação e lote atômico (`DEC-012`)
- **O que foi alterado:**
  - Criado `src/lib/csvStatementImport.ts` (zero novas dependências, zero chaves novas em `localStorage`):
    - `decodeCsvBytes(buffer)` com UTF-8 (`fatal: true`), remoção de BOM `\uFEFF` e fallback para `windows-1252`.
    - `parseBankCsvStatement(text, mode?)` com detecção de separador (`;` ou `,`), aspas escapadas RFC 4180, salto automático de metadados iniciais (extrato do Banco Inter), reconhecimento de colunas de Fatura e Extrato Inter + bancos BR, preservação de `Histórico` + `Descrição` no extrato, conversão estrita para data civil local `YYYY-MM-DD`, normalização monetária BR (incluindo `R$` com espaço NBSP `\u00A0` e formato decimal `.`), separação de ignorados (`pagamento_fatura`, `estorno`, `entrada_credito`, `valor_zerado`) e detecção de parcelas `X/Y` na coluna `Tipo` ou na descrição.
    - `normalizeMerchantKey(description)` determinística (sem acentos, minúscula, sem sufixo `X/Y`, datas ou ruído numérico, com fallback para nomes numéricos).
    - `buildImportCandidates(parsedRows, domain, targetCycleId)` desacoplada do CSV (`ImportSourceRow` → `ImportCandidateItem`, pronta para futuro reuso no MacroDroid), sugerindo `suggestedGroup`/`suggestedCategoryId` apenas do último lançamento salvo com ambos ativos e marcando `possibleDuplicate`/`duplicateHint` contra `domain.cycles[targetCycleId]` (valor+data civil ou valor+descrição normalizada, cobrindo parcelas materializadas).
  - Estendido `src/lib/expenseDomain.ts` de forma 100% retrocompatível:
    - `ExpenseOrigin` exportado; `addManualExpense` aceita `origin?: ExpenseOrigin` (padrão `'manual'`).
    - `addCommitment` aceita `firstInstallment?: number` (validado em `1..totalInstallments`) e `origin?: ExpenseOrigin` sem violar schemas `.strict()`.
    - `importExpensesBatch(state, targetCycleId, items)` atômica (suporta `mode: 'avulso'` e `mode: 'parcelado'`, materializando a parcela inicial no `targetCycleId` com `origin: 'importacao'`, respeitando `allowedNatures`, idempotência de `generateCycleCommitments`/`materializePendingCommitments` e projeção da parcela seguinte).
  - Criados 7 testes unitários em `src/lib/csvStatementImport.test.ts` cobrindo Fatura Inter (BOM, NBSP, `Tipo = Parcela 3/10`, Pagamento/estorno/crédito/zero), Extrato Inter em UTF-8/Windows-1252 (metadados no topo, `Data Lançamento;Histórico;Descrição;Valor;Saldo`), variações BR, de-para ativo/inativo/vazio, duplicatas, backup v3 e atomicidade/projeção de `importExpensesBatch`.
- **Arquivos envolvidos:**
  - `src/lib/csvStatementImport.ts` (criado)
  - `src/lib/csvStatementImport.test.ts` (criado)
  - `src/lib/expenseDomain.ts` (alterado)
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (**133/133 testes**).
  - `npm run build` → passou (`dist/assets/index-COhdIK9H.js` `820.98 kB`).
- **Pendências / Observações:**
  - Zero dependências adicionadas ao `package.json`, zero chaves novas no `localStorage`, zero arquivos de UI alterados.
  - PR aberto a partir da branch `feat/csv-statement-import-engine` sobre `main`; após merge em `main`, `TASK-FE-008` fica desbloqueada para consumir `decodeCsvBytes`, `parseBankCsvStatement`, `buildImportCandidates` e `importExpensesBatch`.

### 2026-12-07 — [Conversa: Arquitetura] — Especificação da Importação CSV (Banco Inter) + Revisão/De-Para (`DEC-012`, `TASK-BE-003` e `TASK-FE-008`)
- **O que foi alterado:**
  - Registrada `DEC-012` em `docs/DECISIONS.md` formalizando a importação de Fatura/Extrato CSV (foco Banco Inter + padrão BR, UTF-8/Windows-1252), de-para apenas pelo histórico real do usuário, detecção de duplicatas no ciclo destino, opção Avulsa vs. Parcelado `X/Y`, contrato desacoplado reaproveitável pela futura Caixa de Entrada do MacroDroid e gravação atômica em lote (`importExpensesBatch`).
  - Publicadas `TASK-BE-003` (Backend · skill `ponytail`) e `TASK-FE-008` (Frontend · skill `impeccable`) no topo da fila ativa em `docs/TASKS.md`, à frente de `TASK-FE-002` (*code-splitting*), e atualizado `roadmap.md`.
- **Arquivos envolvidos:** `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:** somente documentação (nenhum arquivo de código-fonte alterado; base `main` já validada em `2ba32e5`).
- **Pendências / Observações:**
  - Execução em sequência: 1º **`TASK-BE-003`** (Back-End) → merge em `main` → 2º **`TASK-FE-008`** (Front-End).

### 2026-12-07 — [Conversa: Arquitetura] — Revisão do PR #29 (`TASK-FE-007`) e liberação de `TASK-FE-002` (*code-splitting*)
- **O que foi alterado:**
  - Revisada na `main` (`2ba32e5`) a entrega de `TASK-FE-007` (PR #29): confirmados `src/lib/postReloadNotice.ts` defensivo, ausência de `setState` antes de `window.location.reload()` em `useFinancialCycles.ts`, `package.json`/domínio/nuvem intocados e 100% de aderência a `DEC-004`/`DEC-011`.
  - Atualizado `docs/ARCHITECTURE.md` com `src/lib/postReloadNotice.ts`, chave `dindin-post-reload-notice-v1` em `sessionStorage` e bundle atual (~821 kB).
  - Movida `TASK-FE-007` para concluídas em `docs/TASKS.md` e `roadmap.md`, deixando **`TASK-FE-002`** (*code-splitting*) desbloqueada no topo da fila ativa.
- **Arquivos envolvidos:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-DxJ-M_2g.js`, 820.71 kB; CSS 43.27 kB).
- **Pendências / Observações:**
  - Próxima execução liberada após aprovação do usuário: **`TASK-FE-002`** (*code-splitting*, Frontend · skill `impeccable`), seguida por **`TASK-ARQ-001`** (especificação da Automação Android).

### 2026-12-07 — [Conversa: Frontend] — Polimento completo de UX da aba *Configurações* (`TASK-FE-007`, `F1`–`F18`)
- **O que foi alterado:**
  - **Fluxo seguro de dia de abertura e feedback pós-reload (`F1`, `F6`, `F13`):** criado `src/lib/postReloadNotice.ts` com a chave efêmera `dindin-post-reload-notice-v1` em `sessionStorage` (`DEC-011`). Em `useFinancialCycles.ts`, `changeStartDay` grava a notificação antes de `window.location.reload()` sem disparar `setState` antes do reload. Em `Index.tsx`, o aviso é consumido na montagem para manter a aba `Configurações` ativa e exibir `toast.success`, além de proteger `settingsDirty` no modal de saída não salva (`F6`).
  - **Hierarquia, confirmações e eliminação de ruído (`F2`, `F3`, `F5`, `F7`, `F8`, `F11`, `F12`, `F14`, `F15`):** em `SettingsSection.tsx`, o card `Gastos diários` passou a usar tokens calmos (`primary`) com badge `Obrigatório · Residual` em linha única; criação e edição de grupos, categorias e formas de pagamento foram movidas para `<Dialog>` com foco controlado e toasts de feedback (`F5`, `F7`); o botão `Excluir grupo` foi movido para dentro do modal de edição (`F8`) com confirmação explícita antes de excluir (`F3`); itens bloqueados exibem microtexto inline (`Em uso no histórico` / `Obrigatória para investimentos`, `F11`), ativos são ordenados antes de inativos (`F14`), e o sufixo `· Outros` foi omitido na UI para `type === 'outros'` (`F15`, sem alterar `paymentMethodSchema`).
  - **Previews, acessibilidade, mobile 320px+ e copy simples (`F4`, `F9`, `F10`, `F16`, `F17`, `F18`):** adicionados previews visuais de ícones e cores nos `<Select>` de grupo (`F9`), `aria-label` nos seletores e checkboxes de natureza (`F17`), elevação de alvos de toque para `44px` no mobile (`h-11`/`min-h-11`), empilhamento vertical (`flex-col sm:flex-row`) nas linhas de Categorias/Pagamentos para evitar esmagamento em `320px` (`F16`), copy simplificada em `BackupControls.tsx` (`F10`), ajuste responsivo sem scroll horizontal em `OnboardingDialog.tsx` (`F17`) e substituição de `text-[11px]` por `text-xs` (`F18`).
- **Arquivos envolvidos:** `src/lib/postReloadNotice.ts` (novo), `src/hooks/useFinancialCycles.ts`, `src/pages/Index.tsx`, `src/components/SettingsSection.tsx`, `src/components/BackupControls.tsx`, `src/components/OnboardingDialog.tsx`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros; apenas os 3 avisos preexistentes em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (126/126).
  - `npm run build` → passou (`dist/assets/index-DxJ-M_2g.js`).
  - Verificação visual no navegador (`http://localhost:4179/`) em `1440×900`, `390×844` e `320×568` (modos claro e escuro) → `PASS` para todos os 18 itens (`F1`–`F18`), zero erros de console e zero overflow horizontal.
- **Pendências / Observações:** Alterações prontas na branch `feat/configuracoes-ux` (ainda não commitadas), aguardando aprovação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Arquitetura] — Revisão do PR #28 (`TASK-FE-006` + `997b232`), triagem de `TASK-FE-005`, `DEC-011` e publicação de `TASK-FE-007` (*Configurações*)
- **O que foi alterado:**
  - Revisada na `main` (`1d78f1e`) a entrega de `TASK-FE-006` (PR #28) incluindo o ajuste pós-teste do usuário (`997b232`: alinhamento de campos de investimento na web e badge **Aguardando registro** quando `investedDraft <= 0`), confirmando aderência total a `DEC-004`/`DEC-010` e zero impacto em domínio/persistência.
  - Triada a crítica da aba *Configurações* (`TASK-FE-005`, score `24/40`, 18 achados `F1`–`F18`, `1 P0`).
  - Registrada `DEC-011` em `docs/DECISIONS.md` definindo o escopo completo `F1`–`F18` em `TASK-FE-007`, chave efêmera `dindin-post-reload-notice-v1` em `sessionStorage` para `F1`/`F13` (sem `setState` antes de `reload()`), e resolução de `F15` em UI pura (ocultar `· Outros` sem alterar `paymentMethodSchema`).
  - Movidas `TASK-FE-006` e `TASK-FE-005` para concluídas e publicada `TASK-FE-007` no topo da fila ativa em `docs/TASKS.md`; sincronizados `docs/ARCHITECTURE.md` e `roadmap.md`.
- **Arquivos envolvidos:** `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-Bs5kpn4E.js`, 813.37 kB; CSS 43.43 kB).
- **Pendências / Observações:**
  - Próxima execução liberada após aprovação do usuário: **`TASK-FE-007`** (Frontend · skill `impeccable`), fechando o polimento das 3 abas principais antes de **`TASK-FE-002`** (*code-splitting*).

### 2026-12-07 — [Conversa: Frontend] — Crítica diagnóstica da aba *Configurações* (`TASK-FE-005` / `DEC-009`)
- **O que foi alterado:**
  - Executada auditoria completa de UX, acessibilidade, responsividade (`1440×900`, `390×844`, `320×568`, claro/escuro) e coerência visual (`DEC-004`) da aba **Configurações** (`src/components/SettingsSection.tsx`, `src/components/BackupControls.tsx` e fluxos de *Ciclo financeiro*, *Grupos*, *Categorias*, *Pagamentos*, *Backups* e *Onboarding*), em modo **somente diagnóstico** (nenhum código-fonte alterado).
  - **Score obtido:** **24/40** (*Acceptable* / *Needs Work*, 60%) com **18 achados** (`1 P0`, `6 P1`, `8 P2`, `3 P3`).
  - **Separação de escopo para triagem da Arquitetura:**
    - **UI pura (15 achados):** `F2` (card `Gastos diários` em `destructive` violando `DEC-004`), `F3` (exclusão imediata sem confirmação), `F4` (alvos `< 44×44px` em Grupos, abas, switches e checkboxes), `F5` (mutações de catálogo sem `toast.success`), `F6` (perda de rascunhos ao trocar de sub-aba/aba), `F16` (nomes de Categorias e Pagamentos comprimidos a `59px` em `320×568`), `F7` (form inline abre no topo fora da visão mobile), `F8` (5 ações na mesma linha de grupo), `F9` (selects de ícone/cor sem preview visual), `F10` (jargão técnico no Backup), `F11` (motivo de bloqueio escondido em `title`), `F12` (quebra de `Obrigatório · Residual`), `F17` (nomes acessíveis de `SelectTrigger`/`Checkbox` no `ariaSnapshot` e overflow horizontal no `OnboardingDialog` em `320px`), `F18` (`text-[11px]` em `SettingsSection.tsx:140,315`) e `F14` (ordenar ativos antes de inativos).
    - **Toca domínio/persistência / orquestração de sessão (3 achados):** `F1` (`P0` — confirmação antes de `applyCycleStartDayChange` + reload em `SettingsSection.tsx`/`useFinancialCycles.ts`, com sinalização efêmera via `sessionStorage` para preservar toast e aba após o reload sem chamar `setState` antes do reload), `F13` (`P3` — toast pós-reload na restauração de `BackupControls.tsx`) e `F15` (`P3` — inclusão opcional de `'cartao_debito'` em `PaymentMethod['type']` no domínio, ou apenas ocultar `· Outros` em UI pura).
- **Arquivos envolvidos:**
  - `.impeccable/critique/2026-12-07T14-43-26Z__src-components-settingssection-tsx.md` (relatório completo salvo)
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
  - *(Nenhum arquivo em `src/` foi modificado.)*
- **Validações executadas:**
  - `impeccable detect --json src/components/SettingsSection.tsx src/components/BackupControls.tsx` (`0` achados) e `http://localhost:4178/` (`4` achados globais/Onboarding; `text-[11px]` em `SettingsSection.tsx:140,315`).
  - Inspeção dual-agent (A + B) no navegador em `1440×900`, `390×844` e `320×568` (claro e escuro), `0` erros de console.
- **Pendências / Observações:**
  - Relatório pronto para triagem da Arquitetura (abertura da tarefa de implementação de UX de *Configurações* antes de `TASK-FE-002`, conforme `DEC-009`).

### 2026-12-07 — [Conversa: Frontend] — Polimento completo de UX da aba *Planejamento* (`TASK-FE-006` / `DEC-010`)
- **O que foi alterado:**
  - **F1 (`DEC-004`):** corrigida a barra segmentada de distribuição (`styles.dotClass` em vez de `styles.barClass`, tirando `Casa` do verde) e o dot de *Gastos diários* (`getGroupColorStyles(residualGroup?.color ?? 'emerald').dotClass` em vez de `bg-destructive`).
  - **F2 (`DEC-010`):** adicionada proteção na exclusão de renda extra via `toast.success` com botão **Desfazer** (5s), usando `mutateRef` + guarda idempotente contra cliques duplos para restaurar exatamente 1 entrada sem duplicação.
  - **F3 (`DEC-010`):** adicionada confirmação via `<Dialog>` em `Index.tsx` ao tentar trocar de aba ou ciclo com rascunhos modificados em *Planejamento* (sem adicionar texto *"Alterações não salvas"* nos cards), e mensagem orientativa explícita (`"Salve o novo salário do ciclo antes de aumentar a meta."`) quando `salaryDraft >= investmentBaseDraft > plannedSalary`.
  - **F4:** desabilitados os inputs em `R$` na distribuição quando `mainExpenseGoal <= 0` (mantendo `%` editável) com dica inline orientativa, eliminando o spam de `toast.error` por tecla.
  - **F5 / F6 / F7:** em `320×568`, rendas extras empilham descrição acima de valor + ações em `< sm`, `whitespace-nowrap` aplicado em valores/badges, inputs `%` e `R$` empilham em `< 360px` com `items-end` e rótulo `"Limite (R$)"` em `360px+` (evitando desalinhamento e corte de dígitos), modal *Nova renda extra* com `max-h-[85dvh] p-4 sm:p-6` sem `autoFocus`, e alvos móveis elevados para `44px` (`h-11` / `h-11 w-11` e área clicável confortável em *Igual à meta*).
  - **F8 / F13:** adicionados `role="progressbar"` na barra de atingimento da meta, `role="alert"` + `aria-invalid` nos erros, `variant="outline"` no botão `Salvar` bloqueado, `<label htmlFor>` nos inputs da tabela, headings `<h2>` nos 3 cards (`<h3>` no resumo), e `text-xs` no badge `Inativo`.
  - **F9 / F10:** adicionado banner orientativo `"Passo 1: informe seu Salário do ciclo"` e badge neutra `"Aguardando salário"` quando `plannedSalary <= 0`, e explicação visível de que o limite usa apenas o salário (rendas extras ficam livres e *Gastos diários* recebe o restante).
  - **F11 / F12 (`DEC-010`):** ajustada sticky bar em `Index.tsx` (`bg-background`) sem `backdrop-blur`, removida `transition-colors` lenta de `CurrencyInput.tsx`, e criado `DistributionAmountInput` mantendo o texto em foco até `onBlur` para estabilizar dízimas em `R$` sem alterar a persistência em `%`.
  - **Ajuste pós-teste do usuário (`997b232`):** igualada a altura dos rótulos (`min-h-8` + `sm:items-end`) alinhando `Meta de investimento` e `Investido no ciclo` na versão web, e substituído o estado `"-100% abaixo da meta"` quando `investedDraft <= 0` pela badge neutra **Aguardando registro** e copy orientativa (*`Informe o valor aplicado no fim do ciclo ou clique em "Igual à meta".`*), sem alterar domínio ou persistência.
- **Arquivos envolvidos:**
  - `src/components/CyclePlanningSection.tsx`
  - `src/components/ui/currency-input.tsx`
  - `src/pages/Index.tsx`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos conhecidos em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-BopMfI1V.js` 813.21 kB).
  - Inspeção visual no navegador (`1440×900`, `390×844` e `320×568`, claro e escuro) → aprovada, incluindo revalidação do *Desfazer* sem duplicação.
- **Pendências / Observações:**
  - PR #28 aberto e atualizado na branch `feat/planejamento-ux` sobre `main` (incluindo o ajuste pós-teste `997b232`, puramente de UI).

### 2026-12-07 — [Conversa: Arquitetura] — Triagem de `TASK-FE-004`, registro de `DEC-010` e publicação de `TASK-FE-006` (*Planejamento*)
- **O que foi alterado:**
  - Triada a crítica da aba *Planejamento* (`TASK-FE-004`, score `26/40`, 13 achados `F1`–`F13`), confirmando zero impacto em domínio puro, persistência ou Supabase.
  - Registrada `DEC-010` em `docs/DECISIONS.md` definindo o escopo completo `F1`–`F13` em `TASK-FE-006`, execução imediata antes de `TASK-FE-005`, `F12` restrito à UI (`onBlur` mantendo persistência em `%`), `F3` sem texto fixo *"Alterações não salvas"* nos cards e zero novas dependências.
  - Movida `TASK-FE-004` para concluídas e publicada `TASK-FE-006` no topo da fila ativa em `docs/TASKS.md`, atualizando `roadmap.md`.
- **Arquivos envolvidos:** `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:** somente documentação (nenhum arquivo de código-fonte alterado); confirmado `git status` limpo de alterações em `src/`.
- **Pendências / Observações:**
  - Próxima execução liberada após aprovação do usuário: **`TASK-FE-006`** (Frontend · skill `impeccable`), seguida de **`TASK-FE-005`** (crítica diagnóstica de *Configurações*).

### 2026-12-07 — [Conversa: Frontend] — Crítica diagnóstica da aba *Planejamento* (`TASK-FE-004` / `DEC-009`)
- **O que foi alterado:**
  - Executada auditoria completa de UX, acessibilidade, responsividade (`1440×900`, `390×844`, `320×568`, claro/escuro) e coerência visual (`DEC-004`, `DEC-005`) da aba **Planejamento** (`src/components/CyclePlanningSection.tsx`, modal *Nova renda extra* e integração em `Index.tsx`), em modo **somente diagnóstico** (nenhum código-fonte alterado).
  - **Score obtido:** **26/40** (*Acceptable*, 65%) com **13 achados** (`0 P0`, `5 P1`, `5 P2`, `3 P3`).
  - **Separação de escopo para triagem da Arquitetura:**
    - **UI pura (12 achados completos + parte de `F12`):** `F1` (`Casa` verde na barra e `Gastos diários` com dot vermelho violando `DEC-004`), `F2` (exclusão imediata de renda extra sem confirmação/desfazer), `F3` (perda silenciosa de rascunhos ao trocar aba/ciclo + bloqueio cruzado entre Salário e Meta), `F4` (toast repetido por tecla em `R$` sem salário), `F5` (truncamento `"F..."`, cortes dentro dos inputs `R$` e modal sob a bottom nav em `320px`), `F6` (desalinhamento de 16px entre `%` e `R$` em `320px`), `F7` (alvos `< 44×44px`), `F8` (ARIA `progressbar`/`role="alert"`/`<label htmlFor>`/headings `h2`), `F9` (estado vazio `"100% alocado"`), `F10` (regra de rendas extras oculta fora do modal), `F11` (sticky bar e transição de tema nos inputs), `F12` (estabilizar campo em foco até `onBlur`) e `F13` (`text-[10px]` no badge `Inativo`).
    - **Toca domínio/persistência (apenas opcional):** `F12` tocaria persistência **somente** se fosse alterado para salvar metas em `R$` fixos em vez de `%` (recomendado manter como **UI pura** no `onBlur` sem mudar o domínio).
- **Arquivos envolvidos:**
  - `.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md` (relatório completo salvo)
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
  - *(Nenhum arquivo em `src/` foi modificado.)*
- **Validações executadas:**
  - `impeccable detect --json src/components/CyclePlanningSection.tsx` (`0` achados) e `http://localhost:4176/` (`4` achados globais/Onboarding; `text-[10px]` em `#L763`).
  - Inspeção dual-agent (A + B) no navegador em `1440×900`, `390×844` e `320×568` (claro e escuro), `0` erros de console.
- **Pendências / Observações:**
  - Relatório pronto para triagem da Arquitetura (abertura de tarefa de implementação após `TASK-FE-005`, conforme `DEC-009`).

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #26/#27, `DEC-009` e fila de críticas de *Planejamento* e *Configurações*
- **O que foi alterado:**
  - Revisadas na `main` (`96c68fa`) as entregas de `TASK-FE-003` (PR #26) e `TASK-BE-002` (PR #27): confirmadas aderência a `DEC-008`, `CycleMonthSelect` respeitando `startDay` em data civil local, `package.json` sem novas dependências e `npx eslint .` com 0 erros.
  - Removida a menção ao erro preexistente de `tailwind.config.ts` em `AGENTS.md`, `docs/ARCHITECTURE.md` e `docs/DECISIONS.md`.
  - Registrada `DEC-009` priorizando críticas diagnósticas (somente leitura) com a skill Impeccable nas abas *Planejamento* (`TASK-FE-004`) e *Configurações* (`TASK-FE-005`) antes de `TASK-FE-002` (code-splitting) e `TASK-ARQ-001` (Automação Android).
  - Movidas `TASK-FE-003` e `TASK-BE-002` para o histórico de concluídas em `docs/TASKS.md` e `roadmap.md`, e publicadas `TASK-FE-004` e `TASK-FE-005` no topo da fila ativa.
- **Arquivos envolvidos:** `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint .` → passou (0 erros, apenas 3 avisos de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npm test` → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-Bvdcb34N.js`, 809.65 kB; CSS 43.23 kB).
- **Pendências / Observações:**
  - Próxima execução liberada após aprovação do usuário: **`TASK-FE-004`** (crítica diagnóstica da aba *Planejamento*), seguida de **`TASK-FE-005`** (crítica diagnóstica da aba *Configurações*).

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-002`: higiene de lint em `tailwind.config.ts` (`DEC-002`)
- **O que foi alterado:**
  - Substituído `require("tailwindcss-animate")` por `import tailwindcssAnimate from "tailwindcss-animate"` em `tailwind.config.ts`, eliminando o único erro preexistente de `npx eslint .` (`@typescript-eslint/no-require-imports`) sem alterar a configuração nem o CSS gerado.
- **Arquivos envolvidos:**
  - `tailwind.config.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx eslint tailwind.config.ts` → passou (0 erros, 0 avisos).
  - `npx eslint .` → passou (0 erros; restam apenas os 3 avisos preexistentes de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - `npx tsc -p tsconfig.app.json --noEmit` e `npx tsc --noEmit` → passaram (0 erros).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-BDUr8_QK.css` `43.23 kB`, `dist/assets/index-Bvdcb34N.js` `809.65 kB`).
- **Pendências / Observações:**
  - **Nota para a Arquitetura:** após o merge desta tarefa, remover a menção ao erro preexistente em `tailwind.config.ts` (`@typescript-eslint/no-require-imports`) do `AGENTS.md`, `docs/ARCHITECTURE.md` e `docs/DECISIONS.md` (mantendo apenas os 3 avisos de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
  - PR aberto a partir da branch `chore/tailwind-esm-import` sobre `main`.

### 2026-12-07 — [Conversa: Frontend] — Pacote completo de UX P2 da tela Despesas (`TASK-FE-003`)
- **O que foi alterado:**
  - **F10 (`DEC-008`):** removido o accordion redundante *Metas por grupo e detalhes do ciclo* em `CycleOverview.tsx`; exibidos `% · % usado` e `Restam / Excedeu` diretamente no cabeçalho de cada grupo em `CycleExpenses.tsx`; removidos vazios verticais dos KPIs em desktop.
  - **F11:** criado `src/components/BudgetProgressBar.tsx` com regra cromática semântica única (`bg-primary` / `bg-warning` / `bg-destructive`) e trilha visível (`bg-foreground/10`), unificando `CycleOverview.tsx`, `CycleExpenses.tsx` e `GoalProgress.tsx` (sem `mb-5` fixo).
  - **F12 / F16 (`DEC-008`):** renomeados os botões para `Relatório` e `Compromissos` (sem truncamento em `390px`/`320px`), alinhado o botão `+` (`44×44px` no mobile) no cabeçalho dos grupos, e criado `src/components/CycleMonthSelect.tsx` substituindo `<input type="month">` por seletor de ciclos reais respeitando `startDay`.
  - **F13:** elevados todos os controles móveis (`Editar`, `Excluir`, `Antecipar`, `Ciclo anterior`/`Próximo ciclo`) para `44×44px` (`h-11 w-11`) com espaçamento `gap-2` entre editar e excluir.
  - **F14:** eliminados modais aninhados em `CycleCommitments.tsx` (substituídos por sub-views internas com botão `Voltar`) e adicionado chip `Atual` em `CycleSelector.tsx` + `goToCurrent()` em `useFinancialCycles.ts`.
  - **F15:** adicionada sincronização bidirecional `Valor total ↔ Valor da parcela` em `CycleCommitments.tsx`, sincronização de `totalAmount` ao alternar para `parcelado` em `CycleExpenseDialog.tsx` e padronização de gênero nos filtros/rótulos (`Ativo/Ativos`, `Suspenso/Suspensos`, `Concluído/Concluídos`).
  - **F17:** adicionados `role="radiogroup"` / `role="radio"` / `aria-checked` no seletor de escopo de edição de compromissos em `CycleExpenses.tsx`, habilitando `Total de parcelas` apenas quando `'Esta e as próximas parcelas'` estiver selecionado.
  - **F18:** ocultado `DeltaBadge` (`Novo no ciclo`) quando `previousTotal === 0` (inclusive no drill-down), marcado `<circle>` do donut com `aria-hidden="true"` e mantidas as abas `Por categoria / Por pagamento` visíveis no drill-down em `CycleCategoryReportDialog.tsx`.
  - **F19 (`DEC-008`):** adicionada ajuda contextual inline (sem novas dependências) sobre a fórmula de *Saldo vs Limite* com rendas extras em `CycleOverview.tsx` e nota discreta abaixo de *Data* em `CycleExpenseDialog.tsx`.
  - **F26 / F27 / F28 / F29:** elevados `text-[11px]`/`text-[10px]` para `text-xs` na superfície de *Despesas* e *Relatório*, trocada classe `emerald-*` restante em `CycleCategoryReportDialog.tsx` por `bg-success/10 text-success`, alinhados os headings dos 3 KPIs em `<h2>` e adicionada `border-b border-border/60` na sticky bar de `Index.tsx`.
- **Arquivos envolvidos:**
  - `src/components/BudgetProgressBar.tsx` (criado)
  - `src/components/CycleMonthSelect.tsx` (criado)
  - `src/components/GoalProgress.tsx`
  - `src/hooks/useFinancialCycles.ts`
  - `src/components/CycleSelector.tsx`
  - `src/components/CycleOverview.tsx`
  - `src/components/CycleCategoryReportDialog.tsx`
  - `src/components/CycleExpenses.tsx`
  - `src/components/CycleCommitments.tsx`
  - `src/components/CycleExpenseDialog.tsx`
  - `src/pages/Index.tsx`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint` nos 11 arquivos alterados/criados → passou (0 erros).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-BY610me5.js` 809.29 kB).
  - Inspeção visual no navegador (`1440×900`, `390×844` e `320×568`, claro e escuro) → aprovada (com 2 ajustes finais aplicados e revalidados por `tsc`, `eslint`, `npm test` e `build`).
- **Pendências / Observações:**
  - Alterações prontas na branch `feat/despesas-ux-p2` aguardando confirmação do usuário para commit e abertura de PR.

### 2026-12-07 — [Conversa: Arquitetura] — Revisão dos PRs #24/#25, registro de `DEC-008` e publicação de `TASK-FE-003` (UX P2)
- **O que foi alterado:**
  - Revisada a integração de PR #23, PR #24 (`TASK-BE-001`) e PR #25 (`TASK-FE-001`) na `main` (`72e2385`), confirmando aderência a `DEC-004`/`DEC-005`/`DEC-006` e zero regressões.
  - Registrada `DEC-008` em `docs/DECISIONS.md` priorizando a rodada única de UX P2 da tela *Despesas* (`TASK-FE-003`), aprovando a remoção do accordion redundante (`F10`) e restringindo `F19` a primitives já instalados (sem novas dependências).
  - Atualizado `docs/TASKS.md`: corrigidos placeholders acidentalmente preenchidos em `TASK-BE-002`/`TASK-FE-002` (agora únicos por ID de tarefa), movidas `TASK-BE-001`/`TASK-FE-001` para o histórico de concluídas e publicada `TASK-FE-003` no topo da fila ativa.
  - Sincronizados `docs/ARCHITECTURE.md` (flag `dindin-migrated-diarias-color-v1`, 126 testes, bundle ~809 kB) e `roadmap.md`.
- **Arquivos envolvidos:** `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/ARCHITECTURE.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`.
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npm test` → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-ClpnN0Ws.js`, 808.98 kB).
  - Nenhum arquivo de código-fonte alterado nesta entrega documental.
- **Pendências / Observações:**
  - Próxima execução liberada após aprovação do usuário: **`TASK-FE-003`** (Frontend · skill `impeccable`) e, em paralelo sequencial (não simultâneo no disco), **`TASK-BE-002`** (Backend · skill `ponytail`).

### 2026-12-07 — [Conversa: Frontend] — Pacote UX P1 da tela Despesas (`TASK-FE-001`)
- **O que foi alterado:**
  - **F1 (`DEC-004`):** desacopladas as barras de progresso saudáveis da cor do grupo (`bg-primary` em `CycleExpenses.tsx`, `--warning` e `--destructive` reservados para alerta `>=85%` e estouro `>100%`), suavizados os cards de grupo para fundo neutro (`bg-card border-border`) mantendo o acento apenas no ícone (`index.css`, `budgetGroupStyles.ts`).
  - **F8:** ajustados tokens HSL de contraste WCAG AA em `src/index.css` para `--primary`/`--success`, `--destructive` (claro e escuro) e `--warning` (claro), além de substituir classe `emerald-*` hardcoded por `bg-success/10 text-success` em `CycleCommitments.tsx`.
  - **F3:** adicionado estado explícito `"Sem planejamento"` e banner com CTA `"Definir salário e metas"` navegando para a aba *Planejamento* em `CycleOverview.tsx` e `Index.tsx`.
  - **F6:** reposicionado o botão `+ Nova despesa` como FAB fixo na zona do polegar (`bottom-20 right-4`) em `< sm` em `Index.tsx` (removido `backdrop-blur-sm` da barra sticky para não criar containing block e manter o FAB visível durante o scroll).
  - **F4 (`DEC-005`):** adicionado botão `"Salvar e lançar outra"` (mantendo categoria e pagamento vazios conforme `DEC-005`), rodapé fixo no mobile em `CycleExpenseDialog.tsx` e atalho de teclado `N` em `Index.tsx`.
  - **F7:** adicionados rótulos explícitos (`Antecipar`, `Editar`, `Suspender`/`Retomar`, `Encerrar`) em `CycleCommitments.tsx` e exposto o botão `"Antecipar"` direto nos lançamentos parcelados de `CycleExpenses.tsx` (abrindo o modal de antecipação sem empilhamento).
  - **F9 (complementar):** adicionados `toast.success` nas ações de compromissos/edições/exclusões e botão **Desfazer** (5s) ao excluir despesa avulsa em `CycleExpenses.tsx`.
  - **F24 (complementar):** adicionados `aria-label` nos selects restantes de `CycleCommitments.tsx` e `CycleExpenses.tsx`.
  - **F25:** corrigida quebra no meio de valores monetários em `320px` no card *Ritmo · Gastos diários* (`CycleOverview.tsx`).
- **Arquivos envolvidos:**
  - `src/index.css`
  - `src/components/budgetGroupStyles.ts`
  - `src/components/CycleOverview.tsx`
  - `src/components/CycleExpenseDialog.tsx`
  - `src/components/CycleCommitments.tsx`
  - `src/components/CycleExpenses.tsx`
  - `src/pages/Index.tsx`
  - `docs/TASKS.md`
  - `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint src/components/budgetGroupStyles.ts src/components/CycleOverview.tsx src/components/CycleExpenseDialog.tsx src/components/CycleCommitments.tsx src/components/CycleExpenses.tsx src/pages/Index.tsx` → passou (0 erros).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (123/123 testes).
  - `npm run build` → passou (`dist/assets/index-C9jYJbv6.js` 808.59 kB).
  - Inspeção visual no navegador (`1440x900`, `390x844` e `320x568`, modos claro e escuro) → aprovada.
- **Pendências / Observações:**
  - A migração one-shot do padrão `diarias: 'red' → 'emerald'` foi entregue em `TASK-BE-001` (`feat/diarias-default-color-migration`); após o merge de ambas as branches em `main`, o fluxo `F1` fica completo de ponta a ponta.
  - PR #25 aberto a partir da branch `feat/despesas-ux-p1` sobre `main`.

### 2026-12-07 — [Conversa: Backend] — `TASK-BE-001`: cor padrão `emerald` e migração one-shot de `Gastos diários` (`F1` / `DEC-004`)
- **O que foi alterado:**
  - Alterado o padrão de `diarias.color` em `defaultBudgetGroups()` de `'red'` para `'emerald'` (`src/lib/expenseDomain.ts`), mantendo todas as 9 cores em `groupColorSchema` por retrocompatibilidade com backups v3.
  - Adicionados `DIARIAS_COLOR_MIGRATION_FLAG` (`'dindin-migrated-diarias-color-v1'`) e `migrateDiariasDefaultColorOnce(storage)` em `src/lib/expenseDomain.ts`: migra `diarias.color === 'red'` → `'emerald'` uma única vez quando já existe domínio salvo no storage, não grava a flag em storage vazio (para não bloquear migração após hidratação da nuvem), preserva escolhas manuais posteriores (inclusive `'red'`) e não toca em storage corrompido.
  - Conectado `migrateDiariasDefaultColorOnce(localStorage)` na carga inicial em `src/hooks/useExpenseDomain.ts` e incluída a limpeza de `DIARIAS_COLOR_MIGRATION_FLAG` em `clearLocalFinanceSession()` (`src/lib/cloudSync.ts`) para suportar troca de conta no mesmo navegador.
  - Adicionados testes unitários cobrindo novas contas, as 9 cores do schema, todos os cenários da migração one-shot, limpeza de sessão e restauração de backup v3 legado com `diarias.color === 'red'`.
- **Arquivos envolvidos:**
  - `src/lib/expenseDomain.ts`
  - `src/hooks/useExpenseDomain.ts`
  - `src/lib/cloudSync.ts`
  - `src/lib/expenseDomain.test.ts`
  - `src/lib/backupDomain.test.ts`
  - `src/lib/cloudSync.test.ts`
  - `docs/TASKS.md`, `docs/CHANGELOG-AGENTES.md`
- **Validações executadas:**
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (0 erros).
  - `npx eslint src/lib/expenseDomain.ts src/hooks/useExpenseDomain.ts src/lib/cloudSync.ts src/lib/expenseDomain.test.ts src/lib/backupDomain.test.ts src/lib/cloudSync.test.ts` → passou (0 erros/avisos).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (126/126 testes).
  - `npm run build` → passou (`dist/assets/index-*.js` ~805,54 kB).
- **Pendências / Observações:**
  - `TASK-FE-001` pode apenas desacoplar visualmente as barras de progresso da cor do grupo (sem precisar chamar `migrateDiariasDefaultColorOnce` manualmente, pois `useExpenseDomain` já executa a migração na carga inicial — mas o helper permanece exportado e idempotente caso queira acioná-lo em outro ponto).
  - PR aberto a partir da branch `feat/diarias-default-color-migration` sobre `main`.

### 2026-12-07 — [Conversa: Arquitetura] — Criação da fila oficial `docs/TASKS.md` e governança com skills (`DEC-007`)
- **O que foi alterado:**
  - Criado `docs/TASKS.md` com as 10 regras de operação + ajustes de governança (sem duplicação com changelog, permissão de escrita restrita e branch base explícita por tarefa) e fila inicial (`TASK-BE-001`, `TASK-FE-001`, `TASK-BE-002`, `TASK-FE-002`, `TASK-ARQ-001`).
  - Registrada `DEC-007` em `docs/DECISIONS.md`.
  - Atualizado `AGENTS.md` com ponteiro para `docs/TASKS.md`, uso das skills **Impeccable** (Frontend) e **Ponytail** (Backend), e validação via `npx tsc -p tsconfig.app.json --noEmit`.
  - Atualizado `README.md` com link para `docs/TASKS.md`.
- **Arquivos envolvidos:** `docs/TASKS.md` (criado), `docs/DECISIONS.md`, `docs/CHANGELOG-AGENTES.md`, `AGENTS.md`, `README.md`.
- **Validações executadas:** consolidadas na branch `fix/offline-sync-and-type-hardening` (`npx tsc -p tsconfig.app.json --noEmit` 0 erros, `npm test` 123/123, `npm run build` ok).
- **Pendências / Observações:**
  - Consolidada na branch `fix/offline-sync-and-type-hardening` para abertura de novo PR único sobre `main` (pós-merge do PR #22).

### 2026-12-07 — [Conversa: Arquitetura] — Blindagem offline (`DEC-003`), correção de tipagem (`tsconfig.app.json`) e verificação de `D7`
- **O que foi alterado:**
  - Implementada persistência de pendência offline (`dindin-cloud-dirty-v1`) e cópia de contingência em conflito (`dindin-cloud-conflict-backup-v1`) em `src/lib/cloudSync.ts`, além de type guards `isCloudConflict` / `isCloudSaveSuccess`.
  - Atualizado `src/hooks/useCloudAuth.ts` para priorizar o envio de alterações offline pendentes na reabertura/foco/evento `online` antes de hidratar da nuvem, preservando o `baseUpdatedAt` original e limpando a pendência em logout/troca de conta.
  - Exportado `ExpenseNature` em `src/lib/expenseDomain.ts`, zerando junto com os type guards todos os 10 erros de `npx tsc -p tsconfig.app.json --noEmit`.
  - Confirmado que a hipótese `D7` (grupos fixos em `cycleOverview.ts` / `cyclePlanning.ts`) não causa distorção nem vazamento na UI, adicionando teste unitário em `src/lib/cycleOverview.test.ts`.
  - Atualizados `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` e `roadmap.md`.
- **Arquivos envolvidos:**
  - `src/lib/cloudSync.ts`, `src/lib/cloudSync.test.ts`
  - `src/hooks/useCloudAuth.ts`
  - `src/lib/expenseDomain.ts`
  - `src/lib/cycleOverview.test.ts`
  - `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/CHANGELOG-AGENTES.md`, `roadmap.md`
- **Validações executadas:**
  - `npx tsc --noEmit` → passou (0 erros).
  - `npx tsc -p tsconfig.app.json --noEmit` → passou (**0 erros**).
  - `npx eslint src/lib/cloudSync.ts src/lib/cloudSync.test.ts src/hooks/useCloudAuth.ts src/lib/expenseDomain.ts src/lib/cycleOverview.test.ts` → passou (0 erros, 0 avisos).
  - `npm test` → passou (**123/123 testes**).
  - `npm run build` → passou (`dist/assets/index-BMcVuABz.js`, 805.15 kB).
- **Pendências / Observações:**
  - Consolidada na branch `fix/offline-sync-and-type-hardening` junto com `docs/` e `docs/TASKS.md` para abertura do novo PR sobre `main`.
  - Permanecem na fila: `TASK-BE-002` (lint em `tailwind.config.ts`) e `TASK-FE-002` (code-splitting do bundle ~805 kB).

### 2026-12-06 — [Conversa: Arquitetura] — Auditoria diagnóstica e criação da estrutura `docs/`
- **O que foi alterado:**
  - Criada a documentação base compartilhada em `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` (`DEC-001` a `DEC-006`) e `docs/CHANGELOG-AGENTES.md`.
  - Atualizado `AGENTS.md` com ponteiro para `docs/`, protocolo de governança entre conversas, remoção de arquivos legados inexistentes da lista de lint e uso de `npm test`.
  - Atualizado `roadmap.md` com a nova ordem de prioridades (`DEC-002`) e entregas recentes (`847b791`, `9ef885d`).
  - Reescrito `README.md` em pt-BR refletindo o DinDin Flow atual.
  - Adicionado aviso de documento histórico/obsoleto no topo do relatório mensal legado em `.lovable/plan/`.
- **Arquivos envolvidos:**
  - `docs/ARCHITECTURE.md` (criado)
  - `docs/DECISIONS.md` (criado)
  - `docs/CHANGELOG-AGENTES.md` (criado)
  - `AGENTS.md` (atualizado)
  - `roadmap.md` (atualizado)
  - `README.md` (atualizado)
  - `.lovable/plan/relatório-de-auditoria-funcional-somente-diagnóstico-nenhuma-2026-11-15.md` (atualizado)
- **Validações executadas:**
  - `npx tsc --noEmit` → passou (0 erros).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (120/120 testes).
  - `npm run build` → passou (bundle ~802 kB).
  - Nenhum arquivo de código-fonte foi modificado nesta entrega.
- **Pendências / Observações:**
  - **Próxima frente liberada para Frontend (`DEC-002`):** pacote restante de UX P1 da tela *Despesas* (F3, F6, F7, F8, F9 complementar, F24 complementar, F25, F1 conforme `DEC-004`, sem defaults automáticos em F4 conforme `DEC-005`).
  - **Risco em aberto (`DEC-003`):** sincronização offline (`useCloudAuth.ts`) agendada logo após o pacote UX P1.

### 2026-12-06 — [Registro retroativo via `git log`] — Commits `847b791` e `9ef885d` (Tela Despesas + `npm test`)
- **O que foi alterado:**
  - `847b791`: lançamento rápido em `CycleExpenseDialog.tsx` com valor (avulsa) e descrição no topo, seletor de tipo sempre visível com troca automática para grupo compatível (`F5`, validado em `DEC-006`), validação inline (`F2`), `aria-label` nos selects do modal (`F24` parcial) e `toast.success` ao salvar/editar (`F9` parcial).
  - `9ef885d`: desativação de foco automático ao abrir o modal no mobile e adição de `tsx` em `devDependencies` + script `npm test` no `package.json`.
- **Arquivos envolvidos:** `src/components/CycleExpenseDialog.tsx`, `package.json`, `package-lock.json`.
- **Validações executadas:** verificadas na auditoria de 2026-12-06 (`npx tsc --noEmit`, `npm test`, `npm run build`).
- **Pendências / Observações:** entrada adicionada retroativamente pela Arquitetura para manter continuidade histórica desde a criação do changelog.
