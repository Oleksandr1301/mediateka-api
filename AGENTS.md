# Mediateka API

Local Express API for private media lists. Node.js 24 runs TypeScript directly. Keep explicit `.ts` imports and erasable syntax.

## Docs

Read [`PRD.md`](PRD.md) before changing user-visible behavior, reviewing data isolation, or deciding whether a request is in scope.

Read [`ROADMAP.md`](ROADMAP.md) before choosing the next task or reviewing priorities.

Read the relevant feature specification in `specs/` before planning, implementing, or reviewing a feature.

Update `docs/openapi.yaml` in the same commit whenever an API endpoint is added, modified, or removed.

## Request handling

- Wire middleware in routers. Keep HTTP responses in controllers and Prisma queries in services. Pass errors to the shared `errorHandler`.
- For media routes, run `authenticate` before `validate`. Get the owner from `getAuthUser(res)`. Scope reads, counts, updates and deletes to that owner. Use the same filters for items and totals. Return the same 404 for missing and foreign items.
- Reuse `readSessionToken`, `setSessionCookie` and `clearSessionCookie` in `src/middleware/authenticate.ts`. Use `hashToken` for session storage and lookup. Even a GET can delete an expired session.

## Zod and completion

- Pass schemas to `validate`. Read parsed data from `req.body`, `res.locals.query` and `res.locals.params`. Keep request bodies strict and infer input types with `z.infer`.
- In `src/auth/auth.schema.ts`, reuse `registerSchema` and `loginSchema`. They share `emailSchema` but have different password rules.
- In `src/media/media.schema.ts`, reuse `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema` and `mediaIdParamsSchema`. Compose field rules from `titleSchema`, `mediaTypeSchema`, `mediaStatusSchema` and `ratingSchema`. Keep enums tied to Prisma.
- Use `applyCompletionRule` in `src/media/completion-rule.ts` for both writes. Pass `null` on creation and the owner's current item on update. A PATCH can omit status, so rating eligibility depends on the resulting state.
- Extend `envSchema` in `src/config/env.ts` for configuration changes. Consume the parsed `env`.

## Checks

```bash
npm run lint
npm run typecheck
npm run format:check
```

Vitest setup deletes and rebuilds `test.db` even for unit tests. Skip Vitest during read-only work.
