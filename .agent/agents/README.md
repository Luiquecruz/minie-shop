# Project Specialist Agents

This directory holds definitions for project-specific specialist subagents automatically discovered by Antigravity.

## Active Specialist Agents

| Agent File | Subagent Name | Invocation | Scope & Knowledge Base |
| :--- | :--- | :--- | :--- |
| [`frontend-engineer.md`](./frontend-engineer.md) | `frontend-engineer` | **Mandatory** for all frontend work (enforced by `AGENTS.md` Rule #9 and [`.agent/rules/frontend-specialist-routing.md`](../rules/frontend-specialist-routing.md)) | `apps/storefront/**`, `packages/ui/**`, `packages/contracts/src/**/client.ts`, frontend ADRs/SDDs, storefront-to-API integration. Consolidates frontend architecture, UI/design system, TypeScript/Zod runtime safety, Vite bundling, performance, over-engineering/simplification, ADR-vs-code validation, and frontend testing. Knowledge base: [`.agent/knowledge/frontend-engineer/`](../knowledge/frontend-engineer/). |

## Template & Future Roles

| Agent File | Role | Focus Area |
| :--- | :--- | :--- |
| [`_template.md`](./_template.md) | Template | Standard blueprint for authoring new specialist agents |
| `backend-engineer.md` *(planned)* | Backend & Data Specialist | NestJS + Fastify modules, Drizzle PostgreSQL schemas, outbox worker, Meilisearch/pgvector |
| `security-reviewer.md` *(planned)* | Security & Compliance Specialist | Session/CSRF/Argon2id audits, contract strictness, dependency and threat-model reviews |

## Authoring Convention
1. Copy [`_template.md`](./_template.md) to `<agent-slug>.md`.
2. Define clear YAML frontmatter (`name`, `description`, `subagent: true`, `mainAgent: false`, `tools: [...]`, `scope`) and concise sections (`Mission`, `Required Reading`, `Skills to Activate`, `Operating Modes`, `Verification Gates & Empirical Privileges`, `Hard Boundaries`, `Output Contract`). Always declare `tools` explicitly when the specialist needs `run_command` (Playwright/tests/builds) or `edit_file`/`write_file`, because omitting `tools` falls back to a read-only default set.
3. Keep long reference checklists in `.agent/knowledge/<agent-slug>/` and reference shared rules in `../rules/` (`architecture.md`, `code-style.md`, `formatting-and-whitespace.md`, `testing.md`, `git-workflow.md`) rather than duplicating them.
4. If the specialist must be invoked automatically for a domain, add both a glob-scoped routing rule under `.agent/rules/` and an always-on delegation rule in root `AGENTS.md`.
5. Keep all agent definitions and knowledge files in English (Strict English Policy).
