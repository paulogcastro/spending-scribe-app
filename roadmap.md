# Roadmap — DinDin Flow

> Última atualização: Dezembro/2026 (`main` pós-PRs #41 e #42; prioridades alinhadas em `docs/DECISIONS.md` — `DEC-002` e `DEC-008` a `DEC-018`).

## Concluído

### Fundação e Domínio por Ciclos
- [x] Fundação de ciclos financeiros como intervalos civis locais (`financialCycles.ts`) e períodos (`financialPeriods.ts`).
- [x] Planejamento por ciclo (`cyclePlanning.ts`): salário, rendas extras, meta de investimento e distribuição percentual/em reais com residual automático em `Gastos diários`.
- [x] Domínio independente de despesas (`expenseDomain.ts`): lançamentos avulsos, recorrências, parcelamentos, catálogos dinâmicos e backup v3 com validação e rollback.
- [x] Acompanhamento nativo do ciclo (`cycleOverview.ts`): saldo disponível, despesas vs. limite e ritmo diário/semanal.

### Evolução de Produto e Experiência (PRs #1 a #19)
- [x] Redesign visual completo e identidade **DinDin Flow** (modo claro/escuro, cards coloridos por grupo, responsividade mobile).
- [x] Navegação principal fixa e clara (segmented control centralizado no desktop + barra inferior fixa no celular: *Despesas*, *Planejamento*, *Configurações*).
- [x] Botão intuitivo **Baixar / Baixar app** (PWA) que se oculta automaticamente quando o app já está instalado.
- [x] Autenticação e sincronização multi-dispositivo com **Supabase** (e-mail/senha + Google OAuth, RLS por usuário, início limpo para contas novas).
- [x] Onboarding de boas-vindas + **Tour Guiado interativo** em 4 passos (exclusivo para novos usuários).
- [x] Grupos orçamentários 100% dinâmicos (criar, editar, reordenar, inativar, excluir se não usado e escolher por checkboxes quais tipos de gasto cada grupo aceita).
- [x] **Relatórios estratégicos por categoria e forma de pagamento** (comparativo vs. ciclo anterior, filtros por grupo/pagamento, aba por forma de pagamento e drill-down de lançamentos).
- [x] **Antecipação e quitação de parcelamentos** (com cálculo automático de economia/desconto e preservação do histórico).
- [x] Edição direta da **quantidade total de parcelas** no lançamento parcelado (preservando ciclos passados).
- [x] Botões explícitos **Salvar / Cancelar** nos cards de *Planejamento*, campo único **Salário do ciclo** e cadastro de **Renda extra** em modal com **Data do recebimento**.
- [x] **Ciclo financeiro configurável pelo usuário (dia 1 a 28)** no Onboarding e em Configurações, com migração atômica + rollback.
- [x] **Máscara automática `0,00`** estilo app bancário em todos os campos de valor (`CurrencyInput`) e campos editáveis sincronizados (**Valor total da compra** ↔ **Valor da parcela**) com ordem lógica em *Nova despesa*.

---

## Próximos Passos (Backlog Priorizado — ver `docs/DECISIONS.md`)

### 1. Melhorias de UX nas Abas Principais *(prioridade imediata — `DEC-002`, `DEC-008`, `DEC-009`)*
- [x] **Modal *Nova despesa* rápido e acessível (PR #22):** valor (avulsa) e descrição no topo, seletor `Tipo de despesa` sempre visível respeitando `allowedNatures` (`F5` / `DEC-006`), validação inline com foco (`F2`), `aria-label` nos selects do modal (`F24` parcial), `toast.success` ao salvar/editar (`F9` parcial) e abertura sem teclado automático no mobile.
- [x] **Pacote restante de UX P1 da tela *Despesas* (`TASK-BE-001` PR #24 + `TASK-FE-001` PR #25):** banner/CTA no estado sem planejamento (`F3`), FAB na zona do polegar no mobile (`F6`), rótulos claros para `Antecipar`/`Editar`/`Suspender`/`Encerrar` e antecipação direto no card (`F7`), contraste WCAG AA nos tokens HSL (`F8`), feedback + `Desfazer` (5s) ao excluir avulsa (`F9`), `aria-label` nos selects restantes (`F24`), correção de quebra de valor em `320px` (`F25`), `Salvar e lançar outra` + atalho `N` (`F4` respeitando `DEC-005`), e cor padrão `'emerald'` + migração one-shot + barras semânticas (`F1` / `DEC-004`).
- [x] **Pacote completo de UX P2 da tela *Despesas* (`TASK-FE-003` / PR #26 / `DEC-008`):** remoção do accordion duplicado `Metas por grupo` (`F10`), unificação de barras (`BudgetProgressBar`, `F11`), correção de truncamentos/alvos `44px` no mobile (`F12`, `F13`), sub-views em `CycleCommitments` + atalho `Atual` (`F14`), eliminação de formulário duplicado de parcelamento (`F15`), seletor real de ciclos (`CycleMonthSelect`, `F16`), escopo acessível em edição de parcelas (`F17`), refinamentos no relatório (`F18`, `F27`), ajuda contextual sem novas dependências (`F19`) e higiene tipográfica/viewport (`F26`, `F28`, `F29`).
- [x] **Crítica diagnóstica da aba *Planejamento* (`TASK-FE-004` / `DEC-009`):** auditoria dual-agent concluída (`26/40`, 13 achados `F1`–`F13`, todos em UI pura) e triada em `DEC-010`.
- [x] **Polimento completo da aba *Planejamento* (`TASK-FE-006` / PR #28 / `DEC-010`):** entregues `F1`–`F13` (cores `DEC-004`, `Desfazer` 5s em renda extra, proteção de rascunho/bloqueio cruzado, inputs `R$` sem spam de toast, layout `320px`, alvos `44px`, ARIA, estado vazio orientativo e `onBlur` em dízimas mantendo persistência em `%`) + ajuste pós-teste (`997b232`: alinhamento de investimento na web e badge **Aguardando registro**).
- [x] **Crítica diagnóstica da aba *Configurações* (`TASK-FE-005` / `DEC-009`):** auditoria dual-agent concluída (`24/40`, 18 achados `F1`–`F18`, `1 P0`) e triada em `DEC-011`.
- [x] **Polimento completo da aba *Configurações* (`TASK-FE-007` / PR #29 / `DEC-011`):** entregues `F1`–`F18` (confirmação + `dindin-post-reload-notice-v1` pós-reload sem `setState` prévio para `startDay` e backup, card `Gastos diários` calmo `DEC-004`, confirmação de exclusões, modais de grupo/catálogo, layout `320px`, previews de ícone/cor, copy simples de backup, acessibilidade e ocultação de `· Outros` em `F15`).

### 2. Importação de Fatura/Extrato CSV + Revisão/De-Para *(concluído — `DEC-012` / `DEC-013`)*
- [x] **Motor puro de importação CSV (`TASK-BE-003` / PR #30 — Backend):** parser UTF-8/Windows-1252 para Fatura e Extrato CSV (com foco no Banco Inter e padrão BR), filtros transparentes (pagamento de fatura, estorno, entradas), detecção de parcelas `X/Y`, de-para pelo histórico real do usuário, detecção de possíveis duplicatas no ciclo destino e gravação atômica em lote (`importExpensesBatch` com `origin: 'importacao'`).
- [x] **Tela de revisão e de-para (`TASK-FE-008` / PR #31 — Frontend):** modal de importação CSV na aba *Despesas* com ciclo de destino, forma de pagamento padrão do arquivo, toggle de ignorados, classificação rápida (*Aplicar às iguais*), opção Avulsa vs. Parcelado `X/Y` e validação antes de importar.
- [x] **Classificação completa `Avulsa | Recorrente | Parcelada` na revisão CSV (`TASK-BE-004` PR #32 + `TASK-FE-009` PR #33 / `DEC-013`):** suporte a `mode: 'recorrente'` em `importExpensesBatch`, `suggestedNature` pelo histórico e acesso bidirecional a todos os grupos ativos (incluindo *Gastos fixos* e *Parcelados* com campos editáveis).

### 3. Evoluções de Domínio e Planejamento Pós-Teste Real *(concluído — `DEC-014` / `DEC-015`)*
- [x] **Domínio (`TASK-BE-005` / PR #34 — Backend):** edição de grupo em avulsas e compromissos (escopo futuro), destino individual de rendas extras (`Saldo disponível` vs `Meta de investimentos`) e conferência opcional de fechamento (`actualClosingBalance` / `expectedClosingBalance` / `closingBalanceDiff`).
- [x] **Interface (`TASK-FE-010` / PR #35 — Frontend):** seletor de grupo na edição de despesas/compromissos, escolha de destino nas rendas extras, meta de investimento em `% ↔ R$` e conferência de fechamento oculta por padrão sob toggle em *Configurações* (`dindin-feature-closing-check-v1`).
- [x] **Rendas extras para o saldo compondo `mainExpenseGoal` (`TASK-BE-006` PR #36 + `TASK-FE-011` PR #37 / `DEC-015`):** `extraIncomeToBalanceTotal` somado ao limite principal e à distribuição proporcional em `%`, com textos contextuais alinhados em *Planejamento* e *Despesas*.

### 4. Relatório por Natureza, Recorrentes Pagas e Polimento de Parcelas *(concluído — `DEC-016`)*
- [x] **Domínio (`TASK-BE-007` / PR #38 — Backend):** filtro `nature` (`avulso | recorrente | parcelado`) em `computeCycleReport` + status visual `paid?: boolean` em ocorrências recorrentes (com `paid: true` automático na importação CSV e preservação em edições/backups v3).
- [x] **Interface (`TASK-FE-012` / PR #39 — Frontend):** filtro por natureza no *Relatório do ciclo*, controle pago/não pago em recorrentes, destaque visual **`Última parcela`** em parcelamentos (`X/X`, `X > 1`) e botão discreto de ícone para *Antecipar*.
- [x] **Polimento visual fino da aba *Despesas* (PR #40 — Frontend / `impeccable polish`):** refinamento responsivo em `768px`/`320px`, espaçamento acima do FAB mobile (`pb-36`), alinhamento dos cabeçalhos de cards de grupo e posicionamento limpo do status *Paga/Não paga* em `CycleExpenses.tsx`.

### 5. Absorção Opcional de Estouros em `Gastos diários` *(concluído — `DEC-017`)*
- [x] **Domínio (`TASK-BE-008` / PR #41 — Backend):** cálculo dinâmico conservador de estouros de outros grupos (`otherGroupsOverrun`, `diariasOverrunDiscount`, `effectiveDiariasGoal`) em `computeCycleOverview` sem alterar `%` salvos no Planejamento.
- [x] **Interface (`TASK-FE-013` / PR #42 — Frontend):** toggle opcional em *Configurações → Recursos avançados* (`dindin-feature-diarias-overrun-v1`, desligado por padrão) e exibição consistente/transparente nos cards *Ritmo · Gastos diários* e *Gastos diários*.

### 6. Divisão Percentual de Rendas Extras e Média Semanal em *Planejamento* *(próximo — `DEC-018`)*
- [ ] **Domínio (`TASK-BE-009` — Backend):** suporte retrocompatível a `investmentPercent?: number` (`0..100`) por renda extra com `extraIncomeSplit` fechando no centavo e propagando para `mainExpenseGoal`/`totalInvestmentGoal`.
- [ ] **Interface (`TASK-FE-014` — Frontend):** 3 modos rápidos no modal *Renda extra* (`100% Orçamento de gastos`, `100% Investimentos`, `Dividir (%)` sincronizado com preview em `R$`) + média semanal prevista (`/ semana`) ao lado de `/ dia` em *Planejamento*.

### 7. Confiabilidade e Performance *(fechamento da estabilização)*
- [x] **Recuperação de Backup v3 com `localStorage` corrompido:** `applyBackup` em `src/lib/backup.ts` salva cópia de contingência e permite restaurar backup íntegro após confirmação quando o domínio local está corrompido.
- [x] **Limpeza de código legado órfão e dependências sem uso:** removidos 60 arquivos órfãos (~6,1 mil linhas, incluindo telas mensais antigas, `useFinances`, `useExpenses` e componentes UI não utilizados), 3 providers ociosos e 33 dependências sem uso no `package.json`.
- [x] **Sincronização atômica na nuvem e correções de auditoria:** update otimista com trigger `updated_at` no Supabase, sync pós-reload de `startDay`/backup, correção de parcelamento em *Nova despesa*, proteção de seletores de mês e testes unitários em `src/lib/cloudSync.test.ts`.
- [x] **Padronização da suíte de testes:** `tsx` adicionado em `devDependencies` com script `npm test` (commit `9ef885d`).
- [x] **Blindagem de sincronização offline (`DEC-003`, PR #23):** marcador persistido de pendência local (`dindin-cloud-dirty-v1`), retry automático ao voltar `online`/foco/reabertura, cópia de contingência em conflito (`dindin-cloud-conflict-backup-v1`) e testes em `cloudSync.test.ts`.
- [x] **Tipagem limpa (`tsconfig.app.json`) e verificação de `D7` (PR #23):** exportado `ExpenseNature`, resolvido narrowing de `SaveCloudResult` (0 erros em `npx tsc -p tsconfig.app.json --noEmit`) e comprovado por teste em `cycleOverview.test.ts` que grupos excluídos/customizados preservam submetas sem distorção.
- [x] **Higiene de lint raiz (`TASK-BE-002` / PR #27):** `tailwind.config.ts` convertido para import ESM, zerando erros em `npx eslint .`.
- [ ] **Code-splitting do bundle (~876 kB, `TASK-FE-002`):** dividir chunks no Vite (`manualChunks` / `React.lazy` em abas secundárias e modais pesados) para reduzir o carregamento inicial no celular.

### 8. Automação Android (MacroDroid + Caixa de Entrada)
- [ ] Criar tabela de caixa de entrada (`pending_expenses`) e **Edge Function** autenticada no Supabase para receber notificações bancárias enviadas pelo **MacroDroid**.
- [ ] Criar tela/badge de **Aprovação de lançamentos** no DinDin Flow para o usuário revisar descrição/valor, escolher ciclo/grupo/categoria/pagamento e aprovar ou descartar (evitando duplicar pagamento de fatura).

### 9. Decisões Guardadas para Avaliação Futura
- [ ] **Campo de observação (`note`) na conferência de importação CSV:** permitir informar observações opcionais por despesa diretamente na tela de revisão de CSV (`CycleCsvImportDialog.tsx` — o contrato `ImportExpenseBatchItem` em `expenseDomain.ts` já suporta `note?: string`, exigindo apenas UI).
- [ ] **Reserva à vista (Pix / Dinheiro) opcional:** campo opcional no Planejamento para acompanhar quanto resta do valor separado na conta corrente após descontar despesas pagas via Pix/Dinheiro no ciclo.
- [ ] **Painel Administrativo de contas:** gestão de contas cadastradas (último acesso, bloquear/reativar com RLS no Supabase, sem expor dados financeiros) quando o app for aberto para mais usuários.