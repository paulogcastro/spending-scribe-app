# DinDin Flow — Arquitetura Atual

> **Mantenedor exclusivo:** conversa **DinDinFlow — Arquitetura**.
> **Última auditoria verificada no código:** 2026-12-08 (`main`, commit `d2949cb` após PRs #38, #39 e #40).

## 1. Visão Geral

O **DinDin Flow** é uma SPA / PWA em React + TypeScript com arquitetura **local-first híbrida**:

- **Domínio puro (`src/lib/*`):** toda regra matemática financeira, validação Zod, ciclos civis locais, compromissos, importação CSV e backups vivem em funções puras sem dependência de DOM/React, cobertas por 143 testes unitários (`npm test`).
- **Camada de estado (`src/hooks/*`):** hooks React finos leem/gravam chaves versionadas no `localStorage` e bloqueiam mutações (`readOnly`) se detectarem corrupção na leitura inicial.
- **Interface (`src/pages/*`, `src/components/*`):** React 18, Tailwind CSS, shadcn/ui (Radix) e Sonner em uma tela principal (`/` em `src/pages/Index.tsx`) dividida em 3 abas (*Despesas*, *Planejamento*, *Configurações*), responsiva a partir de 320 px.
- **Nuvem opcional (`Supabase`):** quando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão configuradas, `useCloudAuth` exige autenticação (e-mail/senha ou Google OAuth) e sincroniza os 3 snapshots JSON locais com `public.user_finance_data` (RLS por `auth.uid()`). Sem variáveis de ambiente, o app funciona 100% local.
- **PWA (`public/manifest.webmanifest`, `public/sw.js`):** registrado apenas em produção (`src/main.tsx`), usando estratégia *network-first* somente para mesma origem (sem interceptar Supabase ou Google).

## 2. Mapa de Módulos

| Camada | Arquivos | Responsabilidade |
| :--- | :--- | :--- |
| **Shell / Rotas** | `src/main.tsx`, `src/App.tsx`, `src/pages/Index.tsx`, `src/pages/NotFound.tsx`, `src/lib/postReloadNotice.ts` | Registro do Service Worker, `ThemeProvider`, `BrowserRouter`, gate de autenticação, orquestração das 3 abas/modais e avisos efêmeros pós-reload. |
| **Ciclos Financeiros** | `src/lib/financialCycles.ts`, `src/lib/financialPeriods.ts`, `src/hooks/useFinancialCycles.ts` | Intervalos civis locais meio-abertos `[startDate, endDate)`, dia configurável (1–28, padrão 4) e navegação entre ciclos. |
| **Migração de `startDay`** | `src/lib/cycleStartDayMigration.ts` | Remapeamento atômico de ciclos, planejamentos, definições, revisões e ocorrências ao trocar o dia de abertura, com rollback em falha e reload imediato. |
| **Planejamento** | `src/lib/cyclePlanning.ts`, `src/hooks/useCyclePlanning.ts` | Salário do ciclo, rendas extras, meta de investimento, distribuição percentual/em reais e cálculo residual de `Gastos diários`. |
| **Domínio de Despesas** | `src/lib/expenseDomain.ts`, `src/hooks/useExpenseDomain.ts` | Schemas Zod, catálogos dinâmicos (grupos, categorias, formas de pagamento), despesas avulsas, recorrências, parcelamentos, revisões, antecipação/quitação, materialização idempotente (`materializePendingCommitments`) e importação atômica em lote (`importExpensesBatch`). |
| **Importação CSV** | `src/lib/csvStatementImport.ts`, `src/components/CycleCsvImportDialog.tsx` | Parsing UTF-8/Windows-1252 de Fatura e Extrato CSV (Banco Inter + padrão BR), detecção de parcelas `X/Y`, de-para pelo histórico ativo, detecção de duplicatas no ciclo destino e revisão/aprovação em lote (`DEC-012`). |
| **Visão Geral e Relatórios** | `src/lib/cycleOverview.ts` | Saldo disponível, limite principal, ritmo diário/semanal (`getCyclePace`), breakdown por categoria/pagamento e comparativo com ciclo anterior (`computeCycleReport`, filtrável por grupo, forma de pagamento e natureza). |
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
- `dindin-cloud-dirty-v1`: pendência local de sincronização offline (`{ userId, baseUpdatedAt, markedAt }`), limpa após sync bem-sucedido ou troca de usuário/logout.
- `dindin-cloud-conflict-backup-v1`: cópia de contingência do snapshot local caso um push offline conflite com edição mais recente de outro dispositivo.
- `dindin-migrated-diarias-color-v1`: flag one-shot da migração de cor padrão de `Gastos diários` (`red` → `emerald`, `DEC-004`), limpa em `clearLocalFinanceSession()`.
- `dindin-feature-closing-check-v1`: preferência local opcional (desligada por padrão) para exibir a *Conferência de fechamento de ciclo* em *Planejamento* (`DEC-014`).
- `dindin-feature-diarias-overrun-v1`: preferência local opcional (desligada por padrão) para absorver estouros de outros grupos no limite/ritmo de `Gastos diários` (`DEC-017`).
- `dindin-cloud-last-user-id`, `dindin-onboarding-done-v1`, `dindin-tour-done-v1`: controle de sessão/onboarding.

### Chaves no `sessionStorage`
- `dindin-cloud-hydrated-user`, `dindin-cloud-last-updated-at`, `dindin-cloud-force-push-v1`: controle de hidratação e sync otimista.
- `dindin-post-reload-notice-v1`: aviso efêmero (`{ message, tab }`) gravado antes de `window.location.reload()` na troca de `startDay` ou restauração de backup e consumido na inicialização de `Index.tsx` (`DEC-011`).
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
2. **Salário e rendas extras:** `effectiveSalary = receivedSalary > 0 ? receivedSalary : plannedSalary`; cada renda extra possui destino (`'balance'` padrão ou `'investment'`). Rendas extras para `'balance'` compõem `mainExpenseGoal = plannedSalary + extraIncomeToBalanceTotal - investmentBaseGoal` e a distribuição proporcional (`DEC-015`); rendas extras para `'investment'` somam em `totalInvestmentGoal` sem aumentar `mainExpenseGoal`.
3. **Residual obrigatório:** `Gastos diários` (`diarias`) absorve o percentual/valor residual para fechar exatamente com `mainExpenseGoal` após arredondamento em centavos.
4. **Projeções vs. realizado:** compromissos futuros nunca são persistidos nem somados ao realizado do ciclo atual; revisões e antecipações preservam ciclos anteriores intactos.
5. **Backups atômicos:** toda restauração valida antes de escrever e faz rollback em erro; v1/v2 nunca apagam domínios mais novos.

## 5. Validação e Qualidade

- **Tipagem:** `npx tsc -p tsconfig.app.json --noEmit` (**0 erros**; atenção: `npx tsc --noEmit` sem `-p` não verifica `src/` porque `tsconfig.json` tem `"files": []`).
- **Testes unitários:** `npm test` (`tsx --test src/lib/*.test.ts`, **143 testes passando**).
- **Lint:** `npx eslint .` (**0 erros** em todo o repositório; apenas 3 avisos de `react-refresh` em `src/components/ui/{badge,button,sonner}.tsx`).
- **Build:** `npm run build` (bundle JS atual de ~874 kB em chunk único).

## 6. Riscos e Dívidas Técnicas Conhecidos

- **[Performance] Bundle único (~874 kB):** abas e modais pesados (incluindo `CycleCsvImportDialog.tsx`) ainda são importados estaticamente (agendado em `TASK-FE-002`).
- **[Escalabilidade futura]** Documento único em `user_finance_data` envia o snapshot completo a cada sync (adequado para uso pessoal/familiar; exige revisão caso haja alta concorrência multi-dispositivo).
- **[Manutenibilidade]** `src/lib/expenseDomain.ts` (~1146 linhas) e `src/components/CyclePlanningSection.tsx` (~39 kB) são os maiores arquivos do projeto; modularizar apenas quando houver alteração necessária neles.
