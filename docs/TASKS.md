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
7. **Permissão de escrita:** somente a **Arquitetura** cria ou altera objetivo, escopo, dependências e critérios de aceitação. O executor atualiza **apenas** `Status`, `Branch/PR` e a linha resumida `Validação`, registrando o detalhamento completo em `docs/CHANGELOG-AGENTES.md`.
8. Nenhuma tarefa é considerada **Concluída** sem executar as verificações previstas (`npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build`).
9. Tarefas que envolvam **Frontend** e **Backend** simultaneamente são decompostas em subtarefas com contratos e dependências explícitos.
10. A aprovação para iniciar qualquer implementação é sempre do usuário. Como todas as conversas compartilham o mesmo diretório local, não executar duas conversas alterando branches/arquivos simultaneamente.

### Status válidos
`Aguardando aprovação` · `Pronta` · `Bloqueada` · `Em andamento` · `Concluída`

---

## Fila Ativa

### `TASK-BE-001` — Domínio e migração one-shot de cores de `Gastos diários` (`F1` / `DEC-004`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Pronta` *(aguardando aprovação do usuário para iniciar)*
- **Dependências:** merge da branch `fix/offline-sync-and-type-hardening` em `main`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`
- **Objetivo:** adequar o domínio de grupos orçamentários para que `Gastos diários` deixe de nascer em vermelho e contas existentes migrem uma única vez sem quebrar backups nem impedir personalização futura.
- **Escopo e contrato:**
  - Manter todas as 9 cores aceitas em `groupColorSchema` (`src/lib/expenseDomain.ts`) por retrocompatibilidade com backups v3.
  - Alterar o padrão de `diarias` em `defaultBudgetGroups()` de `'red'` para `'emerald'`.
  - Expor função pura/helper idempotente de migração única (`diarias.color === 'red'` → `'emerald'`) protegida por flag local one-shot (ex.: `dindin-migrated-diarias-color-v1`) para que o usuário continue podendo alterar a cor manualmente depois em *Configurações*.
  - Cobrir o comportamento com testes unitários em `src/lib/`.
  - **Fora de escopo:** alterações visuais em componentes/CSS (ficam na `TASK-FE-001`).
- **Critérios de aceitação:**
  - Novas contas criam `diarias` com `color: 'emerald'`.
  - Contas existentes com `diarias.color === 'red'` migram para `'emerald'` na primeira carga e não são revertidas se o usuário escolher `'red'` manualmente depois.
  - Backups v3 existentes continuam válidos e restauráveis.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/despesas-ux-p1` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint` nos 6 arquivos `.tsx/.ts` alterados (0 erros), `npm test` (123/123), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-001` — Pacote restante de UX P1 na tela *Despesas*
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída`
- **Dependências:** merge da branch `fix/offline-sync-and-type-hardening` em `main` (e `TASK-BE-001` para acionar a migração one-shot de `F1`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-004`, `DEC-005`, `DEC-006`
- **Referência:** `.impeccable/critique/2026-12-07T02-21-26Z__src-components-cycleexpenses-tsx.md`
- **Objetivo:** resolver os problemas P1 restantes da tela *Despesas* após as entregas de `847b791`/`9ef885d`.
- **Escopo:**
  - **F1 (camada visual, conforme `DEC-004`):** desacoplar barras de progresso da cor do grupo (saudável = cor primária; `--warning` / `--destructive` reservados a alerta/estouro) e acionar o helper one-shot entregue em `TASK-BE-001`.
  - **F3:** estado sem planejamento com badge clara e CTA levando para a aba *Planejamento*.
  - **F6:** reposicionar `+ Nova despesa` para FAB na zona do polegar no celular (`< sm`).
  - **F7:** rótulos explícitos em ações de compromissos (`Antecipar`, `Editar`, `Suspender`, `Encerrar`) e expor *Antecipar parcelas* direto no card parcelado.
  - **F8:** ajustar contraste WCAG AA (claro e escuro) nos tokens HSL (`--warning`, `--destructive`, tints `/10`).
  - **F9 (complementar):** feedback via toast nas ações restantes e botão *Desfazer* (5s) ao excluir despesa avulsa.
  - **F24 (complementar):** nomes acessíveis (`aria-label`) nos selects restantes (ex.: `CycleCommitments`).
  - **F25:** corrigir quebra no meio do valor monetário em `320px` no ritmo de *Gastos diários*.
  - **Restrição obrigatória (`DEC-005`):** **não** pré-preencher categoria nem forma de pagamento em *Nova despesa*.
  - **Fora de escopo:** alterações em regras financeiras puras em `src/lib/*` ou em `useCloudAuth.ts`.
