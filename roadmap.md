# Roadmap — DinDin Flow

> Última atualização: Dezembro/2026 (branch `feat/despesas-lancamento-rapido` / PR #22 sobre `main` pós-PR #21; prioridades alinhadas em `docs/DECISIONS.md` — `DEC-002`).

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

### 1. Melhorias de UX P1 na tela *Despesas* *(prioridade imediata — `DEC-002`)*
- [x] **Modal *Nova despesa* rápido e acessível (commits `847b791` / `9ef885d`):** valor (avulsa) e descrição no topo, seletor `Tipo de despesa` sempre visível respeitando `allowedNatures` (`F5` / `DEC-006`), validação inline com foco (`F2`), `aria-label` nos selects do modal (`F24` parcial), `toast.success` ao salvar/editar (`F9` parcial) e abertura sem teclado automático no mobile.
- [ ] **Pacote restante de UX P1 (Frontend):** banner/CTA no estado sem planejamento (`F3`), FAB na zona do polegar no mobile (`F6`), rótulos claros para `Antecipar`/`Editar`/`Suspender`/`Encerrar` e antecipação direto no card (`F7`), contraste WCAG AA nos tokens HSL (`F8`), feedback + `Desfazer` (5s) ao excluir avulsa (`F9`), `aria-label` nos selects restantes (`F24`), correção de quebra de valor em `320px` (`F25`), cores de `Gastos diários` e barras semânticas (`F1` conforme `DEC-004`), mantendo classificação explícita sem defaults automáticos (`DEC-005`).

### 2. Confiabilidade e Performance *(estabilização do núcleo — logo após UX P1)*
- [x] **Recuperação de Backup v3 com `localStorage` corrompido:** `applyBackup` em `src/lib/backup.ts` salva cópia de contingência e permite restaurar backup íntegro após confirmação quando o domínio local está corrompido.
- [x] **Limpeza de código legado órfão e dependências sem uso:** removidos 60 arquivos órfãos (~6,1 mil linhas, incluindo telas mensais antigas, `useFinances`, `useExpenses` e componentes UI não utilizados), 3 providers ociosos e 33 dependências sem uso no `package.json`.
- [x] **Sincronização atômica na nuvem e correções de auditoria:** update otimista com trigger `updated_at` no Supabase, sync pós-reload de `startDay`/backup, correção de parcelamento em *Nova despesa*, proteção de seletores de mês e testes unitários em `src/lib/cloudSync.test.ts`.
- [x] **Padronização da suíte de testes:** `tsx` adicionado em `devDependencies` com script `npm test` (commit `9ef885d`).
- [x] **Blindagem de sincronização offline (`DEC-003`):** marcador persistido de pendência local (`dindin-cloud-dirty-v1`), retry automático ao voltar `online`/foco/reabertura, cópia de contingência em conflito (`dindin-cloud-conflict-backup-v1`) e testes em `cloudSync.test.ts`.
- [x] **Tipagem limpa (`tsconfig.app.json`) e verificação de `D7`:** exportado `ExpenseNature`, resolvido narrowing de `SaveCloudResult` (0 erros em `npx tsc -p tsconfig.app.json --noEmit`) e comprovado por teste em `cycleOverview.test.ts` que grupos excluídos/customizados preservam submetas sem distorção.
- [ ] **Lint raiz e code-splitting do bundle (~805 kB):** corrigir `require()` em `tailwind.config.ts` e dividir chunks no Vite (`manualChunks` / `React.lazy` em abas secundárias e modais pesados) para reduzir o carregamento inicial no celular.

### 3. Automação Android (MacroDroid + Caixa de Entrada)
- [ ] Criar tabela de caixa de entrada (`pending_expenses`) e **Edge Function** autenticada no Supabase para receber notificações bancárias enviadas pelo **MacroDroid**.
- [ ] Criar tela/badge de **Aprovação de lançamentos** no DinDin Flow para o usuário revisar descrição/valor, escolher ciclo/grupo/categoria/pagamento e aprovar ou descartar (evitando duplicar pagamento de fatura).

### 4. Decisões Guardadas para Avaliação Futura
- [ ] **Reserva à vista (Pix / Dinheiro) opcional:** campo opcional no Planejamento para acompanhar quanto resta do valor separado na conta corrente após descontar despesas pagas via Pix/Dinheiro no ciclo.
- [ ] **Painel Administrativo de contas:** gestão de contas cadastradas (último acesso, bloquear/reativar com RLS no Supabase, sem expor dados financeiros) quando o app for aberto para mais usuários.