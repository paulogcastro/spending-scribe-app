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

### `TASK-FE-006` — Polimento completo de UX da aba *Planejamento* (`F1`–`F13` / `DEC-010`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma (`TASK-FE-004` concluída)
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-009`, `DEC-010` + regras de *Planejamento* em `AGENTS.md`
- **Referência:** `.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md`
- **Objetivo:** resolver todos os 13 achados (`5 P1`, `5 P2`, `3 P3`) da aba **Planejamento** (`CyclePlanningSection.tsx`, modal *Nova renda extra* e integração em `Index.tsx`) em uma entrega única, 100% em camada de interface.
- **Escopo:**
  - **F1 (`DEC-004`):** corrigir barra segmentada (`styles.dotClass` em vez de `styles.barClass`, tirando `Casa` do verde) e dot de *Gastos diários* (`getGroupColorStyles(residualGroup?.color ?? 'emerald').dotClass`, tirando `bg-destructive`).
  - **F2 (`DEC-010`):** proteger exclusão de renda extra contra toque acidental (preferencialmente `toast` com botão **Desfazer** 5s, consistente com *Despesas*, restaurando descrição, valor e data).
  - **F3 (`DEC-010`):** alertar/confirmar ao tentar trocar de aba ou ciclo com rascunho modificado em *Planejamento* (**sem** exibir texto fixo *"Alterações não salvas"* nos cards, preservando `AGENTS.md`), e orientar salvar o salário antes quando `salaryDraft >= investmentBaseDraft > plannedSalary`.
  - **F4:** desabilitar inputs em `R$` na distribuição quando `mainExpenseGoal <= 0` (mantendo `%` editável) com dica inline, eliminando spam de `toast.error` por tecla.
  - **F5:** corrigir legibilidade em `320×568` — empilhar descrição/valor/ações nas rendas extras em `< 420px`, adicionar `whitespace-nowrap`, evitar corte de dígitos nos inputs `R$` e garantir que o modal *Nova renda extra* fique acima da barra inferior mobile (`z-index`/padding).
  - **F6:** alinhar inputs `%` e `R$` em `320px` (evitando desalinhamento de 16px por quebra de label).
  - **F7:** elevar alvos interativos móveis para `>= 44×44px` (`min-h-11` / `h-10`–`h-11` nos ícones e área clicável adequada em *Igual à meta*).
  - **F8:** acessibilidade completa — `role="progressbar"` na barra de investimento, `role="alert"` + `aria-invalid` nos erros, estilo `outline` no botão `Salvar` bloqueado, `<label htmlFor>` nos 8 inputs sem associação e headings `<h2>` nos 3 cards.
  - **F9:** estado vazio orientativo quando `Salário = R$ 0,00` (banner *"Passo 1: informe seu Salário do ciclo"* e badge neutra *"Aguardando salário"* em vez de `"100% alocado"`).
  - **F10:** explicar em 1 linha visível no Resumo/Distribuição que o limite principal usa apenas o salário e rendas extras ficam livres no caixa.
  - **F11:** ajustar fundo da barra sticky (`bg-background/98`) sem quebrar o FAB `fixed` e revisar transição lenta de tema em `CurrencyInput`.
  - **F12 (`DEC-010`):** estabilizar digitação de dízimas em `R$` mantendo o valor em foco até `onBlur` — **sem alterar a persistência em percentuais (`CyclePlanning.distribution`)**.
  - **F13:** elevar badge `Inativo` de `text-[10px]` para `text-xs` (`12px`).
  - **Fora de escopo:** alterações em `src/lib/cyclePlanning.ts`, persistência, backups v1/v2/v3, `useCloudAuth.ts` ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Todos os 13 achados (`F1`–`F13`) validados em `1440×900`, `390×844` e `320×568` (claro e escuro), usando exclusivamente tokens semânticos.
  - `DEC-004`, `DEC-009`, `DEC-010` e regras de *Planejamento* em `AGENTS.md` preservados (rascunho explícito Salvar/Cancelar sem texto "Alterações não salvas", persistência em `%` e zero novas dependências).
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/planejamento-ux` *(sobre `main`; aguardando ok do usuário para commit/PR)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros), `npm test` (126/126), `npm run build` (ok) e inspeção visual em `1440px`/`390px`/`320px` (claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-005` — Crítica de Design & UX da aba *Configurações* *(somente diagnóstico)* (`DEC-009`)
- **Responsável:** Frontend *(skill: `impeccable` — comando `critique`)*
- **Status:** `Pronta` *(2ª prioridade — após `TASK-FE-006`, aguardando aprovação do usuário)*
- **Dependências:** `TASK-FE-006` *(execução sequencial no diretório local)*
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

- **`TASK-FE-004` (diagnóstico em `main`, 2026-12-07):** crítica dual-agent da aba *Planejamento* (`26/40`, 13 achados: `5 P1`, `5 P2`, `3 P3`, nenhum código alterado), salva em `.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md` e triada em `DEC-010` → `TASK-FE-006`.

- **`TASK-BE-002` — PR #27 (`chore/tailwind-esm-import`, mergeado em `main`):** substituído `require("tailwindcss-animate")` por import ESM em `tailwind.config.ts`, zerando erros em `npx eslint .`.
- **`TASK-FE-003` — PR #26 (`feat/despesas-ux-p2`, mergeado em `main`):** pacote completo de UX P2 da tela *Despesas* (`F10`–`F19`, `F26`–`F29`, `BudgetProgressBar`, `CycleMonthSelect` respeitando `startDay`, ajuda contextual sem novas dependências, `DEC-008`). Validação: `tsc` 0 erros, `eslint .` 0 erros, `126/126` testes, `build` ok, inspeção visual 1440/390/320px.

- **`TASK-FE-001` — PR #25 (`feat/despesas-ux-p1`, mergeado em `main`):** pacote restante de UX P1 da tela *Despesas* (`F1`, `F3`, `F6`, `F7`, `F8`, `F9` + Desfazer 5s, `F24`, `F25`, `Salvar e lançar outra` e atalho `N`, respeitando `DEC-004`/`DEC-005`/`DEC-006`). Validação: `tsc` 0 erros, `eslint` 0 erros, `126/126` testes na `main`, `build` ok, inspeção visual 1440/390/320px.
- **`TASK-BE-001` — PR #24 (`feat/diarias-default-color-migration`, mergeado em `main`):** cor padrão `'emerald'` para `diarias` e migração one-shot `migrateDiariasDefaultColorOnce` (`dindin-migrated-diarias-color-v1`) + 3 testes unitários (`126/126`).
- **PR #23 (`fix/offline-sync-and-type-hardening`, mergeado em `main`):** criação de `docs/` (`ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `CHANGELOG-AGENTES.md`), alinhamento de `AGENTS.md`/`README.md`/`roadmap.md`, blindagem offline (`DEC-003`), correção dos 10 erros de `tsconfig.app.json` e verificação por teste de `D7`.
- **PR #22 (`feat/despesas-lancamento-rapido`, mergeado em `main`):** lançamento rápido no modal *Nova despesa* (`F2`, `F5`, parte de `F4`/`F9`/`F24`) e `npm test` com `tsx`.
