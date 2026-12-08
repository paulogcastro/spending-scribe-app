# DinDin Flow — Regras do Projeto e Arquitetura

## Comunicação e Fluxo de Trabalho
- **Idioma:** toda comunicação com o usuário, textos de interface, mensagens de erro e documentação devem ser em **português (pt-BR)**, explicados de forma clara para visão de produto (PO / Analista de Requisitos).
- **Documentação compartilhada (`docs/`):** antes de iniciar qualquer tarefa, consultar `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/TASKS.md` e `docs/CHANGELOG-AGENTES.md`.
  - `docs/ARCHITECTURE.md` e `docs/DECISIONS.md` são mantidos exclusivamente pela conversa **DinDinFlow — Arquitetura**.
  - `docs/TASKS.md` é a fila oficial de coordenação (`DEC-007`): a **Arquitetura** define objetivo, escopo, responsável, branch base, dependências e critérios de aceitação; executores atualizam apenas `Status`, `Branch/PR` e resumo curto de `Validação`, e detalham a entrega em `docs/CHANGELOG-AGENTES.md` (abrindo nele um **Pedido de decisão** sempre que precisarem alterar regras de negócio, contratos ou persistência).
  - **Skills por responsabilidade:** tarefas de **Frontend** devem ser executadas usando a skill **Impeccable**; tarefas de **Backend** devem ser executadas usando a skill **Ponytail**.
- **Alinhamento antes de PRs:** conversar e alinhar decisões de regra de negócio/UX com o usuário antes de abrir novos Pull Requests, salvo quando o usuário pedir explicitamente para subir o PR. A aprovação para iniciar qualquer implementação é sempre do usuário.
- **Validação obrigatória:** antes de commitar/abrir PR, executar `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint` nos arquivos alterados/criados (ou `npx eslint .`), os testes unitários (`npm test`, que executa `tsx --test src/lib/*.test.ts`) e `npm run build`.
- **Linter preexistente:** `npx eslint .` retorna **0 erros** em todo o repositório; restam apenas 3 avisos de `react-refresh/only-export-components` em `src/components/ui/{badge,button,sonner}.tsx`.

## Regras de Produto e Domínio Financeiro
- **Propósito do app:** o DinDin Flow é uma ferramenta de **planejamento e acompanhamento de orçamento por ciclos**, não um sistema de conciliação bancária. O pagamento da fatura do cartão não deve duplicar compras já registradas.
- **Ciclos financeiros configuráveis (dia 1 a 28, padrão 4):**
  - Representar ciclos como intervalos meio-abertos de **data civil local** (`[startDate, endDate)`), sem conversões UTC via `toISOString().split('T')[0]`.
  - O usuário escolhe o dia de abertura (`startDay`, 1–28) no passo 1 do Onboarding ou em **Configurações → Ciclo financeiro**.
  - Mudanças de `startDay` devem usar a migração atômica (`applyCycleStartDayChange` em `src/lib/cycleStartDayMigration.ts`) com validação prévia, preservação de planejamento/histórico e rollback em falha. Nunca disparar `setState` antes de `window.location.reload()` após migrar chaves no `localStorage`, para evitar que hooks com estado antigo sobrescrevam a migração.
  - A data da compra **não** escolhe nem restringe o ciclo ao qual uma despesa pertence; o usuário decide a qual ciclo a despesa pertence.
- **Salário único do ciclo e rendas extras:**
  - Na aba **Planejamento**, o usuário informa um único **Salário do ciclo** (que sincroniza internamente `plannedSalary` e `receivedSalary` por compatibilidade com backups) e cadastra **Rendas extras** (com descrição, valor e data civil opcional de recebimento) via modal dedicado.
  - Em `computeCycleOverview`, o saldo disponível usa `receivedSalary > 0 ? receivedSalary : plannedSalary` + rendas extras, para que ciclos novos copiados do ciclo anterior não fiquem negativos antes do dia do pagamento.
  - Cada renda extra define destino individual (`destination`: `'balance'` padrão ou `'investment'`, ver `DEC-014`/`DEC-015`): rendas extras para **Saldo do ciclo** (`'balance'`) compõem o limite principal de despesas (`mainExpenseGoal = plannedSalary + extraIncomeToBalanceTotal - investmentBaseGoal`) e distribuem proporcionalmente pelos percentuais dos grupos; rendas extras para **Meta de investimentos** (`'investment'`) somam em `totalInvestmentGoal` sem aumentar o limite de despesas nem o saldo livre após reserva.
  - Os 3 cards de **Planejamento** (*Renda do ciclo*, *Meta de investimento* e *Distribuição do orçamento*) usam rascunho local com botões explícitos **Salvar** / **Cancelar** e feedback via toast (sem texto "Alterações não salvas").
