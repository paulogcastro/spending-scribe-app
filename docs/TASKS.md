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

### `TASK-FE-007` — Polimento completo de UX da aba *Configurações* (`F1`–`F18` / `DEC-011`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída` *(aguardando aprovação do usuário para commit/PR)*
- **Dependências:** nenhuma (`TASK-FE-005` concluída e PR #28 mergeado em `main`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-009`, `DEC-011` + regras de *Configurações*, `startDay`, `allowedNatures` e backups em `AGENTS.md`
- **Referência:** `.impeccable/critique/2026-12-07T14-43-26Z__src-components-settingssection-tsx.md`
- **Objetivo:** resolver todos os 18 achados (`1 P0`, `6 P1`, `8 P2`, `3 P3`) da aba **Configurações** (`SettingsSection.tsx`, `BackupControls.tsx`, `OnboardingDialog.tsx`, `useFinancialCycles.ts` e integração em `Index.tsx`) em uma entrega única, protegendo ações críticas e fechando o padrão visual das 3 abas do app.
- **Escopo:**
  - **F1 (`P0` / `DEC-011`):** abrir `<Dialog>` de confirmação detalhado antes de executar `onChangeCycleStartDay` (informando dia atual vs. novo dia, preservação do histórico/planejamento e recarregamento da página). Gravar aviso efêmero em `sessionStorage` (`dindin-post-reload-notice-v1` com `{ message, tab: 'settings' }`) logo antes de `window.location.reload()` em `useFinancialCycles.ts` — **nunca disparar `setState` antes do reload** — e consumir/remover essa chave na inicialização de `Index.tsx` para manter a aba *Configurações* e exibir o `toast.success` pós-reload.
  - **F13 (`DEC-011`):** reutilizar a mesma chave efêmera `dindin-post-reload-notice-v1` em `BackupControls.tsx` antes de `window.location.reload()` para que o `toast.success` da restauração de backup apareça após o reload.
  - **F2 (`DEC-004`):** trocar o card informativo de `Gastos diários` em `SettingsSection.tsx` de `destructive` (vermelho) para tokens calmos (`border-primary/25 bg-primary/5` e `bg-primary/15 text-primary` ou cor do grupo residual).
  - **F3:** abrir `<Dialog>` de confirmação explícita antes de chamar `deleteUnusedCatalogRecord` (grupos, categorias e formas de pagamento).
  - **F4:** elevar alvos interativos móveis para `>= 44×44px` (`h-11 w-11 sm:h-9 sm:w-9`, `min-h-11` em abas/botões e área confortável em switches e checkboxes).
  - **F5:** emitir `toast.success` contextual em todas as mutações de catálogo (criar, editar, reordenar, ativar/inativar e excluir) quando `domain.mutate` retornar `true`.
  - **F6:** confirmar descarte ao tentar trocar de sub-aba ou aba principal com rascunho ativo (`groupDraft`, `catalogDraft` ou `cycleDayDraft !== cycleStartDay`), integrando com a guarda de navegação de `Index.tsx`.
  - **F16:** corrigir compressão de nomes a `59px` em `320×568` nas listas de Categorias e Pagamentos empilhando nome acima e ações abaixo em `< sm` (`flex-col gap-2 sm:flex-row sm:items-center`).
  - **F7:** mover os formulários `groupDraft` e `catalogDraft` para `<Dialog>` modal (evitando abrir fora da viewport no mobile ao editar itens inferiores).
  - **F8:** reduzir controles diretos na linha de grupo (ex.: mover `Excluir` para dentro do modal de edição do grupo).
  - **F9:** exibir preview visual (`<Icon>` e bolinha `dotClass`) nos selects de *Ícone* e *Cor do card* (`SelectItem` e `SelectValue`).
  - **F10:** simplificar copy de backup em `SettingsSection.tsx` e `BackupControls.tsx` removendo jargão técnico (*JSON*, *v1/v2/v3*, *novo domínio*) e deixando claro em linguagem humana o que é substituído vs. preservado.
  - **F11:** exibir microtexto inline discreto explicando o motivo quando ações estiverem bloqueadas (item usado no histórico / categoria Investimento desativada), sem depender só de `title`.
  - **F12:** adicionar `flex-wrap` no título e `whitespace-nowrap` na badge `Obrigatório · Residual`.
  - **F14:** ordenar Categorias e Formas de pagamento com itens ativos primeiro e inativos ao final.
  - **F15 (`DEC-011`):** manter `paymentMethodSchema` inalterado e ocultar o sufixo redundante `· Outros` na lista de *Configurações* quando `type === 'outros'`.
  - **F17:** adicionar `aria-label` explícito nos `SelectTrigger` (`#group-icon`, `#group-color`) e `Checkbox` de naturezas, e corrigir overflow horizontal interno do `OnboardingDialog` em `320×568`.
  - **F18:** elevar os dois textos `text-[11px]` (`SettingsSection.tsx:140,315`) para `text-xs` (`12px`).
  - **Fora de escopo:** alterações em `src/lib/expenseDomain.ts`, `src/lib/cycleStartDayMigration.ts`, `src/lib/backup.ts`, `src/lib/cloudSync.ts`, `src/hooks/useCloudAuth.ts` ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Todos os 18 achados (`F1`–`F18`) validados em `1440×900`, `390×844` e `320×568` (claro e escuro), usando exclusivamente tokens semânticos.
  - `DEC-004`, `DEC-011` e regras invioláveis de `AGENTS.md` preservados (nenhum `setState` antes de `reload()`, `applyCycleStartDayChange`/`applyBackup` intactos, `paymentMethodSchema` intacto, zero novas dependências).
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/configuracoes-ux` *(PR pendente de aprovação do usuário)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros), `npm test` (126/126), `npm run build` OK e verificação visual no navegador (`1440×900`, `390×844`, `320×568`, claro/escuro) aprovada para `F1`–`F18`. Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~813 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-007` — `DEC-009` / `DEC-011`)*
- **Dependências:** `TASK-FE-007`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`, `DEC-009`, `DEC-011`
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

- **`TASK-FE-005` (diagnóstico em `main`, 2026-12-07):** crítica dual-agent da aba *Configurações* (`24/40`, 18 achados: `1 P0`, `6 P1`, `8 P2`, `3 P3`, nenhum código alterado), salva em `.impeccable/critique/2026-12-07T14-43-26Z__src-components-settingssection-tsx.md` e triada em `DEC-011` → `TASK-FE-007`.
- **`TASK-FE-006` — PR #28 (`feat/planejamento-ux`, mergeado em `main`):** polimento completo da aba *Planejamento* (`F1`–`F13`, `DEC-010`) + ajuste pós-teste do usuário (`997b232`: alinhamento de campos de investimento na web e troca de `-100% abaixo da meta` por **Aguardando registro** quando `investedDraft <= 0`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok (`813.37 kB`), inspeção visual 1440/390/320px.
- **`TASK-FE-004` (diagnóstico em `main`, 2026-12-07):** crítica dual-agent da aba *Planejamento* (`26/40`, 13 achados: `5 P1`, `5 P2`, `3 P3`, nenhum código alterado), salva em `.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md` e triada em `DEC-010` → `TASK-FE-006`.

- **`TASK-BE-002` — PR #27 (`chore/tailwind-esm-import`, mergeado em `main`):** substituído `require("tailwindcss-animate")` por import ESM em `tailwind.config.ts`, zerando erros em `npx eslint .`.
- **`TASK-FE-003` — PR #26 (`feat/despesas-ux-p2`, mergeado em `main`):** pacote completo de UX P2 da tela *Despesas* (`F10`–`F19`, `F26`–`F29`, `BudgetProgressBar`, `CycleMonthSelect` respeitando `startDay`, ajuda contextual sem novas dependências, `DEC-008`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok, inspeção visual 1440/390/320px.

- **`TASK-FE-001` — PR #25 (`feat/despesas-ux-p1`, mergeado em `main`):** pacote restante de UX P1 da tela *Despesas* (`F1`, `F3`, `F6`, `F7`, `F8`, `F9` + Desfazer 5s, `F24`, `F25`, `Salvar e lançar outra` e atalho `N`, respeitando `DEC-004`/`DEC-005`/`DEC-006`). Validação: `tsc` 0 erros, `eslint` 0 erros, `126/126` testes na `main`, `build` ok, inspeção visual 1440/390/320px.
- **`TASK-BE-001` — PR #24 (`feat/diarias-default-color-migration`, mergeado em `main`):** cor padrão `'emerald'` para `diarias` e migração one-shot `migrateDiariasDefaultColorOnce` (`dindin-migrated-diarias-color-v1`) + 3 testes unitários (`126/126`).
- **PR #23 (`fix/offline-sync-and-type-hardening`, mergeado em `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7`.
- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
