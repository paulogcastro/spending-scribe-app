# DinDin Flow

Aplicativo web (PWA) de planejamento e acompanhamento de orçamento pessoal organizado por **ciclos financeiros configuráveis**.

## Principais Recursos

- **Ciclos financeiros configuráveis (dia 1 a 28, padrão 4):** intervalos civis locais (`[início, fim)`), com migração atômica e rollback ao alterar o dia de abertura.
- **Planejamento por ciclo:** salário do ciclo, rendas extras com data opcional, meta de investimento e distribuição percentual/em reais com grupo residual obrigatório (**Gastos diários**).
- **Acompanhamento e despesas:** visão de saldo disponível, ritmo diário/semanal, lançamentos avulsos, recorrências, parcelamentos (com antecipação/quitação e ajuste de parcelas preservando histórico) e relatórios por categoria e forma de pagamento.
- **Catálogos dinâmicos:** grupos orçamentários (com naturezas permitidas), categorias e formas de pagamento configuráveis.
- **Local-first com nuvem opcional:** funciona 100% local via `localStorage` e backups versionados (v1/v2/v3), ou sincronizado com **Supabase** (e-mail/senha ou Google OAuth, com RLS por usuário).

## Desenvolvimento Local

Requisitos: Node.js 18+ e npm.

```sh
npm install
npm run dev
```

### Validação

```sh
npx tsc --noEmit
npm test
npm run build
```

## Configuração Opcional da Nuvem (Supabase)

Para ativar autenticação e sincronização multi-dispositivo:

1. Execute o script `supabase/schema.sql` no SQL Editor do seu projeto Supabase.
2. Crie um arquivo `.env.local` na raiz com:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-publica-anon
   ```

Sem essas variáveis, o app opera normalmente em modo 100% local.

## Documentação do Projeto

- [AGENTS.md](./AGENTS.md) — regras de domínio, UX e fluxo de trabalho.
- [PRODUCT.md](./PRODUCT.md) — visão de produto, princípios e posicionamento.
- [roadmap.md](./roadmap.md) — entregas concluídas e backlog priorizado.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — arquitetura implementada, mapa de módulos e riscos conhecidos.
- [docs/DECISIONS.md](./docs/DECISIONS.md) — registro de decisões arquiteturais (`DEC-NNN`).
- [docs/TASKS.md](./docs/TASKS.md) — fila oficial de tarefas por responsabilidade (Arquitetura, Frontend e Backend).
- [docs/CHANGELOG-AGENTES.md](./docs/CHANGELOG-AGENTES.md) — histórico de entregas entre conversas especializadas.