- **Grupos orçamentários dinâmicos, naturezas e categorias:**
  - Grupo orçamentário, natureza (`avulso`, `recorrente`, `parcelado`) e categoria são três dimensões independentes.
  - O usuário pode criar, editar, reordenar, inativar ou excluir (se não usado) grupos em **Configurações**, e definir por checkboxes quais naturezas cada grupo aceita (`allowedNatures`, mínimo 1), bloqueando a remoção de tipos que já possuam lançamentos/compromissos no histórico.
  - `Gastos diários` (`diarias`) é o grupo residual obrigatório e alimenta o ritmo diário/semanal.
- **Recorrências, parcelamentos e antecipação:**
  - Manter geração idempotente, progresso de parcelas, edições futuras, antecipação/quitação (`anticipateInstallment`), edição do total de parcelas (`updateCommitmentFromCycle`) e controle visual de pagamento em recorrentes (`paid?: boolean`, `setRecurringOccurrencePaid`, sem impacto nos cálculos financeiros — ver `DEC-016`) em funções puras em `src/lib/expenseDomain.ts`.
  - Projeções futuras nunca são persistidas nem somadas ao realizado do ciclo atual.
  - Edições no total de parcelas preservam ciclos anteriores intactos (criando revisão a partir do ciclo editado quando há ocorrência anterior).
  - No modal **Nova despesa** (`CycleExpenseDialog`), despesas parceladas exibem ambos os campos editáveis e sincronizados bidirecionalmente (**Valor total da compra** ↔ **Valor da parcela**).

## Regras de UX/UI e Entrada de Dados
- **Máscara de moeda (`CurrencyInput`):** todos os campos de valor monetário devem usar máscara automática `0,00` estilo app bancário (`inputMode="numeric"`), sem exigir digitação manual de vírgula/centavos e sem arredondar o valor digitado pelo usuário.
- **Campos numéricos inteiros (parcelas / dia de vencimento):** usar `type="text" inputMode="numeric"` com estado de texto para permitir apagar e digitar livremente sem travar no `0` ou no mínimo.
- **Design System:** usar exclusivamente tokens semânticos de tema (`bg-card`, `text-primary`, `border-border`, `text-success`, `text-warning`, `text-destructive`, `text-investment`, etc.), respeitando modo claro e escuro e responsividade mobile (320px+) com barra inferior fixa no celular.
- **PWA e Onboarding:** botão **Baixar / Baixar app** (`InstallAppButton`) só aparece quando o app não está em modo standalone; Onboarding + Tour Guiado (`GuidedTour`) só abrem automaticamente para contas novas sem dados significativos.

## Persistência, Nuvem (Supabase) e Backups
- **Arquitetura híbrida local + nuvem:** os hooks trabalham sobre chaves versionadas no `localStorage` (`spending-scribe-financial-cycles-v1`, `spending-scribe-cycle-planning-v1`, `spending-scribe-expense-domain-v1`) e o `useCloudAuth` sincroniza automaticamente com o Supabase (`public.user_finance_data` com RLS) quando configurado via `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Sem `.env.local`, o app funciona 100% local.
- **Início limpo para novas contas:** novas contas autenticadas (e-mail ou Google) iniciam zeradas e limpam dados locais de sessões anteriores (`clearLocalFinanceSession`).
- **Privacidade (LGPD):** recursos futuros administrativos nunca devem expor lançamentos, saldos ou renda dos usuários.
- **Cálculos puros:** toda regra matemática financeira vive em funções puras em `src/lib/*`, testáveis com `node:test` (`npx tsx --test`) sem depender de navegador.
- **Backups v1/v2/v3:** validar via Zod/parsers antes de gravar, com rollback em falha; v1/v2 restauram apenas seus domínios sem apagar dados mais novos. Nunca migrar, apagar ou reinterpretar registros mensais legados automaticamente.