- **Critérios de aceitação:**
  - Todos os itens listados atendidos em desktop e mobile (`320px+`, modo claro e escuro) usando tokens semânticos.
  - `DEC-004`, `DEC-005` e `DEC-006` preservados.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/despesas-ux-p1` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint` nos 6 arquivos `.tsx/.ts` alterados (0 erros), `npm test` (123/123), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-BE-002` — Higiene de lint na raiz (`tailwind.config.ts`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Pronta` *(baixa urgência — após UX P1)*
- **Dependências:** nenhuma
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`
- **Objetivo:** eliminar o único erro preexistente de `npx eslint .` em `tailwind.config.ts:114` (`@typescript-eslint/no-require-imports`), trocando `require("tailwindcss-animate")` por import ESM sem alterar o build CSS.
- **Critérios de aceitação:**
  - `npx eslint tailwind.config.ts` retorna `0` erros.
  - `npm run build` gera o CSS normalmente sem regressão visual.
  - Atualizar nota de linter preexistente (abrir observação em `docs/CHANGELOG-AGENTES.md` para a Arquitetura ajustar `AGENTS.md`).
- **Branch/PR:** `feat/despesas-ux-p1` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint` nos 6 arquivos `.tsx/.ts` alterados (0 erros), `npm test` (123/123), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~805 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-001`)*
- **Dependências:** `TASK-FE-001`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`
- **Objetivo:** reduzir o tamanho do chunk JS inicial carregado no celular separando abas secundárias (*Planejamento*, *Configurações*) e modais pesados (relatórios, onboarding, tour) sob demanda (`React.lazy` / `manualChunks`), preservando fallback suave e funcionamento offline do Service Worker (`public/sw.js`).
- **Critérios de aceitação:**
  - Chunk principal de entrada significativamente abaixo de 500 kB no `npm run build`.
  - Transições entre abas e abertura de modais sem quebra nem flicker brusco.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/despesas-ux-p1` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint` nos 6 arquivos `.tsx/.ts` alterados (0 erros), `npm test` (123/123), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-ARQ-001` — Especificação de contrato: Automação Android (MacroDroid + Caixa de Entrada)
- **Responsável:** Arquitetura
- **Status:** `Bloqueada` *(aguardando conclusão das etapas anteriores da `DEC-002`)*
- **Dependências:** `TASK-FE-001`, `TASK-FE-002`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002` + regras de LGPD e não duplicação de fatura em `AGENTS.md`
- **Objetivo:** definir em `docs/DECISIONS.md` o schema `pending_expenses` (com RLS), o contrato de autenticação/payload da Edge Function para o MacroDroid e o fluxo de aprovação/descarte na UI, decompondo em `TASK-BE-003` (Backend) e `TASK-FE-003` (Frontend).
- **Critérios de aceitação:**
  - Decisões registradas em `docs/DECISIONS.md` e aprovadas pelo usuário.
  - Subtarefas `TASK-BE-003` e `TASK-FE-003` criadas com contratos explícitos.
- **Branch/PR:** *(somente documentação)*
- **Validação:** *(a preencher pela Arquitetura)*

---

## Histórico de Tarefas Concluídas (Pré-`TASKS.md`)

- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
- **Branch `fix/offline-sync-and-type-hardening` (PR novo sobre `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7` (123/123 testes).
