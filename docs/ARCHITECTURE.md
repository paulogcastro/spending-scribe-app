# DinDin Flow — Arquitetura Atual

> **Mantenedor exclusivo:** conversa **DinDinFlow — Arquitetura**.
> **Última auditoria verificada no código:** 2026-12-07 (branch `feat/despesas-lancamento-rapido` / PR #22, commit `5b64152`; `main` em `ef2e30e`).

## 1. Visão Geral

O **DinDin Flow** é uma SPA / PWA em React + TypeScript com arquitetura **local-first híbrida**:

- **Domínio puro (`src/lib/*`):** toda regra matemática financeira, validação Zod, ciclos civis locais, compromissos e backups vivem em funções puras sem dependência de DOM/React, cobertas por 120 testes unitários (`npm test`).
- **Camada de estado (`src/hooks/*`):** hooks React finos leem/gravam chaves versionadas no `localStorage` e bloqueiam mutações (`readOnly`) se detectarem corrupção na leitura inicial.
- **Interface (`src/pages/*`, `src/components/*`):** React 18, Tailwind CSS, shadcn/ui (Radix) e Sonner em uma tela principal (`/` em `src/pages/Index.tsx`) dividida em 3 abas (*Despesas*, *Planejamento*, *Configurações*), responsiva a partir de 320 px.
- **Nuvem opcional (`Supabase`):** quando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão configuradas, `useCloudAuth` exige autenticação (e-mail/senha ou Google OAuth) e sincroniza os 3 snapshots JSON locais com `public.user_finance_data` (RLS por `auth.uid()`). Sem variáveis de ambiente, o app funciona 100% local.
- **PWA (`public/manifest.webmanifest`, `public/sw.js`):** registrado apenas em produção (`src/main.tsx`), usando estratégia *network-first* somente para mesma origem (sem interceptar Supabase ou Google).

## 2. Mapa de Módulos

| Camada | Arquivos | Responsabilidade |
| :--- | :--- | :--- |
| **Shell / Rotas** | `src/main.tsx`, `src/App.tsx`, `src/pages/Index.tsx`, `src/pages/NotFound.tsx` | Registro do Service Worker, `ThemeProvider`, `BrowserRouter`, gate de autenticação e orquestração das 3 abas e modais. |
| **Ciclos Financeiros** | `src/lib/financialCycles.ts`, `src/lib/financialPeriods.ts`, `src/hooks/useFinancialCycles.ts` | Intervalos civis locais meio-abertos `[startDate, endDate)`, dia configurável (1–28, padrão 4) e navegação entre ciclos. |
| **Migração de `startDay`** | `src/lib/cycleStartDayMigration.ts` | Remapeamento atômico de ciclos, planejamentos, definições, revisões e ocorrências ao trocar o dia de abertura, com rollback em falha e reload imediato. |
| **Planejamento** | `src/lib/cyclePlanning.ts`, `src/hooks/useCyclePlanning.ts` | Salário do ciclo, rendas extras, meta de investimento, distribuição percentual/em reais e cálculo residual de `Gastos diários`. |
| **Domínio de Despesas** | `src/lib/expenseDomain.ts`, `src/hooks/useExpenseDomain.ts` | Schemas Zod, catálogos dinâmicos (grupos, categorias, formas de pagamento), despesas avulsas, recorrências, parcelamentos, revisões, antecipação/quitação e materialização idempotente (`materializePendingCommitments`). |
| **Visão Geral e Relatórios** | `src/lib/cycleOverview.ts` | Saldo disponível, limite principal, ritmo diário/semanal (`getCyclePace`), breakdown por categoria/pagamento e comparativo com ciclo anterior (`computeCycleReport`). |
| **Backups** | `src/lib/backup.ts` | Exportação e restauração atômica v1/v2/v3 com validação Zod, preservação de dados legados e cópia de contingência em caso de corrupção local. |
| **Nuvem e Auth** | `src/lib/supabase.ts`, `src/lib/cloudSync.ts`, `src/hooks/useCloudAuth.ts` | Cliente Supabase, hidratação pós-login, auto-pull ao retornar foco/aba, auto-push com debounce (700 ms) e atualização otimista por `updated_at`. |
| **Banco de Dados (DDL)** | `supabase/schema.sql` | Tabela `public.user_finance_data`, políticas RLS (`select`/`insert`/`update`/`delete` restritos a `auth.uid() = user_id`) e trigger `trg_user_finance_data_updated_at`. |
| **Tipos Compartilhados** | `src/types/finance.ts` | Tipos de ciclo/planejamento e tipos mensais legados mantidos exclusivamente para compatibilidade de backups v1/v2. |

## 3. Persistência e Integridade de Dados

### Chaves no `localStorage`
- `spending-scribe-financial-cycles-v1`: ciclos e `startDay`.
- `spending-scribe-cycle-planning-v1`: planejamentos por `cycleId`.
- `spending-scribe-expense-domain-v1`: ocorrências, definições permanentes e catálogos.
- `finance-tracker-data` e `finance-import-categories`: chaves legadas preservadas para backups v1/v2/v3 (nunca migradas automaticamente).
- `spending-scribe-expense-domain-corrupted-backup`: cópia de contingência ao recuperar domínio corrompido via backup v3.
- `dindin-cloud-last-user-id`, `dindin-onboarding-done-v1`, `dindin-tour-done-v1`: controle de sessão/onboarding.

### Chaves no `sessionStorage`
- `dindin-cloud-hydrated-user`, `dindin-cloud-last-updated-at`, `dindin-cloud-force-push-v1`: controle de hidratação e sync otimista.
- `dindin-pending-tour-v1` (via `PENDING_TOUR_STORAGE_KEY`): disparo do tour após onboarding.

### Esquema no Supabase
Tabela única `public.user_finance_data`:
- `user_id` (`uuid`, PK, FK `auth.users(id) on delete cascade`)
- `cycle_state` (`jsonb`)
- `cycle_planning` (`jsonb`)
- `expense_domain` (`jsonb`)
- `updated_at` (`timestamptz`, atualizado por trigger `before insert or update`)

## 4. Invariantes de Domínio (Protegidos por Testes)

1. **Datas civis locais:** ciclos são `[startDate, endDate)` sem conversão UTC; a data de compra nunca move uma despesa de ciclo.
2. **Salário e rendas extras:** `effectiveSalary = receivedSalary > 0 ? receivedSalary : plannedSalary`; rendas extras somam ao saldo disponível (`income`) e não alteram `mainExpenseGoal = plannedSalary - investmentBaseGoal`.
3. **Residual obrigatório:** `Gastos diários` (`diarias`) absorve o percentual/valor residual para fechar exatamente com `mainExpenseGoal` após arredondamento em centavos.
4. **Projeções vs. realizado:** compromissos futuros nunca são persistidos nem somados ao realizado do ciclo atual; revisões e antecipações preservam ciclos anteriores intactos.
5. **Backups atômicos:** toda restauração valida antes de escrever e faz rollback em erro; v1/v2 nunca apagam domínios mais novos.

## 5. Validação e Qualidade

- **Tipagem:** `npx tsc --noEmit` (raiz com `"files": []`) retorna 0 sem checar `src/`; a verificação real via `npx tsc -p tsconfig.app.json --noEmit` aponta **10 erros preexistentes** (`ExpenseNature` ausente em `src/lib/expenseDomain.ts` + imports em `SettingsSection.tsx` e `CycleCategoryReportDialog.tsx`, e narrowing de `SaveCloudResult` em `src/hooks/useCloudAuth.ts` sob `strictNullChecks: false`).
- **Testes unitários:** `npm test` (`tsx --test src/lib/*.test.ts`, 120 testes passando).
- **Lint:** `npx eslint` nos arquivos modificados (0 erros em `src/`; erro preexistente conhecido apenas em `tailwind.config.ts:114` e 3 avisos de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
- **Build:** `npm run build` (bundle JS atual de ~803 kB em chunk único).

## 6. Riscos e Dívidas Técnicas Conhecidos

- **[Alto — Risco aceito temporariamente, ver `DEC-003`] Sincronização offline (`useCloudAuth.ts`):** se o auto-push falhar (ex.: celular sem rede) e a aba for fechada/reaberta depois, a re-hidratação da nuvem (`useCloudAuth.ts:69-77`) pode sobrescrever alterações locais não enviadas.
- **[Médio — Tipagem mascarada]** `npx tsc --noEmit` na raiz não verifica `src/`; existem 10 erros em `npx tsc -p tsconfig.app.json --noEmit` (`ExpenseNature` e `SaveCloudResult`).
- **[A verificar — `D7`] Grupos hardcoded em cálculos:** `cycleOverview.ts:168` e `cyclePlanning.ts:5` ainda citam `carro`, `casa`, `fixos` e `parcelados`; confirmar via teste se um grupo excluído pode vazar em submetas.
- **[Performance] Bundle único (~803 kB):** abas e modais pesados ainda são importados estaticamente em `src/pages/Index.tsx`.
- **[Escalabilidade futura]** Documento único em `user_finance_data` envia o snapshot completo a cada sync (adequado para uso pessoal/familiar; exige revisão caso haja alta concorrência multi-dispositivo).
- **[Manutenibilidade]** `src/lib/expenseDomain.ts` (872 linhas) e `src/components/CyclePlanningSection.tsx` (~38 kB) são os maiores arquivos do projeto; modularizar apenas quando houver alteração necessária neles.
