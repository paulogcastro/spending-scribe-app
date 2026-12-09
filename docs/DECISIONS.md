# DinDin Flow — Registro de Decisões Arquiteturais

> **Mantenedor exclusivo:** conversa **DinDinFlow — Arquitetura**.
> Outras conversas devem consultar este arquivo antes de alterar regras, contratos ou persistência. Para solicitar uma nova decisão ou alteração de regra, registrar um **Pedido de decisão** em `docs/CHANGELOG-AGENTES.md`.

## Índice

| ID | Título | Status | Data |
| :--- | :--- | :--- | :--- |
| DEC-001 | Estrutura e governança da pasta `docs/` | Aceita | 2026-12-06 |
| DEC-002 | Ordem de prioridades técnicas pós-auditoria | Aceita | 2026-12-06 |
| DEC-003 | Blindagem de sincronização offline com pendência persistida (`dirty`) | Aceita (implementada) | 2026-12-07 |
| DEC-004 | Cores dos grupos e desacoplamento semântico das barras de progresso (`F1`) | Aceita | 2026-12-06 |
| DEC-005 | Classificação explícita em *Nova despesa* sem defaults automáticos (`F4`) | Aceita | 2026-12-06 |
| DEC-006 | Seleção de natureza em *Nova despesa* compatível com `allowedNatures` (`F5`) | Aceita | 2026-12-06 |
| DEC-007 | Fila oficial de tarefas (`docs/TASKS.md`) e divisão de responsabilidades com skills | Aceita | 2026-12-07 |
| DEC-008 | Rodada única de UX P2 da tela *Despesas* (`TASK-FE-003`), remoção do accordion (`F10`) e sem novas dependências (`F19`) | Aceita | 2026-12-07 |
| DEC-009 | Sequência de crítica e polimento de UX nas abas *Planejamento* e *Configurações* antes do code-splitting | Aceita | 2026-12-07 |
| DEC-010 | Triagem de *Planejamento* (`TASK-FE-006`: `F1`–`F13` em UI pura, persistência em `%` e execução antes de `TASK-FE-005`) | Aceita | 2026-12-07 |
| DEC-011 | Triagem de *Configurações* (`TASK-FE-007`: `F1`–`F18`, `sessionStorage` pós-reload sem `setState` prévio e `F15` em UI pura) | Aceita | 2026-12-07 |
| DEC-012 | Importação de Fatura/Extrato CSV (foco Banco Inter) + Revisão/De-Para em lote (`TASK-BE-003` + `TASK-FE-008`) | Aceita | 2026-12-07 |
| DEC-013 | Classificação bidirecional `Avulsa \| Recorrente \| Parcelada` e acesso a todos os grupos ativos na Importação CSV (`TASK-BE-004` + `TASK-FE-009`) | Aceita | 2026-12-07 |
| DEC-014 | Edição de grupo de despesas, destino individual das rendas extras, meta de investimento em `% ↔ R$` e conferência opcional de fechamento (`TASK-BE-005` + `TASK-FE-010`) | Aceita | 2026-12-07 |
| DEC-015 | Rendas extras destinadas ao *Saldo do ciclo* compõem `mainExpenseGoal` e a distribuição proporcional (`TASK-BE-006` + `TASK-FE-011`) | Aceita | 2026-12-07 |

---

## DEC-001 — Estrutura e governança da pasta `docs/`
- **Status:** Aceita (2026-12-06)
- **Contexto:** o projeto passou a ser operado por múltiplas conversas especializadas (Arquitetura, Frontend, Backend) sem um ponto compartilhado em `docs/`.
- **Decisão:**
  - Manter `AGENTS.md`, `PRODUCT.md` e `roadmap.md` na raiz do repositório, com `AGENTS.md` apontando para `docs/`.
  - Criar 3 arquivos em `docs/`:
    - `docs/ARCHITECTURE.md` — editado exclusivamente pela conversa de Arquitetura.
    - `docs/DECISIONS.md` — editado exclusivamente pela conversa de Arquitetura.
    - `docs/CHANGELOG-AGENTES.md` — todas as conversas acrescentam registros de entregas (data, conversa, o que mudou, arquivos, testes, resultado, pendências) e abrem itens de **Pedido de decisão** quando necessário.
- **Consequências:** evita sobrescrita de regras arquiteturais por conversas paralelas e mantém rastreabilidade das alterações entre sessões.

## DEC-002 — Ordem de prioridades técnicas pós-auditoria
- **Status:** Aceita (2026-12-06)
- **Contexto:** após a auditoria arquitetural e a crítica de UX da tela *Despesas* (`.impeccable/critique/2026-12-07T02-21-26Z__src-components-cycleexpenses-tsx.md`), havia frentes concorrentes (documentação, UX P1, sync offline, higiene/performance e automação Android).
- **Decisão:** seguir a ordem:
  1. Documentação base e alinhamento de `docs/`, `AGENTS.md`, `roadmap.md` e `README.md`.
  2. Pacote restante de melhorias **UX P1** da tela *Despesas* (F3, F6, F7, F8, F9 complementar, F24 complementar, F25, F1 conforme `DEC-004` e itens de UI restantes de F4 sem defaults automáticos conforme `DEC-005`).
  3. Blindagem da sincronização offline na nuvem (`useCloudAuth.ts` / `cloudSync.ts`, ver `DEC-003`).
  4. Estabilização complementar: confirmar com teste a hipótese `D7` (grupos hardcoded em `cycleOverview.ts` / `cyclePlanning.ts`), corrigir o erro de lint em `tailwind.config.ts:114` e aplicar *code-splitting* no bundle (~802 kB).
  5. Automação Android (MacroDroid + `pending_expenses` + Edge Function no Supabase).
