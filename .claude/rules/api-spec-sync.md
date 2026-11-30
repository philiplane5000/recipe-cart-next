---
paths:
  - 'src/app/api/**'
  - 'src/models/recipe/**'
  - 'src/lib/db/recipes/**'
  - 'src/lib/db/documentValidation.ts'
---

# Keep the OpenAPI spec and Postman collection in sync

The BFF routes in `src/app/api/` are documented by hand in `postman/`. Changing the
routes, or the recipe model/validation they expose, without updating those files
leaves them silently wrong. When you change any file matched above, update these in
the same change:

1. **`postman/specs/recipe-cart-bff.yaml`** (OpenAPI 3.1, the source of truth for
   the contract)
   - Add, remove, or alter `paths` / operations / `operationId`s to match the routes.
   - Match every status code and response body the handler can actually return
     (including `400`/`404`/`422`/`500` branches) and their `ErrorResponse` shapes.
   - Mirror model changes in `components/schemas` (`RecipeInput`, `RecipeDocument`,
     `Ingredient`, etc.) and the Mongo validator
     (`src/models/recipe/schema/recipe-validation-schema.json`): required fields,
     `minLength`/`maxLength`, enums, `additionalProperties`.
   - Reflect normalisation changes (`src/models/recipe/normalize.ts`) in the
     `createRecipe` description.
   - **Auth:** when authentication is added, replace the root `security: []` with
     real `components/securitySchemes` and per-operation `security`, and document
     `401`/`403` responses.
2. **`postman/collections/Recipe Cart BFF/`** — add or update the `*.request.yaml`
   for any new or changed route (URL, headers such as `Authorization`, body, path
   variables, and the `afterResponse` test scripts). Keep folder names aligned with
   the spec `tags`.
3. **`postman/environments/recipe-cart-local.environment.yaml`** — add variables
   the new requests need (e.g. a token).

For anything beyond a plain lint (bundling, building docs, adding or debugging lint
rules in `redocly.yaml`), use the installed Redocly skills `redocly-cli` and
`redocly-lint-rules` in `.claude/skills/`. They ship with `@redocly/cli`; refresh
them with `npx redocly skills --agent claude` after upgrading it.

Before finishing, validate the spec: `npm run lint:api`
(expect no errors or warnings; known ones are silenced in `redocly.yaml`).

If a change genuinely doesn't affect the API contract (e.g. an internal refactor),
say so explicitly rather than skipping the check silently.
