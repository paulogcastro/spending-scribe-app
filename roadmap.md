# Roadmap — DinDin Flow

> Última atualização: Dezembro/2026 (base `main` após PR #19).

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

## Próximos Passos (Backlog Priorizado)

### 1. Confiabilidade e Performance *(manutenção preventiva do núcleo)*
- [x] **Recuperação de Backup v3 com `localStorage` corrompido:** `applyBackup` em `src/lib/backup.ts` salva cópia de contingência e permite restaurar backup íntegro após confirmação quando o domínio local está corrompido.
- [x] **Limpeza de código legado órfão e dependências sem uso:** removidos 60 arquivos órfãos (~6,1 mil linhas, incluindo telas mensais antigas, `useFinances`, `useExpenses` e componentes UI não utilizados), 3 providers ociosos e 33 dependências sem uso no `package.json`.
- [x] **Sincronização atômica na nuvem e correções de auditoria:** update otimista com trigger `updated_at` no Supabase, sync pós-reload de `startDay`/backup, correção de parcelamento em *Nova despesa*, proteção de seletores de mês e testes unitários em `src/lib/cloudSync.test.ts`.
- [ ] **Code-splitting do bundle (~802 kB):** avaliar divisão de chunks no Vite (`manualChunks` / `React.lazy` em modais pesados como relatórios e configurações) para reduzir o carregamento inicial no celular.

### 2. Automação Android (MacroDroid + Caixa de Entrada)
- [ ] Criar tabela de caixa de entrada (`pending_expenses`) e **Edge Function** autenticada no Supabase para receber notificações bancárias enviadas pelo **MacroDroid**.
- [ ] Criar tela/badge de **Aprovação de lançamentos** no DinDin Flow para o usuário revisar descrição/valor, escolher ciclo/grupo/categoria/pagamento e aprovar ou descartar (evitando duplicar pagamento de fatura).

### 3. Decisões Guardadas para Avaliação Futura
- [ ] **Reserva à vista (Pix / Dinheiro) opcional:** campo opcional no Planejamento para acompanhar quanto resta do valor separado na conta corrente após descontar despesas pagas via Pix/Dinheiro no ciclo.
- [ ] **Painel Administrativo de contas:** gestão de contas cadastradas (último acesso, bloquear/reativar com RLS no Supabase, sem expor dados financeiros) quando o app for aberto para mais usuários.