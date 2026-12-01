---
trigger: glob
globs: "apps/storefront/**, packages/ui/**, packages/contracts/src/**/client.ts, docs/components.md, docs/hooks.md, docs/store.md, docs/services.md, docs/utils.md, docs/features.md, docs/design-patterns.md"
description: "Mandatory delegation of all frontend work (storefront, UI design system, client contracts, frontend tests, API integration, frontend ADR/SDD validation) to the frontend-engineer specialist subagent."
---

# Frontend Specialist Routing (Mandatory)

Any task that reads, creates, modifies, reviews, tests, refactors, or audits the frontend areas below **must** be delegated to the `frontend-engineer` subagent (`.agent/agents/frontend-engineer.md`) in supported environments (Antigravity). Do not implement or review these areas directly in the main agent when subagent delegation is available; in environments without subagent invocation support, load `.agent/agents/frontend-engineer.md` and `.agent/knowledge/frontend-engineer/*.md` directly as the fallback instruction set.

## Frontend Areas
- `apps/storefront/**` (React SPA, hooks, store, query, infrastructure/HTTP, pages, layouts, tests, metrics scripts, Vite/Vitest/Oxlint config)
- `packages/ui/**` (`@luiquecruz/ui` tokens, primitives, Storybook, visual and a11y tests, release config)
- `packages/contracts/src/**/client.ts` (tolerant client schemas) and any contract change consumed by the storefront
- Frontend ADRs/SDDs (`docs/adr/0001`, `0005`, `0016`–`0021`, `0023`–`0026`, and future frontend specs) and frontend inventories (`docs/{components,hooks,store,services,utils,features,design-patterns}.md`)
- Storefront-to-API integration design (endpoint consumption, query keys, error handling)

## Delegation Contract
1. Pass the user's goal, the operating mode (Implement, Review, Audit, Simplify), the current branch, and relevant file paths or SDD/ADR IDs.
2. Mixed backend + frontend tasks: the main agent owns `apps/api`, `infra/`, and server contracts; the `frontend-engineer` owns the frontend side and returns any required API contract changes as a specification.
3. Relay the subagent's findings, verification evidence, and open decisions to the user without dropping severity or evidence.
4. The commit/push approval gate still applies: neither the main agent nor the subagent commits or pushes without explicit user approval.
