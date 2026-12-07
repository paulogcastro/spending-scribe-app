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

### `TASK-FE-003` — Pacote completo de UX P2 na tela *Despesas* (`DEC-008`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma (`TASK-BE-001` e `TASK-FE-001` já mergeadas em `main`)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-005`, `DEC-006`, `DEC-008`
- **Referência:** `.impeccable/critique/2026-12-07T02-21-26Z__src-components-cycleexpenses-tsx.md`
- **Objetivo:** resolver os 14 itens P2 da tela *Despesas* em uma entrega única e coesa, fechando o polimento visual, ergonômico e de acessibilidade da tela principal.
- **Escopo:**
  - **F10 (`DEC-008`):** remover o accordion redundante *Metas por grupo* em `CycleOverview.tsx`, exibir `%` da meta e valor restante diretamente no cabeçalho de cada grupo em `CycleExpenses.tsx` e eliminar vazios verticais dos KPIs em desktop.
  - **F11:** unificar barras de progresso em um componente reutilizável (sem `mb-5` hardcoded) com regra cromática semântica única (`primary` / `warning` / `destructive` conforme `DEC-004`).
  - **F12:** corrigir truncamentos no mobile (`whitespace-nowrap shrink-0`), renomear botões para `Relatório` e `Compromissos`, alinhar `+` no cabeçalho do grupo e tornar trilha `0%` legível (`bg-foreground/10`).
  - **F13:** garantir alvos tocáveis `>= 44×44px` (`min-h-11 min-w-11`) nos controles móveis e espaçar/consolidar `Editar` e `Excluir` (evitando toque acidental).
  - **F14:** eliminar empilhamento de modal sobre modal em `CycleCommitments.tsx` (sub-views internas com botão `Voltar`) e adicionar chip/atalho `Atual` no `CycleSelector.tsx` quando `!isCurrent`.
  - **F15:** eliminar formulário duplicado de parcelamento em `CycleCommitments.tsx` (reutilizando `CycleExpenseDialog` ou mantendo sync bidirecional `Total ↔ Parcela`), sincronizar `totalAmount` ao mudar para `parcelado` e padronizar gênero nos rótulos.
  - **F16 (`DEC-008`):** renomear botão `Por categoria` para `Relatório` e substituir `<input type="month">` por seletor de ciclos reais formatados respeitando o `startDay` configurável (`cycleIdForMonth(yearMonth, startDay)`).
  - **F17:** adicionar `role="radiogroup"` / `role="radio"` / `aria-checked` nos botões de escopo de edição de compromissos e habilitar `Total de parcelas` somente quando o escopo `'future'` estiver selecionado (sem troca silenciosa de escopo).
  - **F18:** ocultar `DeltaBadge` (`Novo no ciclo`) quando `previousTotal === 0`, marcar `<circle>` do donut com `aria-hidden="true"` e manter abas visíveis no drill-down em `CycleCategoryReportDialog.tsx`.
  - **F19 (`DEC-008`):** adicionar ajuda contextual sobre *Saldo vs Limite* (com rendas extras) em `CycleOverview.tsx` e nota discreta abaixo de *Data* no modal de despesa — **sem adicionar novas dependências** no `package.json` (usar disclosure/dialog leve já disponível).
  - **F26:** elevar rótulos e badges `text-[11px]` para `text-xs` (`12px`) na superfície de *Despesas*.
  - **F27 (restante):** substituir classes `emerald-*` hardcoded restantes em `CycleCategoryReportDialog.tsx` por tokens semânticos (`bg-success/10 text-success`). *(Em `CycleCommitments.tsx` já foi corrigido no PR #25.)*
  - **F28:** corrigir hierarquia de headings (`<h2>`/`<h3>`) nos KPIs de `CycleOverview.tsx` e adicionar `border-b border-border/60` com fundo `bg-background/95` na sticky bar.
  - **F29 (restante):** trocar `max-h-[90vh]` por `max-h-[90dvh]` em `CycleCommitments.tsx` e confirmar rodapé fixo mobile em `CycleExpenseDialog.tsx`.
  - **Fora de escopo:** alterações em regras financeiras puras (`src/lib/*`), persistência/nuvem (`useCloudAuth.ts`, `cloudSync.ts`) ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Todos os 14 itens P2 validados em desktop e mobile (`320px+`, modo claro e escuro) usando exclusivamente tokens semânticos.
  - `DEC-004`, `DEC-005`, `DEC-006` e `DEC-008` preservados integralmente (sem defaults automáticos de categoria/pagamento e sem novas dependências).
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/despesas-ux-p2` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint` nos 11 arquivos alterados/criados (0 erros), `npm test` (126/126), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-BE-002` — Higiene de lint na raiz (`tailwind.config.ts`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`
- **Objetivo:** eliminar o único erro preexistente de `npx eslint .` em `tailwind.config.ts:114` (`@typescript-eslint/no-require-imports`), trocando `require("tailwindcss-animate")` por import ESM sem alterar o build CSS.
- **Critérios de aceitação:**
  - `npx eslint tailwind.config.ts` retorna `0` erros.
  - `npm run build` gera o CSS normalmente sem regressão visual.
  - Registrar observação em `docs/CHANGELOG-AGENTES.md` para a Arquitetura remover a exceção de `tailwind.config.ts` no `AGENTS.md`.
- **Branch/PR:** `chore/tailwind-esm-import` (PR aberto sobre `main`)
- **Validação:** `npx eslint tailwind.config.ts` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npm test` (126/126), `npm run build` (ok, CSS `43.23 kB`). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~809 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-003`)*
- **Dependências:** `TASK-FE-003`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008`
- **Objetivo:** reduzir o tamanho do chunk JS inicial carregado no celular separando abas secundárias (*Planejamento*, *Configurações*) e modais pesados (relatórios, onboarding, tour) sob demanda (`React.lazy` / `manualChunks`), preservando fallback suave e funcionamento offline do Service Worker (`public/sw.js`).
- **Critérios de aceitação:**
  - Chunk principal de entrada significativamente abaixo de 500 kB no `npm run build`.
  - Transições entre abas e abertura de modais sem quebra nem flicker brusco.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build` passando.
