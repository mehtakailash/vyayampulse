---
name: Orval TS2308 body schema naming
description: How to avoid TS2308 duplicate export errors when using Orval codegen
---

**Rule:** Every request body in the OpenAPI spec must be a `$ref` to a component named after the entity, not the operation. `NoteInput` is correct; `CreateNoteBody` collides with what Orval auto-generates.

**Why:** Orval emits a Zod schema named `<OperationIdPascal>Body` (e.g. `CreateNoteBody`) into `generated/api.ts`. It also emits TypeScript interfaces for `$ref`'d components into `generated/types/`. If the component is named `CreateNoteBody`, both files export that name and the barrel `export *` causes TS2308.

**How to apply:**
- Name body components after the entity: `NoteInput`, `WorkoutInput`, `SessionUpdate`
- Never inline request bodies — always `$ref`
- If the collision has already happened and renaming the spec is not feasible, removing the `schemas` section from the Orval zod config stops generation of the `types/` directory, which eliminates the collision. The Zod schemas in `api.ts` are still complete and usable.
- Run `pnpm run typecheck:libs` after codegen to catch collisions before checking artifacts
