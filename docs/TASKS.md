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

### `TASK-BE-003` — Motor puro de importação CSV (Banco Inter + padrão BR), de-para por histórico, deduplicação e lote atômico (`DEC-012`)
- **Responsável:** Backend *(skill: `ponytail`)*
- **Status:** `Concluída`
- **Dependências:** nenhuma
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-006`, `DEC-012` + regras de ciclos civis locais, `allowedNatures` e integridade de domínio em `AGENTS.md`
- **Objetivo:** criar o módulo puro de parsing/classificação/deduplicação de CSV bancário (fatura de cartão e extrato de conta, com cobertura explícita do **Banco Inter**) e a gravação atômica em lote em `src/lib/expenseDomain.ts`, com modelo de candidatos desacoplado para futuro reuso na Caixa de Entrada do MacroDroid.
- **Escopo e contrato:**
  - **Criar `src/lib/csvStatementImport.ts` (zero novas dependências):**
    - `decodeCsvBytes(buffer: ArrayBuffer | Uint8Array): string`: tenta UTF-8 (`fatal: true`) removendo BOM `\uFEFF` e faz fallback para `windows-1252`.
    - `parseBankCsvStatement(text: string, mode?: 'auto' | 'fatura' | 'extrato')`:
      - Detecta separador (`;` ou `,`), respeita aspas escapadas e localiza automaticamente a linha de cabeçalho ignorando metadados iniciais (ex.: topo do extrato do **Banco Inter**: `Extrato Conta Corrente`, `Conta`, `Período`, `Saldo`).
      - Reconhece colunas brasileiras comuns e do **Banco Inter**: fatura (`Data`, `Lançamento`/`Descrição`, `Categoria`, `Tipo`, `Valor`) e extrato (`Data Lançamento`, `Histórico`, `Descrição`, `Valor`, `Saldo`). No extrato do Inter, preservar contexto de `Histórico` + `Descrição` para descrição legível e filtros.
      - Converte datas (`DD/MM/AAAA`, `DD/MM/AA`, `AAAA-MM-DD`) estritamente para data civil local `YYYY-MM-DD` (nunca `Date` UTC).
      - Normaliza valores monetários BR (`R$ 1.234,56`, espaços NBSP `\u00A0`, `-R$ 50,00`, `R$ -50,00`, `-50,00`, `50.00`).
      - Separa linhas ignoradas com `ignoredReason` explícito (`pagamento_fatura`, `estorno`, `entrada_credito`, `valor_zerado`), cobrindo termos reais do Inter/bancos BR (`pagamento de fatura`, `pagto fatura`, `pagamento recebido`, `estorno`, `crédito de`, `pix recebido`, `transferência recebida`, sinais positivos em extrato ou negativos em fatura).
      - Detecta parcelas `X/Y` tanto na descrição quanto na coluna `Tipo` (ex.: `Parcela 3/10`, `Parc 03/10`, `03/10` com `1 <= current <= total` e `total >= 2`), expondo `detectedInstallment?: { current: number; total: number }`.
    - `normalizeMerchantKey(description: string): string`: normalização determinística (sem acentos, minúscula, sem sufixo `X/Y` ou ruído numérico) para de-para e deduplicação.
    - `buildImportCandidates(parsedRows, domain, targetCycleId)`: retorna contrato desacoplado (`ImportCandidateItem[]`) enriquecido com:
      - **Sugestão do histórico real:** último lançamento salvo em `domain.cycles` com mesma `normalizeMerchantKey`, sugerindo `suggestedGroup` e `suggestedCategoryId` **apenas se ambos ainda estiverem ativos** nos catálogos (sem histórico → `undefined`; zero chave nova em `localStorage`).
      - **Detecção de possíveis duplicatas no `targetCycleId`:** compara contra `domain.cycles[targetCycleId]` por **(mesmo valor em centavos + mesma data civil)** ou **(mesmo valor em centavos + mesma descrição normalizada)**, cobrindo parcelas já materializadas; preenche `possibleDuplicate: boolean` e `duplicateHint?: string`.
  - **Estender `src/lib/expenseDomain.ts` (retrocompatível):**
    - Aceitar `origin?: 'manual' | 'importacao' | 'notificacao'` em `addManualExpense` (padrão `'manual'`).
    - Aceitar `firstInstallment?: number` (e `origin` para materialização inicial) em `addCommitment` (padrão `1` / `'manual'`), respeitando `1 <= firstInstallment <= totalInstallments`.
    - Exportar `importExpensesBatch(state, targetCycleId, items)` atômica: valida todos os itens antes de retornar o novo estado (se qualquer item falhar validação ou `allowedNatures`, lança erro e não altera o estado). Suporta cada item como:
      - `mode: 'avulso'` → cria ocorrência avulsa no `targetCycleId` com `origin: 'importacao'`.
      - `mode: 'parcelado'` → cria compromisso parcelado iniciando no `targetCycleId` com `firstInstallment` e `totalInstallments`, e já materializa a ocorrência correspondente no `targetCycleId` com `origin: 'importacao'` (respeitando `allowedNatures` do grupo e idempotência).
  - **Testes unitários em `src/lib/csvStatementImport.test.ts` (e `expenseDomain.test.ts` se necessário):**
    - Amostras realistas de **Fatura CSV do Inter** (com `Tipo = Parcela 3/10`, `Pagamento`, estorno, `R$` com NBSP e BOM) e **Extrato CSV do Inter** (metadados no topo, `Data Lançamento;Histórico;Descrição;Valor;Saldo`, Pix enviado/recebido, pagamento de fatura, Windows-1252).
    - De-para pelo histórico (ativo sugerido vs. inativo ignorado vs. sem histórico vazio).
    - Detecção de duplicatas (valor+data, valor+descrição normalizada, parcela já materializada).
    - Atomicidade de `importExpensesBatch` (lote misto avulso + parcelado `3/10` gerando ocorrência no ciclo destino com `origin: 'importacao'` e projeção `4/10` no ciclo seguinte; falha em 1 item não grava nenhum).
  - **Fora de escopo:** componentes React / telas de UI (ficam na `TASK-FE-008`), parser OFX e alterações em `useCloudAuth.ts`.
- **Critérios de aceitação:**
  - Parser cobre Fatura Inter, Extrato Inter e variações CSV brasileiras em UTF-8 e Windows-1252 sem dependências externas.
  - `importExpensesBatch` é 100% atômico, preserva integridade de backups v3 e `origin: 'importacao'`.
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` (com os novos testes passando) e `npm run build` passando.
- **Branch/PR:** `feat/csv-statement-import-engine` (PR aberto sobre `main`)
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (133/133), `npm run build` (ok, `820.98 kB`). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-008` — Tela/Modal de Importação CSV e Revisão/De-Para (`DEC-012`)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Concluída` *(aguardando aprovação do usuário para commit/PR)*
- **Dependências:** `TASK-BE-003`
- **Branch base esperada:** `main`
- **Decisões aplicáveis:** `DEC-004`, `DEC-006`, `DEC-012` + regras de UX/tokens semânticos em `AGENTS.md`
- **Objetivo:** oferecer um fluxo claro, rápido e sem atrito na aba **Despesas** para importar um arquivo `.csv` do banco (Inter e demais bancos BR), revisar cada lançamento, fazer o de-para (grupo, categoria, forma de pagamento, avulsa vs. parcelada `X/Y`) e confirmar a importação em lote.
- **Escopo:**
  - **Ponto de entrada em `src/components/CycleExpenses.tsx`:** botão **Importar CSV** na barra de ações (junto de *Relatório* e *Compromissos*), acessível (`>= 44×44px` no mobile, sem truncamento em `320px+`, desabilitado se `domain.readOnly`).
  - **Modal `src/components/CycleCsvImportDialog.tsx`** (consumindo `decodeCsvBytes`, `parseBankCsvStatement`, `buildImportCandidates` e `importExpensesBatch` da `TASK-BE-003`, estruturado de modo limpo para futuro reuso na Caixa de Entrada do MacroDroid):
    - **Seleção do arquivo:** input `.csv` (limite de segurança, ex.: 5 MB), leitura via `file.arrayBuffer()`, mensagem clara em caso de arquivo inválido/vazio e alternador **Fatura de cartão / Extrato bancário** (pré-selecionado pela detecção automática do parser).
    - **Cabeçalho do lote:**
      - **Ciclo de destino** usando `CycleMonthSelect` (padrão = ciclo atualmente aberto; nota discreta reforçando que a data da compra não muda o ciclo).
      - **Forma de pagamento padrão do arquivo** (seleção obrigatória aplicada às linhas do lote, com opção de sobrescrever individualmente se necessário).
      - Resumo legível de status (`X selecionados`, `Y possíveis duplicatas`, `Z sem categoria`, `W ignorados`) e toggle **Mostrar ignorados (W)** para conferência transparente de pagamentos de fatura/estornos/entradas.
    - **Lista de revisão e de-para (desktop + mobile `320px+`):**
      - Checkbox de seleção por item (possíveis duplicatas iniciam **desmarcadas** com badge **`Possível duplicata`** + dica do lançamento já existente).
      - Data civil, valor formatado (`tabular-nums`), descrição editável e badge discreta **`Do histórico`** quando grupo/categoria vierem sugeridos do histórico real.
      - Seletores acessíveis (`aria-label`) de **Grupo** (respeitando `allowedNatures` e compatibilidade com avulsa/parcelada conforme `DEC-006`) e **Categoria**.
      - Atalho prático de produtividade no lote: quando o usuário classifica uma linha e existem outras linhas com a **mesma descrição normalizada** ainda sem categoria no lote, oferecer ação rápida (ex.: botão/chip *"Aplicar às X iguais"*) para classificar em 1 toque.
      - Quando `detectedInstallment` (`X/Y`) existir: controle explícito **`Só este ciclo (Avulsa)`** *(padrão)* vs **`Parcelado (X/Y)`** (ajustando automaticamente para o primeiro grupo que aceite `'parcelado'`, coerente com `DEC-006`).
    - **Confirmação:**
      - Botão **`Importar X despesas`** desabilitado enquanto houver itens selecionados sem grupo, categoria ou forma de pagamento, indicando claramente quantos itens ainda precisam de classificação.
      - Ao confirmar: chama `domain.mutate(state => importExpensesBatch(state, targetCycleId, selectedItems))`, fecha o modal e exibe `toast.success` resumindo o que foi importado.
  - **Fora de escopo:** parser CSV / lógica de deduplicação (já entregues em `TASK-BE-003`), suporte a OFX, alterações em `useCloudAuth.ts` ou instalação de pacotes no `package.json`.
