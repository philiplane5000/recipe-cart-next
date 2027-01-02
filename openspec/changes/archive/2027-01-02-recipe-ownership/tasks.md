# Tasks

Tests need the local MongoDB (`docker compose up -d`) and run with `npm test`. Read the relevant guide in `node_modules/next/dist/docs/` before changing Next.js code.

## 1. Owners in the data model

- [x] 1.1 Change `contributorId` to a required `ObjectId` in `src/models/recipe/index.ts`, `recipe-validation-schema.json` and `README.md`, and omit it from `RecipeInput` (design D1). Drop it in `normalizeRecipeBody` with the other server-owned fields. Verify with tests: a supplied `contributorId` is discarded, and the validator refuses a recipe without an owner.
- [x] 1.2 Give `submit()` a required owner argument, set after the spread, and pass `session.userId` from `createRecipe`. Verify: `npx tsc --noEmit` fails if a caller leaves it out, and a test shows that a recipe saved with the form has the session's `userId` as its owner.
- [x] 1.3 Make the seed script local only, and give its recipes to the local user (D8). Verify: with a `MONGODB_URI` for another host it stops before connecting, with no users it deletes nothing, and a test covers the host check.
- [x] 1.4 Run the steps in the design's Migration Plan on the local database, and add them to `README.md` for other checkouts. Verify: `npm run db:validator` reports 11 recipes and 0 that would fail.

## 2. Reading

- [x] 2.1 Replace `listAll` and `fetchById` with `listVisible`, `fetchPublic` and `fetchOwned` (D2). Verify with database tests for two users, a signed-out viewer, and no `contributorId` in any result.
- [x] 2.2 Add `viewerId()` to `src/lib/auth/session.ts` and build `looksSignedIn()` on it (D4). Verify: the existing session tests pass unchanged, and new ones cover `viewerId()` with a session, without one and when the lookup fails.
- [x] 2.3 Move `getRecipe` to `src/lib/recipes.ts` with the order in D3, and use it in the recipe page and `GET /api/recipes/{id}`. Verify with tests: the owner gets a private recipe; another user, a signed-out visitor and an unknown ID all get the same `404`; a failed session lookup rejects for a private recipe and doesn't matter for a public one; a malformed ID still gets `400` from the API.
- [x] 2.4 Use `listVisible` on the home page and in `GET /api/recipes`, and feature only public recipes. Verify with tests for the route, and that a featured recipe is never private.
- [x] 2.5 Add the welcome, and leave out the list when it would be empty (D10). Verify in the browser, signed in and signed out: no recipes, one public recipe, only private recipes, and the full seeded set. "Create a recipe" brings a signed-out visitor to the form after signing in.

## 3. Writing through the API

- [x] 3.1 Add the shared guard (D5), and use it in `POST /api/recipes`. Verify with tests: `403` from another site, `401` signed out even with invalid JSON, `500` when the lookup fails, and `201` with the caller as owner even if the body names someone else.
- [x] 3.2 Replace `deleteById` with `deleteOwned`, and use the guard in `DELETE /api/recipes/{id}`. Verify with tests: `204` for the owner; `404` with the recipe still stored for another user's public or private recipe; `403` and `401` as in 3.1.
- [x] 3.3 Update the OpenAPI spec: a cookie security scheme, `security` on both writes, `401` and `403` answers, `contributorId` removed, and descriptions of who sees what. Follow `.claude/rules/api-spec-sync.md`. Verify: `npm run lint:api` passes.
- [x] 3.4 Update the Postman requests and environment (D9). Verify: with a session ID filled in, Create, Get, List and Delete pass against the dev server; without one, Create answers `401`. `git diff` contains no session ID.

## 4. Choosing and showing visibility

- [x] 4.1 Add the choice to the create form and its shaping functions (D6). Verify with tests: private when left out, public when chosen, and a message on the field for any other value. In the browser, a failed save keeps the choice, and the group works by keyboard.
- [x] 4.2 Redirect to the new recipe's page after saving, and remove the TODO. Verify: the action's test expects `/recipes/<insertedId>`, and in the browser a private recipe opens straight after saving.
- [x] 4.3 Add the `private` badge to recipe cards and the recipe page (D7). Verify in the browser that it shows only on private recipes, that its text contrast is at least 4.5:1, and that the card's link is announced as "<name>, private".
- [x] 4.4 Update `docs/create-recipe-form.md` and the comments in `CreateRecipeForm.tsx` and `form.ts` that say visibility is hard-wired. Verify: `git grep -n "hard-wire"` finds nothing about visibility.

## 5. Whole-change checks

- [x] 5.1 In `docs/authentication.md`, tick steps 6 and 7 in §8 and bring §5, §10 and the "Next" introduction up to date. In `CLAUDE.md`, name the API guard and say that recipes are read through `listVisible` and `getRecipe`. In `openspec/specs/user-authentication/spec.md`, take out the Purpose's statement that `/api/recipes` doesn't check who is calling, and point to `recipe-access` instead. Verify: `openspec validate --all --strict` passes.
- [x] 5.2 With two users in two browser profiles, go through the table in `docs/authentication.md` §5 for a public and a private recipe, on the site and through the API. Verify: every cell matches.
- [x] 5.3 Verify that `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npm run lint:api` and `npm run build` all pass.

## Workflow follow-up

- Archive the change after its PR has been reviewed.
- Propose `edit-recipe` next. Its plan is in `docs/authentication.md` §8.