- **Branch/PR:** *(a preencher pelo executor de TASK-FE-002)*
- **Validação:** *(a preencher pelo executor de TASK-FE-002 + detalhar em `docs/CHANGELOG-AGENTES.md`)*

---

### `TASK-ARQ-001` — Especificação de contrato: Automação Android (MacroDroid + Caixa de Entrada)
- **Responsável:** Arquitetura
- **Status:** `Bloqueada` *(aguardando conclusão de `TASK-FE-003` e `TASK-FE-002`)*
- **Dependências:** `TASK-FE-003`, `TASK-FE-002`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-002`, `DEC-008` + regras de LGPD e não duplicação de fatura em `AGENTS.md`
- **Objetivo:** definir em `docs/DECISIONS.md` o schema `pending_expenses` (com RLS), o contrato de autenticação/payload da Edge Function para o MacroDroid e o fluxo de aprovação/descarte na UI, decompondo em `TASK-BE-003` (Backend) e `TASK-FE-004` (Frontend).
- **Critérios de aceitação:**
  - Decisões registradas em `docs/DECISIONS.md` e aprovadas pelo usuário.
  - Subtarefas `TASK-BE-003` e `TASK-FE-004` criadas com contratos explícitos.
- **Branch/PR:** *(somente documentação — TASK-ARQ-001)*
- **Validação:** *(a preencher pela Arquitetura em TASK-ARQ-001)*

---

## Histórico de Tarefas Concluídas

- **`TASK-FE-001` — PR #25 (`feat/despesas-ux-p1`, mergeado em `main`):** pacote restante de UX P1 da tela *Despesas* (`F1`, `F3`, `F6`, `F7`, `F8`, `F9` + Desfazer 5s, `F24`, `F25`, `Salvar e lançar outra` e atalho `N`, respeitando `DEC-004`/`DEC-005`/`DEC-006`). Validação: `tsc` 0 erros, `eslint` 0 erros, `126/126` testes na `main`, `build` ok, inspeção visual 1440/390/320px.
- **`TASK-BE-001` — PR #24 (`feat/diarias-default-color-migration`, mergeado em `main`):** cor padrão `'emerald'` para `diarias` e migração one-shot `migrateDiariasDefaultColorOnce` (`dindin-migrated-diarias-color-v1`) + 3 testes unitários (`126/126`).
- **PR #23 (`fix/offline-sync-and-type-hardening`, mergeado em `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7`.
- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
