# Proposal

## Why

People can sign in, but recipes don't belong to anyone. Every recipe saved with the form is marked private and still shown to everybody, and anyone who can reach `/api/recipes` can create or delete any recipe. Ownership has to come first: editing, image uploads and putting the app online all depend on knowing whose recipe it is.

## What Changes

- **Every recipe has an owner.** Saving a recipe records the signed-in person as its owner, and the database refuses a recipe without one. The owner always comes from the session, never from the form or an API caller.
- **The create form offers "Private" or "Public"**, with Private already selected.
- **Private recipes become private.** Only the owner sees them on the home page, at `/recipes/{id}` and in the API. Everyone else gets the same "not found" as for a recipe that doesn't exist.
- **The home page shows public recipes plus your own**, with a "Private" badge on your private ones. The featured recipe is always a public one.
- **The home page works with few recipes or none.** With none to show, it welcomes people and offers a "Create a recipe" button. With only a featured recipe, it leaves out the empty list below it.
- **Saving goes to the new recipe's page** instead of the home page.
- **BREAKING: the API needs a signed-in person for writes.** `POST /api/recipes` and `DELETE /api/recipes/{id}` answer `403` to requests from other sites and `401` without a session. Only the owner can delete a recipe.
- **BREAKING: the API no longer accepts or returns `contributorId`.**
- **The seed script is for local development only.** It refuses to run unless the database is on the same machine, and gives the recipes it adds to the local user. Recipes for the online site are created by hand.

This follows the decisions in `docs/authentication.md` §5 and covers steps 6 and 7 of §8. It changes none of them.

### Out of scope

- Editing a recipe, switching it between private and public after saving, and a delete button. These are the next change, and `docs/authentication.md` §8 records the plan.
- Image uploads, which come after editing.
- Showing who a recipe is by, sharing a private recipe by link, and a "my recipes" page.

## Capabilities

### New Capabilities

- `recipe-access`: Who owns a recipe, how its owner chooses who can see it, and who can read, create or delete it on the site and through the API.

### Modified Capabilities

- `recipe-detail-page`: Access to a recipe's page now depends on its visibility and owner. Today the spec says that it must not.
- `user-authentication`: "Public pages stay public" now covers public recipes only. The spec's Purpose also says that `/api/recipes` doesn't check who is calling, which stops being true.

## Impact

- **Data**: `contributorId` changes from an optional string to a required `ObjectId` in the model and the collection's validator. The local database's 11 recipes have no owner, so they have to be seeded again once. No other database exists.
- **Code**: `src/models/recipe/`, `src/lib/db/recipes/`, `src/lib/auth/session.ts`, `src/app/api/recipes/`, `src/app/create/actions.ts`, the home and recipe pages, `CreateRecipeForm`, `RecipeCard`, `RecipeHeader` and `Badge`.
- **API contract**: the OpenAPI spec, the Postman collection and its environment. Postman requests that write will need a session cookie and an `Origin` header.
- **Docs**: `docs/authentication.md`, `docs/create-recipe-form.md` and `README.md`.
- **Dependencies**: none added.