- **Consequências:** melhora imediata na experiência diária de lançamento antes da blindagem de rede e da automação backend.

## DEC-003 — Blindagem de sincronização offline com pendência persistida (`dirty`)
- **Status:** Aceita e implementada (2026-12-07, branch `fix/offline-sync-and-type-hardening`)
- **Contexto:** anteriormente, se o push debounced em `useCloudAuth.ts` falhasse offline e o usuário fechasse/reabrisse a aba, a re-hidratação da nuvem sobrescrevia o `localStorage` local.
- **Decisão:**
  - Persistir pendência offline em `localStorage` (`dindin-cloud-dirty-v1`, vinculada a `userId` e preservando o `baseUpdatedAt` original da primeira falha).
  - Ao recuperar rede (`online`), retornar à aba/foco ou reabrir o app autenticado com pendência do mesmo usuário, tentar enviar as alterações locais com controle otimista antes de hidratar da nuvem.
  - Em caso de conflito real com outro dispositivo, guardar cópia de contingência em `dindin-cloud-conflict-backup-v1`, aplicar a versão mais recente da nuvem e avisar o usuário.
  - Limpar a pendência no logout ou troca de conta (`clearLocalFinanceSession`).
- **Consequências:** elimina a perda silenciosa de lançamentos offline no celular sem introduzir fila complexa ou alterações no schema do Supabase.

## DEC-004 — Cores dos grupos e desacoplamento semântico das barras de progresso (`F1`)
- **Status:** Aceita (2026-12-06)
- **Contexto:** `Gastos diários` usa `red` (`--destructive`) e `Casa` usa `amber` (`--warning`) mesmo saudáveis, gerando alarme falso e conflito visual com alertas de meta.
- **Decisão:**
  - **Manter as 9 cores no schema Zod** (`groupColorSchema` em `src/lib/expenseDomain.ts`) para preservar 100% de retrocompatibilidade com backups v3 e dados existentes.
  - **Alterar o padrão de `diarias`** em `defaultBudgetGroups()` de `'red'` para `'emerald'`.
  - **Migrar contas existentes na carga inicial** de `diarias.color === 'red'` para `'emerald'` de forma **idempotente e única** (protegida por flag local one-shot, ex.: `dindin-migrated-diarias-color-v1`, para não impedir o usuário de escolher outra cor manualmente em *Configurações* depois).
  - **Desacoplar as barras de progresso da cor do grupo:** barras saudáveis devem usar a cor primária/semântica saudável, reservando `--warning` (atenção) e `--destructive` (estouro > 100%) exclusivamente para alertas de meta.
- **Consequências:** elimina o alarme falso tanto para contas novas quanto existentes sem quebrar backups nem travar personalizações futuras.

## DEC-005 — Classificação explícita em *Nova despesa* sem defaults automáticos (`F4`)
- **Status:** Aceita (2026-12-06)
- **Contexto:** a crítica de UX sugeriu preencher automaticamente a última categoria e forma de pagamento usada no grupo.
- **Decisão:** **não** pré-preencher categoria nem forma de pagamento em *Nova despesa*; exigir escolha explícita em todo lançamento.
- **Consequências:** reduz risco de despesas registradas com classificação errada por distração e evita adicionar estado extra de preferência local/nuvem.

## DEC-006 — Seleção de natureza em *Nova despesa* compatível com `allowedNatures` (`F5`)
- **Status:** Aceita (2026-12-06)
- **Contexto:** quando o usuário abria *Nova despesa* a partir do grupo padrão `diarias` (que só aceita `avulso`), o seletor de tipo (`Avulsa | Recorrente | Parcelada`) ficava oculto. O commit `847b791` passou a exibir o controle segmentado sempre que houver mais de uma natureza aceita entre os grupos ativos.
- **Decisão:** validar e adotar o comportamento implementado em `src/components/CycleExpenseDialog.tsx` (`847b791`): listar apenas naturezas aceitas por pelo menos um grupo ativo (`orderedGroups.some(g => g.allowedNatures.includes(value))`) e, ao selecionar uma natureza incompatível com o grupo atual, trocar automaticamente para o primeiro grupo compatível.
- **Consequências:** mantém a integridade da regra `allowedNatures` sem esconder recorrências e parcelamentos no fluxo principal de lançamento.

