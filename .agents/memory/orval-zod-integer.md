---
name: Orval + Zod v3 integer types
description: OpenAPI `type: integer` generates `z.int()` which is Zod v4 only; workspace uses Zod v3.
---

## Rule

Never use `type: integer` in `lib/api-spec/openapi.yaml`. Use `type: number` for all numeric fields.

**Why:** Orval 8.x generates `z.int()` for OpenAPI integer types. `z.int()` was added in Zod v4. This workspace pins `zod@^3.x` in the catalog, so `z.int()` doesn't exist and codegen output fails TypeScript compilation.

**How to apply:** When editing `openapi.yaml`, write `type: number` for any integer field. If the field was already `integer`, run `sed -i 's/type: integer/type: number/g' lib/api-spec/openapi.yaml` then re-run `pnpm --filter @workspace/api-spec run codegen`.
