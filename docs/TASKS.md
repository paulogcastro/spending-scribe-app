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

### `TASK-FE-004` — Crítica de Design & UX da aba *Planejamento* *(somente diagnóstico)* (`DEC-009`)
- **Responsável:** Frontend *(skill: `impeccable` — comando `critique`)*
- **Status:** `Pronta` *(1ª prioridade — aguardando aprovação do usuário para iniciar)*
- **Dependências:** nenhuma
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-005`, `DEC-009` + regras de *Planejamento* em `AGENTS.md`
- **Objetivo:** realizar auditoria crítica completa de UX, acessibilidade, responsividade (`1440px`, `390px`, `320px`, claro/escuro) e coerência visual da aba **Planejamento** (`src/components/CyclePlanningSection.tsx` e modais relacionados, como *Renda extra*), **sem modificar nenhum código-fonte**.
- **Escopo e restrições:**
  - Avaliar clareza e ergonomia dos 3 cards (*Renda do ciclo*, *Meta de investimento* e *Distribuição do orçamento*), modal de *Rendas extras*, estados vazios, validação de entrada (`CurrencyInput`), contraste WCAG AA, alvos tocáveis `>= 44×44px` e consistência com o novo padrão visual da tela *Despesas* (PRs #25 e #26).
  - Respeitar as regras de produto vigentes (salário único do ciclo, rendas extras sem inflar `mainExpenseGoal`, residual obrigatório em `Gastos diários`, rascunho local com botões explícitos *Salvar* / *Cancelar* sem texto "Alterações não salvas").
  - **Proibido alterar código-fonte nesta tarefa:** entrega estritamente diagnóstica para triagem da Arquitetura.
- **Critérios de aceitação:**
  - Relatório salvo em `.impeccable/critique/` com achados classificados (`P0`/`P1`/`P2`/`P3`) e separando o que é UI pura do que eventualmente toque domínio/persistência.
  - Resumo registrado em `docs/CHANGELOG-AGENTES.md` (e eventual **Pedido de decisão** se algum achado sugerir alteração de regra de negócio).
- **Branch/PR:** *(somente relatório — a preencher pelo executor de TASK-FE-004)*
- **Validação:** *(a preencher pelo executor de TASK-FE-004 + detalhar em `docs/CHANGELOG-AGENTES.md`)*

---

### `TASK-FE-005` — Crítica de Design & UX da aba *Configurações* *(somente diagnóstico)* (`DEC-009`)
- **Responsável:** Frontend *(skill: `impeccable` — comando `critique`)*
- **Status:** `Pronta` *(2ª prioridade — após `TASK-FE-004`, aguardando aprovação do usuário)*
- **Dependências:** `TASK-FE-004` *(execução sequencial no diretório local)*
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-009` + regras de *Configurações*, `startDay`, `allowedNatures` e backups em `AGENTS.md`
- **Objetivo:** realizar auditoria crítica completa de UX, acessibilidade, responsividade (`1440px`, `390px`, `320px`, claro/escuro) e coerência visual da aba **Configurações** (`src/components/SettingsSection.tsx`, `src/components/BackupControls.tsx` e fluxos de *Ciclo financeiro*, *Grupos orçamentários*, *Categorias*, *Formas de pagamento*, *Backups* e *Onboarding*), **sem modificar nenhum código-fonte**.
- **Escopo e restrições:**
  - Avaliar organização das seções, fluxos destrutivos/críticos (troca de `startDay`, restauração de backup com recuperação de corrupção, exclusão/inativação de grupos e catálogos), contraste WCAG AA, alvos tocáveis `>= 44×44px` e consistência visual com a tela *Despesas*.
  - Respeitar as regras invioláveis (`applyCycleStartDayChange` atômico + reload, bloqueio de remoção de `allowedNatures` com histórico, `Gastos diários` obrigatório, validação/rollback de backups v1/v2/v3).
  - **Proibido alterar código-fonte nesta tarefa:** entrega estritamente diagnóstica para triagem da Arquitetura.
- **Critérios de aceitação:**
  - Relatório salvo em `.impeccable/critique/` com achados classificados (`P0`/`P1`/`P2`/`P3`) e separando o que é UI pura do que eventualmente toque domínio/persistência.
  - Resumo registrado em `docs/CHANGELOG-AGENTES.md`.
- **Branch/PR:** *(somente relatório — a preencher pelo executor de TASK-FE-005)*
- **Validação:** *(a preencher pelo executor de TASK-FE-005 + detalhar em `docs/CHANGELOG-AGENTES.md`)*

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~810 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após fechamento de UX de *Planejamento* e *Configurações* — `DEC-009`)*
- **Dependências:** fechamento das rodadas de *Planejamento* (`TASK-FE-004`) e *Configurações* (`TASK-FE-005`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009`
- **Objetivo:** reduzir o tamanho do chunk JS inicial carregado no celular separando abas secundárias (*Planejamento*, *Configurações*) e modais pesados (relatórios, onboarding, tour) sob demanda (`React.lazy` / `manualChunks`), preservando fallback suave e funcionamento offline do Service Worker (`public/sw.js`).
- **Critérios de aceitação:**
  - Chunk principal de entrada significativamente abaixo de 500 kB no `npm run build`.
  - Transições entre abas e abertura de modais sem quebra nem flicker brusco.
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

- **`TASK-BE-002` — PR #27 (`chore/tailwind-esm-import`, mergeado em `main`):** substituído `require("tailwindcss-animate")` por import ESM em `tailwind.config.ts`, zerando erros em `npx eslint .`.
- **`TASK-FE-003` — PR #26 (`feat/despesas-ux-p2`, mergeado em `main`):** pacote completo de UX P2 da tela *Despesas* (`F10`–`F19`, `F26`–`F29`, `BudgetProgressBar`, `CycleMonthSelect` respeitando `startDay`, ajuda contextual sem novas dependências, `DEC-008`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok, inspeção visual 1440/390/320px.

- **`TASK-FE-001` — PR #25 (`feat/despesas-ux-p1`, mergeado em `main`):** pacote restante de UX P1 da tela *Despesas* (`F1`, `F3`, `F6`, `F7`, `F8`, `F9` + Desfazer 5s, `F24`, `F25`, `Salvar e lançar outra` e atalho `N`, respeitando `DEC-004`/`DEC-005`/`DEC-006`). Validação: `tsc` 0 erros, `eslint` 0 erros, `126/126` testes na `main`, `build` ok, inspeção visual 1440/390/320px.
- **`TASK-BE-001` — PR #24 (`feat/diarias-default-color-migration`, mergeado em `main`):** cor padrão `'emerald'` para `diarias` e migração one-shot `migrateDiariasDefaultColorOnce` (`dindin-migrated-diarias-color-v1`) + 3 testes unitários (`126/126`).
- **PR #23 (`fix/offline-sync-and-type-hardening`, mergeado em `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7`.
- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