## DEC-007 — Fila oficial de tarefas (`docs/TASKS.md`) e divisão de responsabilidades com skills
- **Status:** Aceita (2026-12-07)
- **Contexto:** com conversas especializadas atuando no mesmo repositório (**Arquitetura**, **Frontend** e **Backend**), faltava um mecanismo formal para direcionar tarefas com escopo, dependências e critérios de aceitação sem invadir o papel técnico das skills especializadas.
- **Decisão:**
  - Criar `docs/TASKS.md` como fila oficial de coordenação e acompanhamento do projeto.
  - A conversa **Arquitetura** define objetivo, escopo, responsável, branch base esperada, dependências e critérios de aceitação (e não implementa código de produto).
  - Tarefas de **Frontend** são executadas com a skill **Impeccable**; tarefas de **Backend** são executadas com a skill **Ponytail**. As skills orientam a abordagem técnica e a qualidade.
  - Tarefas que cruzem Frontend e Backend devem ser decompostas em subtarefas com contratos e dependências explícitos.
  - **Governança de escrita:** apenas a **Arquitetura** cria/edita escopo e critérios em `docs/TASKS.md`; executores atualizam apenas `Status`, `Branch/PR` e linha resumida `Validação`, registrando o relatório completo em `docs/CHANGELOG-AGENTES.md`.
  - Nenhuma tarefa inicia sem aprovação do usuário e nenhuma é concluída sem passar nas validações obrigatórias (`npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados, `npm test` e `npm run build`).
- **Consequências:** separa planejamento/arquitetura de execução, evita conflitos no diretório local compartilhado e mantém rastreabilidade sem duplicar relatórios longos.

## DEC-008 — Rodada única de UX P2 da tela *Despesas* (`TASK-FE-003`), remoção do accordion (`F10`) e sem novas dependências (`F19`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** concluídos `TASK-BE-001` (PR #24) e `TASK-FE-001` (PR #25), todos os 11 itens P1 da crítica da tela *Despesas* foram entregues. Restam 14 achados P2 puramente de interface/acessibilidade (`F10`–`F19`, `F26`–`F29`), com zero impacto em domínio puro, persistência ou Supabase.
- **Decisão:**
  - Priorizar uma rodada única de **UX P2 da tela *Despesas*** (`TASK-FE-003`) **antes** do code-splitting (`TASK-FE-002`) e da Automação Android (`TASK-ARQ-001`), ajustando a ordem prática da `DEC-002`.
  - **F10 (Aprovado):** remover o accordion redundante *Metas por grupo* em `CycleOverview.tsx`, passando a exibir o percentual (`%`) da meta e o valor restante diretamente no cabeçalho de cada grupo em `CycleExpenses.tsx`.
  - **F19 (Restrição técnica):** implementar ajuda contextual de *Saldo vs Limite* e papel da *Data* usando disclosure/dialog leve com os primitives já presentes no projeto — **sem** instalar novas dependências (ex.: `@radix-ui/react-popover`).
  - **F16 (Restrição de domínio):** o seletor de ciclos formatados que substitui `<input type="month">` deve respeitar o `startDay` configurável (`cycleIdForMonth(yearMonth, startDay)`) sem restringir ciclos válidos nem mover ocorrências pela data da compra.
- **Consequências:** fecha o polimento principal da tela mais usada do app em uma entrega coesa, mantendo o `package.json` enxuto e as regras financeiras intactas.

## DEC-009 — Sequência de crítica e polimento de UX nas abas *Planejamento* e *Configurações* antes do code-splitting
- **Status:** Aceita (2026-12-07)
- **Contexto:** após o fechamento completo de UX P1 e P2 da tela *Despesas* (PRs #22, #24, #25 e #26), o usuário decidiu levar o mesmo padrão visual, ergonômico e de acessibilidade às demais abas do app antes de executar o *code-splitting* (`TASK-FE-002`) e a Automação Android (`TASK-ARQ-001`).
- **Decisão:**
  - Executar primeiro a fase de **crítica/diagnóstico (somente leitura, sem alteração de código)** com a skill **Impeccable** em sequência:
    1. `TASK-FE-004` — Aba **Planejamento** (`src/components/CyclePlanningSection.tsx`).
    2. `TASK-FE-005` — Aba **Configurações** (`src/components/SettingsSection.tsx`, `src/components/BackupControls.tsx`).
  - Cada crítica gera relatório em `.impeccable/critique/` e registro em `docs/CHANGELOG-AGENTES.md`.
  - A **Arquitetura** tria os achados (separando melhorias puramente de UI de itens que tocam regras de negócio ou persistência — ex.: salário único, rendas extras, Salvar/Cancelar local, `startDay` atômico, `allowedNatures` e backups v1/v2/v3) antes de abrir tarefas de implementação.
  - `TASK-FE-002` (code-splitting) e `TASK-ARQ-001` (Automação Android) seguem imediatamente após o fechamento das abas *Planejamento* e *Configurações*.
- **Consequências:** garante consistência de ponta a ponta nas 3 abas do DinDin Flow com a mesma disciplina arquitetural que funcionou na tela *Despesas*.

## DEC-010 — Triagem de *Planejamento* (`TASK-FE-006`: `F1`–`F13` em UI pura, persistência em `%` e execução antes de `TASK-FE-005`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** a crítica diagnóstica `TASK-FE-004` (`.impeccable/critique/2026-12-07T05-53-38Z__src-components-cycleplanningsection-tsx.md`) obteve score `26/40` com 13 achados (`5 P1`, `5 P2`, `3 P3`), todos solucionáveis em UI pura sem mexer no domínio puro ou persistência.
- **Decisão:**
  - Publicar **`TASK-FE-006`** agrupando todos os 13 achados (`F1`–`F13`) em uma entrega única na aba *Planejamento*, executada **antes** da crítica de *Configurações* (`TASK-FE-005`) para fechar a aba *Planejamento* por completo.
  - **`F12` estritamente em UI:** estabilizar dízimas no input `R$` mantendo o valor digitado em foco até `onBlur`, preservando integralmente a persistência em percentuais (`CyclePlanning.distribution`) e a compatibilidade de backups v2/v3.
  - **`F3` respeitando `AGENTS.md`:** não adicionar texto fixo *"Alterações não salvas"* nos cards; confirmar/alertar apenas ao tentar trocar de aba/ciclo com rascunho modificado e orientar salvar o salário antes de aumentar a meta quando o rascunho do salário for maior.
  - **`F2` coerente com *Despesas*:** proteger exclusão de renda extra preferencialmente via `toast` com botão **Desfazer** (5s), sem modal bloqueante desnecessário.
  - Manter zero novas dependências no `package.json` e zero alterações em `src/lib/cyclePlanning.ts` ou `useCloudAuth.ts`.
- **Consequências:** fecha o polimento completo da aba *Planejamento* preservando todas as regras financeiras e contratos de persistência.

## DEC-011 — Triagem de *Configurações* (`TASK-FE-007`: `F1`–`F18`, `sessionStorage` pós-reload sem `setState` prévio e `F15` em UI pura)
- **Status:** Aceita (2026-12-07)
- **Contexto:** a crítica diagnóstica `TASK-FE-005` (`.impeccable/critique/2026-12-07T14-43-26Z__src-components-settingssection-tsx.md`) obteve score `24/40` com 18 achados (`1 P0`, `6 P1`, `8 P2`, `3 P3`), destacando `F1` (P0: troca de `startDay` sem confirmação perdendo toast e aba no reload), `F13` (toast cortado no reload de backup) e `F15` (`Cartão de débito` exibindo `Ativo · Outros`).
- **Decisão:**
  - Publicar **`TASK-FE-007`** agrupando todos os 18 achados (`F1`–`F18`) em uma entrega única na aba *Configurações*, fechando as 3 abas principais antes do *code-splitting* (`TASK-FE-002`).
  - **`F1` (P0) e `F13` (orquestração pós-reload):** exigir diálogo de confirmação detalhado antes de `applyCycleStartDayChange` (`onChangeCycleStartDay`) e adotar chave efêmera única em **`sessionStorage`** (`dindin-post-reload-notice-v1` com `{ message: string; tab?: 'settings' }`), gravada logo antes do `window.location.reload()` em `useFinancialCycles.ts` e `BackupControls.tsx` e consumida/removida na inicialização de `Index.tsx`. **Invariante mantido:** nunca disparar `setState` antes de `window.location.reload()` após alterar chaves financeiras no `localStorage`.
  - **`F15` estritamente em UI pura:** preservar `paymentMethodSchema` (`'cartao_credito' | 'pix' | 'dinheiro' | 'outros'`) sem alterar schema ou backups v3; ocultar o sufixo redundante `· Outros` na lista de *Configurações* quando `type === 'outros'`.
  - Manter intactos `applyCycleStartDayChange`, `applyBackup`, bloqueios de `allowedNatures` com histórico, `Gastos diários` obrigatório, `useCloudAuth.ts` e zero novas dependências no `package.json`.
- **Consequências:** elimina o P0 de segurança/confiança na alteração de ciclo, preserva 100% da retrocompatibilidade de backups v1/v2/v3 e conclui o polimento das 3 abas do app.

## DEC-012 — Importação de Fatura/Extrato CSV (foco Banco Inter) + Revisão/De-Para em lote (`TASK-BE-003` + `TASK-FE-008`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** concluído o polimento das 3 abas principais, o usuário decidiu priorizar a importação de arquivos CSV bancários (banco principal: **Inter**, cobrindo fatura de cartão e extrato de conta corrente) com tela de revisão/de-para antes de `TASK-FE-002` (*code-splitting*) e `TASK-ARQ-001` (Automação Android), permitindo testes práticos com dados reais.
- **Decisão:**
  - **Priorização e decomposição:** publicar `TASK-BE-003` (Backend · `ponytail`) e `TASK-FE-008` (Frontend · `impeccable`) no topo da fila ativa, à frente de `TASK-FE-002` e `TASK-ARQ-001`.
  - **Formato v1:** apenas **CSV** (UTF-8 com/sem BOM e fallback Windows-1252, separador `;` ou `,`), cobrindo **fatura de cartão de crédito** e **extrato de conta corrente** com suporte explícito às variações do **Banco Inter** (metadados no topo do extrato, `Data Lançamento;Histórico;Descrição;Valor;Saldo`, coluna `Tipo` na fatura com `Parcela X/Y`, espaços NBSP em `R$`) e demais bancos brasileiros comuns — sem adicionar novas dependências ao `package.json`.
  - **Destino e não duplicação:** no topo da revisão o usuário escolhe o **Ciclo de destino** (padrão = ciclo aberto; data da compra nunca move o lançamento de ciclo) e a **Forma de pagamento padrão do arquivo** (ajustável linha a linha). Entradas/créditos, estornos e pagamentos de fatura são filtrados por padrão e exibidos mediante toggle *"Mostrar ignorados"*.
  - **Parcelamentos `X/Y`:** quando detectada parcela `X/Y` (na descrição ou na coluna `Tipo`), a revisão oferece por item a escolha entre **Avulsa (só este ciclo — padrão seguro)** ou **Parcelado a partir de `X/Y`** (criando compromisso via `addCommitment` com `firstInstallment = X`, `totalInstallments = Y` e materializando o ciclo destino com `origin: 'importacao'`).
  - **De-para pelo histórico real (sem chave extra no `localStorage`):** sugerir Grupo e Categoria apenas a partir da última ocorrência já salva pelo usuário com mesma descrição normalizada (validando que grupo e categoria continuam ativos). Itens sem histórico ficam vazios para escolha explícita; o botão de importar bloqueia enquanto houver itens selecionados sem grupo, categoria ou forma de pagamento.
  - **Possíveis duplicatas:** comparar cada item com `domain.cycles[targetCycleId]` por **(valor + data civil)** ou **(valor + descrição normalizada)**, cobrindo parcelas já materializadas. Suspeitas vêm desmarcadas com badge **`Possível duplicata`**, podendo ser marcadas manualmente.
  - **Contrato desacoplado e atômico:** toda gravação ocorre em lote atômico (`importExpensesBatch` com `origin: 'importacao'`, já previsto em `expenseOccurrenceSchema`), usando um modelo de candidatos desacoplado do CSV para ser reaproveitado na futura Caixa de Entrada do MacroDroid (`origin: 'notificacao'`).
- **Consequências:** habilita carga rápida e auditável de faturas/extratos reais preservando 100% das regras financeiras, backups v3 e sincronização Supabase, além de antecipar a fundação de revisão da Automação Android.

## DEC-013 — Classificação bidirecional `Avulsa | Recorrente | Parcelada` e acesso a todos os grupos ativos na Importação CSV (`TASK-BE-004` + `TASK-FE-009`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** no teste prático com o CSV real do Banco Inter, constatou-se que na revisão do CSV não era possível classificar despesas no grupo *Gastos fixos* (ausência de `mode: 'recorrente'` em `importExpensesBatch`) nem no grupo *Parcelados* quando o arquivo não trazia `X/Y` detectado automaticamente (o dropdown de Grupo filtrava apenas grupos compatíveis com `avulso`).
- **Decisão:**
  - **Backend (`TASK-BE-004`):** estender `ImportExpenseBatchItem` e `importExpensesBatch` (`src/lib/expenseDomain.ts`) para suportar também `mode: 'recorrente'` (com `dayOfMonth` 1..31), criando `RecurringDefinition` + ocorrência materializada no `targetCycleId` com `origin: 'importacao'` de forma atômica e idempotente; e retornar `suggestedNature?: ExpenseNature` em `buildImportCandidates` (`src/lib/csvStatementImport.ts`) a partir do histórico ativo.
  - **Frontend (`TASK-FE-009`):** estender a regra bidirecional de `DEC-006` à revisão do CSV — exibir **todos os grupos ativos** no dropdown de **Grupo** e exibir em **toda linha** o seletor `Avulsa | Recorrente | Parcelada` (filtrado pelas naturezas aceitas por ao menos um grupo ativo). Escolher um grupo que não aceita a natureza atual ajusta automaticamente para a primeira natureza aceita pelo grupo (e escolher uma natureza incompatível ajusta para o primeiro grupo compatível). Exibir campo editável *Dia do mês* (`1..31`, default = dia da compra) quando `Recorrente`, e campos editáveis *Parcela atual* e *Total de parcelas* (pré-preenchidos por `detectedInstallment` quando houver, ou editáveis manualmente) quando `Parcelada`, respeitando `type="text" inputMode="numeric"` (`AGENTS.md`).
- **Consequências:** permite classificar qualquer despesa importada em *Gastos fixos*, *Parcelados* ou qualquer grupo customizado sem violar `allowedNatures` nem a integridade dos compromissos futuros.

## DEC-014 — Edição de grupo de despesas, destino individual das rendas extras, meta de investimento em `% ↔ R$` e conferência opcional de fechamento (`TASK-BE-005` + `TASK-FE-010`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** durante o uso real com dados de novembro, surgiram 4 melhorias diretas de produto que tocam o domínio financeiro e a aba *Planejamento*: (1) alterar o grupo de uma despesa já lançada; (2) direcionar rendas extras para o saldo disponível ou para a meta de investimentos; (3) informar a meta de investimento em porcentagem do salário; e (4) conferir o saldo real da conta no fim do ciclo contra o esperado no app, de forma opcional e oculta por padrão.
- **Decisão:**
  - **1. Alterar grupo de despesas (`expenseDomain.ts` + UI):**
    - Despesas **avulsas** (`updateManualExpense`): aceitar `group?: string` para qualquer grupo ativo que aceite `'avulso'`.
    - **Recorrências e parcelamentos** (`updateCommitmentFromCycle`): aceitar `group?: string` apenas no escopo **"este ciclo e os próximos"** (para grupos ativos que aceitem a natureza do compromisso), criando/atualizando revisão a partir de `fromCycleId` (preservando ciclos anteriores no grupo antigo!) e atualizando `occurrence.group` em todas as ocorrências materializadas `>= fromCycleId` (mantendo o invariante `definitionAtCycle(original, key).group === occurrence.group`). Em `saveBudgetGroup`, validar remoção de `allowedNatures` também contra revisões (`allDefinitionRecords(state)`).
  - **2. Destino individual por renda extra (`finance.ts`, `cyclePlanning.ts`, `cycleOverview.ts`):**
    - Adicionar campo opcional retrocompatível `destination?: 'balance' | 'investment'` em `ExtraIncome` (padrão `'balance'` quando omitido).
    - `investmentIncrement(plan)` passa a somar os valores das rendas extras com `destination === 'investment'`; `totalInvestmentGoal(plan) = investmentBaseGoal + investmentIncrement(plan)`.
    - `mainExpenseGoal = plannedSalary - investmentBaseGoal` permanece **inalterado** (rendas extras nunca inflam o limite de despesas).
    - Em `computeCycleOverview`: `income` inclui todas as rendas extras, e `balanceAfterReserve = income - expenses - totalInvestmentGoal` garante que rendas extras direcionadas a investimentos aumentam a meta de investimento sem inflar o saldo livre para gastar.
  - **3. Meta de investimento em `% ↔ R$` (UI pura em `CyclePlanningSection.tsx`):**
    - Exibir campos sincronizados bidirecionalmente `% do salário` ↔ `Valor em R$`, mantendo a persistência em `investmentBaseGoal` (`R$`) sem alterar schema nem backups v2/v3.
  - **4. Conferência de fechamento de ciclo (opcional / oculta por padrão):**
    - Adicionar campo opcional `actualClosingBalance?: number` em `CyclePlanning` (`>= 0`, **nunca copiado** em `copyConfigFrom`, 100% retrocompatível com backups v2/v3) + `setActualClosingBalance(plan, value)`.
    - Em `computeCycleOverview`: expor `expectedClosingBalance = roundMoney(income - expenses - planning.investedAmount)`, `actualClosingBalance` e `closingBalanceDiff = actualClosingBalance !== undefined ? roundMoney(actualClosingBalance - expectedClosingBalance) : null`.
    - Visibilidade controlada por flag local em `localStorage` (`dindin-feature-closing-check-v1`, **desligada por padrão**), ativável via toggle discreto em **Configurações → Recursos avançados** (`Switch`: *"Conferência de fechamento de ciclo"*). Quando desligada, não altera em nada a experiência de outros usuários.
- **Consequências:** amplia o poder de planejamento e auditoria pessoal mantendo 100% de retrocompatibilidade com backups v1/v2/v3, sincronização Supabase e experiência limpa para usuários padrão.

## DEC-015 — Rendas extras destinadas ao *Saldo do ciclo* compõem `mainExpenseGoal` e a distribuição proporcional (`TASK-BE-006` + `TASK-FE-011`)
- **Status:** Aceita (2026-12-07) — *atualiza a regra de `mainExpenseGoal` da `DEC-014`*
- **Contexto:** com a introdução do destino individual por renda extra na `DEC-014` (`'balance'` vs `'investment'`), manter `mainExpenseGoal = plannedSalary - investmentBaseGoal` gerava contradição visual: ao destinar uma renda extra para compor o saldo do ciclo e gastar parte dela, o card *Despesas vs. Limite* sinalizava estouro mesmo havendo saldo após reserva positivo.
- **Decisão (Modelo A):**
  - `mainExpenseGoal(plan)` passa a ser **`roundMoney(plan.plannedSalary + extraIncomeToBalanceTotal(plan) - plan.investmentBaseGoal)`**.
  - `computeSubgoals(plan)` continua distribuindo `mainExpenseGoal(plan)` proporcionalmente pelos `%` configurados em cada grupo (fechando com o residual em `Gastos diários` e atualizando automaticamente o ritmo diário/semanal).
  - Rendas extras com `destination: 'investment'` **não** entram em `mainExpenseGoal` (continuam somando apenas em `investmentIncrement` → `totalInvestmentGoal`).
  - A validação `investmentBaseGoal <= plannedSalary` permanece inalterada (a meta-base continua protegida contra eventual exclusão de renda extra).
  - Atualizar as explicações contextuais em `CyclePlanningSection.tsx` e `CycleOverview.tsx` para refletir exatamente a nova fórmula, garantindo coerência entre `Saldo após reserva`, `Limite principal` e `Distribuição`.
- **Consequências:** fecha todas as contas do ciclo no centavo (`expenseRemaining === balanceAfterReserve` quando o salário do ciclo está preenchido) e elimina alarmes falsos de estouro de meta. Quem não quiser liberar uma renda extra para gastos basta marcá-la como **Meta de investimentos**.

## DEC-016 — Filtro por natureza no relatório, status pago em recorrentes, destaque da última parcela e polimento do botão *Antecipar* (`TASK-BE-007` + `TASK-FE-012`)
- **Status:** Aceita (2026-12-07)
- **Contexto:** após a integração da `DEC-015` (PRs #36 e #37), surgiram 4 melhorias diretas de acompanhamento diário na aba *Despesas* e no *Relatório do ciclo*, priorizadas antes de `TASK-FE-002` (code-splitting), além do registro do campo de observação na importação CSV nos planos futuros (`roadmap.md`).
- **Decisão:**
  - **1. Filtro por natureza no relatório do ciclo (`cycleOverview.ts` + `CycleCategoryReportDialog.tsx`):**
    - Adicionar `nature?: ExpenseNature` (`'avulso' | 'recorrente' | 'parcelado'`) em `CategoryBreakdownFilter` e aplicá-lo em `computeCycleReport` (tanto no ciclo atual quanto no anterior) e no drill-down de lançamentos do relatório, combinável com os filtros de Grupo e Forma de pagamento.
  - **2. Status pago / não pago em despesas recorrentes (`expenseDomain.ts` + `CycleExpenses.tsx`):**
    - Adicionar campo opcional retrocompatível `paid?: boolean` em `expenseOccurrenceSchema`, aceito **exclusivamente** quando `nature === 'recorrente'` (validado no `superRefine` para manter o contrato limpo e 100% compatível com backups v1/v2/v3 antigos sem `paid`).
    - **Semântica financeira (checklist operacional):** marcar como paga ou não paga serve apenas para acompanhamento visual do que já foi quitado no ciclo — **não** altera totais de despesas, submetas, saldo disponível nem a conferência de fechamento.
    - **Estado inicial:** recorrentes importadas via CSV (`importExpensesBatch` com `mode: 'recorrente'` e `origin: 'importacao'`) nascem automaticamente marcadas como **`paid: true`** (pois já constam na fatura/extrato); recorrentes criadas manualmente ou materializadas em ciclos futuros começam não pagas (`paid` omitido/`false`).
    - Exportar função pura `setRecurringOccurrencePaid(state, cycleId, occurrenceId, paid)` e garantir preservação de `paid` em edições (`updateCommitmentOccurrenceInCycle`, `updateCommitmentFromCycle`, `correctCommitmentOccurrence`), geração idempotente e migração de `startDay`.
  - **3. Destaque visual da última parcela (`CycleExpenses.tsx`):**
    - Em compras parceladas (`item.nature === 'parcelado'`, `item.installment.total > 1` e `item.installment.number === item.installment.total`), exibir destaque visual imediato (ex.: badge semântica positiva **`Última parcela`**), sem marcar quitações avulsas `1/1`.
  - **4. Polimento do botão *Antecipar* (`CycleExpenses.tsx`):**
    - Substituir o botão largo `outline` com rótulo *"Antecipar"* por um botão de ícone discreto (`FastForward`, `variant="ghost"`, `size="icon"`, `h-11 w-11`) no mesmo padrão visual dos botões de Editar e Excluir, com tooltip e `aria-label` descritivos.
- **Consequências:** facilita auditoria rápida por tipo de gasto no relatório, acompanhamento de contas fixas pagas no mês e leitura limpa das parcelas sem alterar fórmulas financeiras nem quebrar backups existentes.

## DEC-017 — Absorção opcional de estouros de outros grupos em `Gastos diários` (`TASK-BE-008` + `TASK-FE-013`)
- **Status:** Aceita (2026-12-08)
- **Contexto:** quando um grupo orçamentário excede sua submeta (por exemplo, imprevisto no *Carro*), o *Saldo disponível* e o *Limite principal* já descontam o excesso, mas *Ritmo · Gastos diários* e o card *Gastos diários* continuam exibindo o limite originalmente planejado — podendo induzir o usuário a gastar toda a verba de diários e comprometer a meta de investimento no fim do ciclo.
- **Decisão:**
  - **1. Preferência opcional em *Configurações → Recursos avançados*:** controlada pela chave local `dindin-feature-diarias-overrun-v1` no `localStorage` (**desligada por padrão**, sem alterar schema, backups v1/v2/v3 nem sincronização Supabase), seguindo exatamente o padrão da *Conferência de fechamento* (`DEC-014`).
  - **2. Cálculo dinâmico em tempo real (`computeCycleOverview` em `src/lib/cycleOverview.ts`):**
    - Nunca reescreve os percentuais salvos em *Planejamento* (preserva o plano original como referência e para cópia no próximo ciclo; reverte na hora ao corrigir/excluir despesas).
    - **Regra conservadora (assimétrica):** calcula `otherGroupsOverrun = roundMoney(Σ max(0, spent_g − goal_g))` para todo grupo `g !== 'diarias'` (incluindo gastos em grupos com meta `0%`). Sobras em outros grupos **não** aumentam `Gastos diários` (evitando falsa folga antes do vencimento de contas fixas/parcelas).
    - Estender `computeCycleOverview(plan, domain, today = new Date(), options?: { absorbOverrunInDiarias?: boolean })` de forma retrocompatível (padrão `false`), expondo:
      - `otherGroupsOverrun`: soma total dos estouros dos demais grupos (`>= 0`).
      - `diariasOverrunDiscount`: valor efetivamente descontado de `Gastos diários` (`options?.absorbOverrunInDiarias && subgoals.diarias.amount > 0 ? otherGroupsOverrun : 0`).
      - `effectiveDiariasGoal`: `roundMoney(Math.max(0, subgoals.diarias.amount - diariasOverrunDiscount))`.
    - Calcular `pace` com `getCyclePace(plan.cycleId, subgoals.diarias.amount, roundMoney(groupTotals.diarias + diariasOverrunDiscount), today)`: assim `pace.remaining === roundMoney(subgoals.diarias.amount - diariasOverrunDiscount - groupTotals.diarias)`, `pace.daily`/`pace.weekly` reduzem até `R$ 0,00` e `pace.hasGoal` permanece `true` mesmo quando o estouro excede 100% da meta de diários (evitando falso estado *"Sem meta definida"*).
  - **3. Transparência consistente na aba *Despesas* (`CycleOverview.tsx` e `CycleExpenses.tsx`):**
    - Quando o toggle está ativo **e** `diariasOverrunDiscount > 0`, tanto o card **Ritmo · Gastos diários** quanto o card do grupo **Gastos diários** refletem o limite/restante ajustado e exibem uma nota discreta explicando quanto foi descontado por estouros em outros grupos (mantendo referência ao valor planejado).
    - Quando o toggle está desligado ou `otherGroupsOverrun === 0`, nada muda visualmente na aba *Despesas*.
- **Consequências:** protege a meta de investimento do ciclo sem corromper o planejamento salvo e sem impactar usuários que preferirem acompanhar cada grupo de forma isolada.

## DEC-018 — Divisão percentual por renda extra e média semanal de `Gastos diários` em *Planejamento* (`TASK-BE-009` + `TASK-FE-014`)
- **Status:** Aceita (2026-12-09) — *estende `DEC-014` e `DEC-015` com 100% de retrocompatibilidade*
- **Contexto:** no uso real das rendas extras, nem sempre o usuário quer destinar 100% para o orçamento de gastos ou 100% para investimentos — muitas vezes deseja dividir uma renda extra em proporções específicas (ex.: 70% orçamento de gastos / 30% investimentos). Além disso, o card *Média prevista em Gastos diários* na aba *Planejamento* exibia apenas a média por dia, faltando a referência semanal.
- **Decisão:**
  - **1. Divisão percentual individual por renda extra (`src/types/finance.ts`, `src/lib/cyclePlanning.ts`):**
    - Adicionar campo opcional retrocompatível `investmentPercent?: number` (`0` a `100`, arredondado com `roundMoney`) em `ExtraIncome`.
    - Exportar função pura centralizada `extraIncomeSplit(item: ExtraIncome): { balanceAmount: number; investmentAmount: number; investmentPercent: number; balancePercent: number }`:
      - `investmentPercent`: se `item.investmentPercent !== undefined`, usa esse valor; caso contrário, se `item.destination === 'investment'`, equivale a `100`, senão `0`.
      - `investmentAmount = roundMoney((item.amount * investmentPercent) / 100)`.
      - `balanceAmount = roundMoney(item.amount - investmentAmount)` *(residual exato em centavos, garantindo `balanceAmount + investmentAmount === item.amount` sem perda de centavo)*.
    - Atualizar `extraIncomeToBalanceTotal(plan)` (soma `balanceAmount`) e `investmentIncrement(plan)` (soma `investmentAmount`), propagando automaticamente para `mainExpenseGoal`, `computeSubgoals`, `totalInvestmentGoal`, `computeCycleOverview` e `pace`.
    - Em `addExtraIncome` e `updateExtraIncome`, aceitar `investmentPercent?: number` (validando `0..100`) e manter `destination` coerente nos extremos (`0%` → `'balance'` sem `investmentPercent`; `100%` → `'investment'` sem `investmentPercent`; `0 < pct < 100` → grava `investmentPercent` e omite/normaliza `destination`). Validar `investmentPercent` em `parsePlan`, preservando 100% de retrocompatibilidade com backups v1/v2/v3 antigos sem esse campo.
  - **2. Interface de divisão no modal *Nova / Editar renda extra* (`src/components/CyclePlanningSection.tsx`):**
    - Oferecer **3 modos rápidos**: **`100% Orçamento de gastos`** *(padrão)*, **`100% Investimentos`** e **`Dividir (%)`**.
    - Quando selecionado **`Dividir (%)`**, exibir dois campos sincronizados em `%` (**`% para gastos`** ↔ **`% para investimento`**, somando sempre `100%`) e preview em tempo real em `R$` de cada destino (usando `extraIncomeSplit`).
    - Na lista de rendas extras do card *Renda do ciclo*, manter o visual limpo para `100% gastos`, badge `→ Investimento` para `100% investimento` e exibir badge compacta para itens divididos (ex.: `70% gastos · 30% invest.`), preservando `investmentPercent` no *Desfazer*.
  - **3. Média semanal prevista em *Planejamento* (`src/components/CyclePlanningSection.tsx`):**
    - No card *Média prevista em Gastos diários* (rodapé do *Resumo do fluxo da renda*), exibir junto ao valor `/ dia` também a média semanal prevista (`roundMoney(dailyAvg * Math.min(7, totalDays))` `/ semana`), com formatação tabular limpa em mobile e desktop.
- **Consequências:** permite fracionar qualquer renda extra entre orçamento e investimento com precisão no centavo, sem quebrar dados antigos nem sobrecarregar o cadastro rápido de 1 clique, e melhora a previsibilidade semanal no planejamento do ciclo.

---

## Pendências Técnicas em Monitoramento (Sem Decisão de Mudança Ainda)

- **Bundle inicial:** `dist/assets/index-*.js` com ~876 kB (agendado em `TASK-FE-002`, após `TASK-FE-014`).
- *(Resolvidas em 2026-12-07: 10 erros de `tsconfig.app.json` e prova de `D7` no PR #23; erro de lint em `tailwind.config.ts` resolvido em `TASK-BE-002` / PR #27.)*
