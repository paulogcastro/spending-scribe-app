# DinDin Flow — Changelog de Agentes e Coordenação

> **Regra de uso:** toda conversa (Arquitetura, Frontend, Backend) deve acrescentar uma entrada no topo da seção **Registro de Entregas** ao concluir uma tarefa.
> Para solicitar alteração de regra de negócio, contrato ou persistência, abra um item em **Pedidos de Decisão Pendentes** para a conversa **DinDinFlow — Arquitetura** avaliar.

## Modelo de Entrada

```markdown
### YYYY-MM-DD — [Conversa: Arquitetura | Frontend | Backend] — Título curto
- **O que foi alterado:** resumo objetivo.
- **Arquivos envolvidos:** lista de caminhos relativos.
- **Validações executadas:** comandos rodados e resultado.
- **Pendências / Observações:** itens em aberto ou impactos para outras conversas.
```

---

## Pedidos de Decisão Pendentes

*(Nenhum pedido em aberto no momento.)*

---

## Registro de Entregas

### 2026-12-06 — [Conversa: Arquitetura] — Auditoria diagnóstica e criação da estrutura `docs/`
- **O que foi alterado:**
  - Criada a documentação base compartilhada em `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` (`DEC-001` a `DEC-006`) e `docs/CHANGELOG-AGENTES.md`.
  - Atualizado `AGENTS.md` com ponteiro para `docs/`, protocolo de governança entre conversas, remoção de arquivos legados inexistentes da lista de lint e uso de `npm test`.
  - Atualizado `roadmap.md` com a nova ordem de prioridades (`DEC-002`) e entregas recentes (`847b791`, `9ef885d`).
  - Reescrito `README.md` em pt-BR refletindo o DinDin Flow atual.
  - Adicionado aviso de documento histórico/obsoleto no topo do relatório mensal legado em `.lovable/plan/`.
- **Arquivos envolvidos:**
  - `docs/ARCHITECTURE.md` (criado)
  - `docs/DECISIONS.md` (criado)
  - `docs/CHANGELOG-AGENTES.md` (criado)
  - `AGENTS.md` (atualizado)
  - `roadmap.md` (atualizado)
  - `README.md` (atualizado)
  - `.lovable/plan/relatório-de-auditoria-funcional-somente-diagnóstico-nenhuma-2026-11-15.md` (atualizado)
- **Validações executadas:**
  - `npx tsc --noEmit` → passou (0 erros).
  - `npm test` (`tsx --test src/lib/*.test.ts`) → passou (120/120 testes).
  - `npm run build` → passou (bundle ~802 kB).
  - Nenhum arquivo de código-fonte foi modificado nesta entrega.
- **Pendências / Observações:**
  - **Próxima frente liberada para Frontend (`DEC-002`):** pacote restante de UX P1 da tela *Despesas* (F3, F6, F7, F8, F9 complementar, F24 complementar, F25, F1 conforme `DEC-004`, sem defaults automáticos em F4 conforme `DEC-005`).
  - **Risco em aberto (`DEC-003`):** sincronização offline (`useCloudAuth.ts`) agendada logo após o pacote UX P1.

### 2026-12-06 — [Registro retroativo via `git log`] — Commits `847b791` e `9ef885d` (Tela Despesas + `npm test`)
- **O que foi alterado:**
  - `847b791`: lançamento rápido em `CycleExpenseDialog.tsx` com valor (avulsa) e descrição no topo, seletor de tipo sempre visível com troca automática para grupo compatível (`F5`, validado em `DEC-006`), validação inline (`F2`), `aria-label` nos selects do modal (`F24` parcial) e `toast.success` ao salvar/editar (`F9` parcial).
  - `9ef885d`: desativação de foco automático ao abrir o modal no mobile e adição de `tsx` em `devDependencies` + script `npm test` no `package.json`.
- **Arquivos envolvidos:** `src/components/CycleExpenseDialog.tsx`, `package.json`, `package-lock.json`.
- **Validações executadas:** verificadas na auditoria de 2026-12-06 (`npx tsc --noEmit`, `npm test`, `npm run build`).
- **Pendências / Observações:** entrada adicionada retroativamente pela Arquitetura para manter continuidade histórica desde a criação do changelog.