- **Critérios de aceitação:**
  - Fluxo completo validado em `1440×900`, `390×844` e `320×568` (claro e escuro), usando exclusivamente tokens semânticos e alvos `>= 44px` no mobile.
  - Teste prático funcional no navegador com arquivo CSV simulando Fatura e Extrato do Inter (duplicatas desmarcadas, ignorados visíveis no toggle, parcelado `X/Y` opcional, bloqueio sem categoria e gravação atômica).
  - `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npm test` e `npm run build` passando.
- **Branch/PR:** `feat/csv-statement-import-ui` *(PR pendente de aprovação do usuário)*
- **Validação:** `npx tsc -p tsconfig.app.json --noEmit` (0 erros), `npx eslint .` (0 erros, 3 warnings preexistentes), `npm test` (133/133), `npm run build` OK (`853.87 kB`) e verificação visual/funcional no navegador com CSV simulado de fatura e extrato do Banco Inter (`1440×900`, `390×844` e `320×568`, claro/escuro). Detalhes em `docs/CHANGELOG-AGENTES.md`.

---

### `TASK-FE-002` — Code-splitting do bundle inicial (~821 kB)
- **Responsável:** Frontend *(skill: `impeccable`)*
- **Status:** `Pronta` *(após `TASK-FE-008` — `DEC-012`)*
- **Dependências:** `TASK-FE-008`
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
